import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { after, before, test } from "node:test";
import { Module, UnauthorizedException } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AccountController, AccountService } from "../dist/account.js";
import { AdminController, AdminService } from "../dist/admin.js";
import { AdminGuard, WorkOSGuard } from "../dist/auth.js";
import { GuestService } from "../dist/guests.js";
import { InboxService } from "../dist/inbox.js";
import { LiveHub, room } from "../dist/live.js";
import { ReceiptService } from "../dist/receipts.js";
import { SharedService } from "../dist/shared.js";
import { SharingService } from "../dist/sharing.js";
import { SocialService } from "../dist/social.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const live = new LiveHub();
const users = new WorkspaceService(db);
const stories = new StoryService(db);
const sharing = new SharingService(db, live);
const receipts = new ReceiptService(db, users);
receipts.storage = () => ({
  bucket: "vault",
  client: {
    send: async () => ({ Body: Readable.from(["image"]), ContentLength: 5 }),
  },
});
const guests = new GuestService(db, receipts, new SocialService(db), live);
const admin = new AdminService(db, receipts, live);

const boss = "user_" + randomUUID();
const deputy = "user_" + randomUUID();
const owner = "user_" + randomUUID();
const friend = "user_" + randomUUID();
const subjects = [boss, deputy, owner, friend];
let ownerId;
let friendId;
let app;
let origin;

// The real guard, with only the token check replaced by a header.
WorkOSGuard.prototype.identify = async (ctx) => {
  const request = ctx.switchToHttp().getRequest();
  if (!request.headers["x-subject"]) throw new UnauthorizedException();
  request.subject = request.headers["x-subject"];
};
class App {}
Reflect.decorate(
  [
    Module({
      controllers: [AdminController, AccountController],
      providers: [
        { provide: Database, useValue: db },
        { provide: AdminService, useValue: admin },
        {
          provide: AccountService,
          useValue: new AccountService(db, receipts, live),
        },
        WorkOSGuard,
        AdminGuard,
      ],
    }),
  ],
  App,
);
const call = (subject, path, method = "GET", body) =>
  fetch(origin + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(subject && { "x-subject": subject }),
    },
    body: body && JSON.stringify(body),
  });

before(async () => {
  process.env.ADMIN_SUBJECTS = ` ${boss}, ${deputy} ,`;
  ownerId = (await users.user(owner)).id;
  friendId = (await users.user(friend)).id;
  app = await NestFactory.create(App, { logger: false });
  await app.listen(0, "127.0.0.1");
  origin = await app.getUrl();
});
after(async () => {
  await app.close();
  await db.adminAction.deleteMany({ where: { admin: { in: subjects } } });
  await db.report.deleteMany({
    where: { details: { startsWith: "[test]" } },
  });
  await db.user.deleteMany({ where: { subject: { in: subjects } } });
  await db.$disconnect();
});

const write = async (id, background, image) => {
  const { revision } = await stories.detail(owner, id);
  const saved = await stories.saveBrief(owner, id, {
    revision,
    brief: {
      template: "Classified",
      cast: [],
      background,
      receipts: image ? [{ assetId: image, caption: "" }] : [],
      twist: "The hidden twist.",
      question: "Would you?",
      options: ["Yes", "No"],
    },
  });
  await stories.generate(owner, id, saved);
};
const publish = async (id) => {
  const { revision } = await stories.detail(owner, id);
  await sharing.publish(owner, id, { revision });
};
const asset = async () =>
  (
    await db.asset.create({
      data: {
        ownerId,
        label: "a",
        mime: "image/png",
        bytes: 1,
        readyKey: "receipts/" + randomUUID(),
      },
    })
  ).id;
/** A published story with a link and one guest inside. */
const gist = async (text = "First version.", image) => {
  const { id } = await users.save(owner, { title: "Secret title" });
  await write(id, text, image);
  await publish(id);
  const { id: linkId, token } = await sharing.createLink(owner, id, {
    label: "Group chat",
    pin: null,
    days: null,
  });
  const { session } = await guests.open(token, undefined, { pin: null });
  return { id, linkId, token, session };
};
const complaint = (extra = {}) => ({
  reason: "private",
  details: "[test] my address is on slide 2",
  ...extra,
});
const why = (extra = {}) => ({ why: "report", note: "Checking", ...extra });
const message = { message: "It showed someone’s address." };
const note = { note: "Appeal accepted" };
/** Counts how often a room is hung up. */
const socket = (name) => {
  const heard = { closed: 0 };
  live.join({ send() {}, close: () => heard.closed++ }, [name]);
  return heard;
};

test("every admin route refuses everyone but the people named", async () => {
  const id = randomUUID();
  const routes = Object.getOwnPropertyNames(AdminController.prototype)
    .filter((name) => name !== "constructor")
    .map((name) => AdminController.prototype[name])
    .map((handler) => [
      Reflect.getMetadata("path", handler).replace(/:\w+/g, id),
      Reflect.getMetadata("method", handler) === 1 ? "POST" : "GET",
    ]);
  assert.ok(routes.length >= 15);
  for (const [path, method] of routes) {
    const body = method === "POST" ? {} : undefined;
    assert.equal(
      (await call(null, "/admin/" + path, method, body)).status,
      401,
    );
    const refused = await call(friend, "/admin/" + path, method, body);
    assert.equal(refused.status, 403, path);
    assert.equal((await refused.json()).reason, "not-admin");
  }
  assert.equal((await call(boss, "/admin/overview")).status, 200);
  assert.equal((await call(deputy, "/admin/me")).status, 200);
  const named = process.env.ADMIN_SUBJECTS;
  process.env.ADMIN_SUBJECTS = "";
  assert.equal((await call(boss, "/admin/me")).status, 403);
  process.env.ADMIN_SUBJECTS = named;
});

test("anyone holding a working link can report, within a limit", async () => {
  const { id, token, session } = await gist();
  await assert.rejects(guests.report("x".repeat(43), complaint()), {
    status: 404,
  });
  for (const bad of [
    {},
    complaint({ reason: "rude" }),
    complaint({ email: "x" }),
  ])
    await assert.rejects(guests.report(token, bad), { status: 400 });
  // No session is needed, and a guest who was removed can still report.
  const [guest] = (await sharing.detail(owner, id)).links[0].guests;
  await sharing.changeGuest(owner, id, guest.id, { status: "removed" });
  await assert.rejects(guests.story(token, session), { status: 403 });
  const filed = await Promise.allSettled(
    Array.from({ length: 24 }, () => guests.report(token, complaint())),
  );
  assert.equal(filed.filter((f) => f.status === "fulfilled").length, 20);
  assert.ok(filed.every((f) => f.value || f.reason.status === 429));
  // The creator learns nothing.
  assert.ok(
    !JSON.stringify(await sharing.detail(owner, id)).includes("[test]"),
  );
});

test("lists never carry titles or content", async () => {
  const { id, token } = await gist("Very private words.");
  const { id: reportId } = await guests.report(
    token,
    complaint({ email: "a@example.org", aboutMe: true }),
  );
  const seen = JSON.stringify([
    await admin.account(ownerId),
    await admin.story(id),
    await admin.report(reportId),
    await admin.reports({}),
    await admin.accounts({ q: ownerId }),
  ]);
  assert.ok(!seen.includes("Secret title"));
  assert.ok(!seen.includes("private words"));
  assert.ok(!seen.includes("Group chat"));
  const report = await admin.report(reportId);
  assert.equal(report.about.id, id);
  assert.equal(report.about.workingLinks, 1);
  assert.equal(report.email, "a@example.org");
});

test("urgent reports come before older ones", async () => {
  const { token } = await gist();
  const { id: older } = await guests.report(token, complaint());
  const { id: urgent } = await guests.report(
    token,
    complaint({ reason: "minor" }),
  );
  const { items } = await admin.reports({});
  assert.equal(items[0].urgent, true);
  assert.equal(items.find((r) => r.id === urgent).urgent, true);
  const at = (id) => items.findIndex((r) => r.id === id);
  assert.ok(at(older) === -1 || at(urgent) < at(older));
});

test("a private link or an ID leads to the story", async () => {
  const { id, token } = await gist();
  assert.deepEqual(await admin.find({ story: token }), { id });
  assert.deepEqual(await admin.find({ story: id }), { id });
  await assert.rejects(admin.find({ story: "x".repeat(43) }), { status: 404 });
  await assert.rejects(admin.find({ story: "hello" }), { status: 400 });
});

test("opening a story needs a reason and is recorded", async () => {
  const image = await asset();
  const { id } = await gist("Very private words.", image);
  await assert.rejects(admin.open(boss, id, {}), { status: 400 });
  await assert.rejects(admin.open(boss, id, why({ why: "curious" })), {
    status: 400,
  });
  await assert.rejects(admin.open(boss, id, why({ note: " " })), {
    status: 400,
  });
  await assert.rejects(admin.media(boss, id, image), { status: 404 });
  assert.equal(await db.adminAction.count({ where: { gistId: id } }), 0);

  const opened = await admin.open(boss, id, why({ why: "support" }));
  const text = JSON.stringify(opened);
  assert.equal(opened.title, "Secret title");
  assert.ok(text.includes("Very private words."));
  assert.ok(text.includes("The hidden twist."));
  const [action] = (await admin.story(id)).actions;
  assert.equal(action.kind, "open");
  assert.equal(action.why, "support");
  assert.equal(action.by, boss);

  // Files load for whoever opened it, for an hour.
  assert.equal((await admin.media(boss, id, image)).bytes, 5);
  await assert.rejects(admin.media(deputy, id, image), { status: 404 });
  await assert.rejects(admin.media(boss, id, await asset()), { status: 404 });
  await db.adminAction.updateMany({
    where: { gistId: id },
    data: { createdAt: new Date(Date.now() - 61 * 60 * 1000) },
  });
  await assert.rejects(admin.media(boss, id, image), { status: 404 });
});

test("drafts stay closed and a report opens the version it is about", async () => {
  const { id: draft } = await users.save(owner, { title: "Draft" });
  await write(draft, "Unpublished words.");
  await assert.rejects(admin.open(boss, draft, why()), { status: 409 });
  assert.equal((await admin.story(draft)).openable, false);

  const { id, token } = await gist("Bad version.");
  const { id: report } = await guests.report(token, complaint());
  await write(id, "Clean version.");
  assert.ok(
    !JSON.stringify(await admin.open(boss, id, why())).includes("Clean"),
  );
  await publish(id);
  const says = async (body) => JSON.stringify(await admin.open(boss, id, body));
  assert.ok((await says(why())).includes("Clean version."));
  assert.ok((await says(why({ report }))).includes("Bad version."));
  // Unpublishing does not hide what was reported.
  await sharing.unpublish(owner, id);
  assert.ok((await says(why({ report }))).includes("Bad version."));
  const other = await gist();
  await assert.rejects(admin.open(boss, other.id, why({ report })), {
    status: 400,
  });
});

test("taking a story down closes it until it is put back", async () => {
  const { id, token, session } = await gist();
  await guests.keep(token, session, friend);
  const shared = new SharedService(db);
  assert.ok((await shared.list(friend)).length);
  const doors = (await sharing.detail(owner, id)).links.map((l) => l.id);
  const inside = socket(room.gist(id));
  const waiting = socket(room.door(doors[0]));
  await assert.rejects(admin.takeDown(boss, id, {}), { status: 400 });
  await admin.takeDown(boss, id, message);
  assert.deepEqual([inside.closed, waiting.closed], [1, 1]);
  await assert.rejects(admin.takeDown(boss, id, message), { status: 409 });
  await assert.rejects(guests.arrive(token), { status: 404 });
  await assert.rejects(guests.story(token, session), { status: 404 });
  assert.equal((await shared.list(friend)).length, 0);

  const state = await sharing.detail(owner, id);
  assert.deepEqual(state.takenDown, message);
  const listed = (await users.list(owner)).find((item) => item.id === id);
  assert.equal(listed.takenDown, true);
  // Neither a republish nor a new link gets around it.
  await write(id, "Try again.");
  await assert.rejects(publish(id), { status: 403 });
  await sharing.unpublish(owner, id);
  await assert.rejects(publish(id), { status: 403 });
  await assert.rejects(
    sharing.createLink(owner, id, { label: "x", pin: null, days: null }),
    { status: 403 },
  );

  await assert.rejects(admin.putBack(boss, id, {}), { status: 400 });
  await admin.putBack(boss, id, note);
  await assert.rejects(admin.putBack(boss, id, note), { status: 409 });
  await publish(id);
  assert.equal((await guests.arrive(token, session)).state, "in");
  assert.deepEqual(
    (await admin.story(id)).actions.map((a) => a.kind),
    ["put-back", "take-down"],
  );
});

test("a taken-down story leaves nobody waiting in the Inbox", async () => {
  const { id } = await gist();
  const { id: linkId, token } = await sharing.createLink(owner, id, {
    label: "Door",
    pin: null,
    days: null,
    approval: true,
  });
  await guests.open(token, undefined, { pin: null, name: "Ama" });
  const inbox = new InboxService(db);
  const waiting = async () =>
    (await inbox.list(owner)).items.find((i) => i.gist === id)?.waiting ?? 0;
  assert.equal(await waiting(), 1);
  await admin.takeDown(boss, id, message);
  assert.equal(await waiting(), 0);
});

test("a suspended account can only read why and delete itself", async () => {
  const { id, token, session } = await gist();
  const { id: report } = await guests.report(token, complaint());
  await assert.rejects(admin.suspend(boss, friendId, { ...message, report }), {
    status: 400,
  });
  const desk = socket(room.owner(ownerId));
  const inside = socket(room.gist(id));
  await admin.suspend(boss, ownerId, { ...message, report });
  try {
    assert.deepEqual([desk.closed, inside.closed], [1, 1]);
    await assert.rejects(admin.suspend(boss, ownerId, message), {
      status: 409,
    });
    await assert.rejects(guests.story(token, session), { status: 404 });
    const refused = await call(owner, "/admin/me");
    assert.equal((await refused.json()).reason, "suspended");
    const standing = await call(owner, "/me/standing");
    assert.deepEqual(await standing.json(), {
      suspended: true,
      ...message,
      username: null,
    });
    // Reaches the service, which refuses the wrong username.
    const close = await call(owner, "/me/close", "POST", { username: "nope" });
    assert.equal(close.status, 400);
    assert.equal(
      (await admin.accounts({ q: owner, status: "suspended" })).items.length,
      1,
    );
  } finally {
    await admin.reinstate(boss, ownerId, note);
  }
  assert.deepEqual(await (await call(owner, "/me/standing")).json(), {
    suspended: false,
    message: null,
    username: null,
  });
  assert.equal((await guests.arrive(token, session)).state, "in");
});

test("admins cannot suspend each other or themselves", async () => {
  const { id } = await users.user(deputy);
  await assert.rejects(admin.suspend(boss, id, message), { status: 409 });
  assert.equal((await admin.account(id)).admin, true);
});

test("closing a report erases the address and keeps the record", async () => {
  const { id, token } = await gist();
  const { id: report } = await guests.report(
    token,
    complaint({ email: "a@example.org" }),
  );
  await assert.rejects(admin.closeReport(boss, report, { outcome: "acted" }), {
    status: 400,
  });
  const done = { outcome: "dismissed", note: "Nothing there" };
  await admin.closeReport(boss, report, done);
  await assert.rejects(admin.closeReport(boss, report, done), { status: 409 });
  await assert.rejects(admin.closeReport(boss, randomUUID(), done), {
    status: 404,
  });
  const row = await db.report.findUnique({ where: { id: report } });
  assert.equal(row.email, null);
  assert.equal(row.outcome, "dismissed");
  // The report and the log outlive the story.
  await users.remove(owner, id);
  const left = await admin.report(report);
  assert.equal(left.about, null);
  assert.equal(left.actions[0].kind, "close-report");
  assert.equal(left.actions[0].story, id);
});

test("a creator can report a leak and learn whose copy it was", async () => {
  const { id, linkId, token, session } = await gist();
  await sharing.changeLink(owner, id, linkId, { watermark: true });
  const { watermark } = await guests.story(token, session);
  const leak = (extra) => ({
    place: "A group chat",
    details: "[test] leak",
    ...extra,
  });
  await assert.rejects(sharing.reportLeak(friend, id, leak()), { status: 404 });
  for (const bad of [{}, leak({ place: " " }), leak({ code: "nope" })])
    await assert.rejects(sharing.reportLeak(owner, id, bad), { status: 400 });
  // Someone else's story cannot be used to look a code up.
  const other = await gist();
  assert.equal(
    (await sharing.reportLeak(owner, other.id, leak({ code: watermark.code })))
      .guest,
    null,
  );

  await guests.keep(token, session, friend);
  // Creators often shut everything first.
  await sharing.revokeLink(owner, id, linkId);
  await sharing.unpublish(owner, id);
  const typed = " " + watermark.code.toLowerCase().replace("-", " ") + " ";
  const { id: filed, guest } = await sharing.reportLeak(
    owner,
    id,
    leak({ code: typed, email: "a@example.org" }),
  );
  assert.deepEqual(guest, { name: watermark.name });
  const seen = await admin.report(filed);
  assert.equal(seen.reason, "leak");
  assert.equal(seen.place, "A group chat");
  assert.equal(seen.code, watermark.code.replace("-", ""));
  assert.equal(seen.guest.account.id, friendId);
  assert.equal(seen.guest.removed, false);

  // The report can back a suspension of that guest, but of nobody else.
  const notice = { message: "Leaking.", report: filed };
  const stranger = "user_" + randomUUID();
  const { id: strangerId } = await users.user(stranger);
  subjects.push(stranger);
  await assert.rejects(admin.suspend(boss, strangerId, notice), {
    status: 400,
  });
  await admin.suspend(boss, friendId, notice);
  assert.equal((await admin.report(filed)).guest.account.suspended, true);
  await admin.reinstate(boss, friendId, { note: "Test over" });

  await admin.closeReport(boss, filed, { outcome: "acted", note: "Done" });
  assert.equal((await admin.report(filed)).email, null);
});

test("leaks have their own limit and leave room for other reports", async () => {
  const { id, token } = await gist();
  const filed = await Promise.allSettled(
    Array.from({ length: 8 }, () =>
      sharing.reportLeak(owner, id, { place: "x", details: "[test]" }),
    ),
  );
  assert.equal(filed.filter((f) => f.status === "fulfilled").length, 5);
  assert.ok(filed.every((f) => f.value || f.reason.status === 429));
  const others = await Promise.allSettled(
    Array.from({ length: 21 }, () => guests.report(token, complaint())),
  );
  assert.equal(others.filter((f) => f.status === "fulfilled").length, 20);
  // Guests cannot pass a report off as a leak.
  await assert.rejects(guests.report(token, complaint({ reason: "leak" })), {
    status: 400,
  });
  const { id: draft } = await users.save(owner, { title: "Never out" });
  await assert.rejects(sharing.reportLeak(owner, draft, { place: "x" }), {
    status: 409,
  });
});
