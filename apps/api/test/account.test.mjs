import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { AccountService } from "../dist/account.js";
import { GuestService, Kept } from "../dist/guests.js";
import { LiveHub, room } from "../dist/live.js";
import { ReceiptService } from "../dist/receipts.js";
import { hashToken } from "../dist/secrets.js";
import { SharedService } from "../dist/shared.js";
import { SharingService } from "../dist/sharing.js";
import { SocialService } from "../dist/social.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const users = new WorkspaceService(db);
const receipts = new ReceiptService(db, users);
const stories = new StoryService(db);
const live = new LiveHub();
const sharing = new SharingService(db, live);
const social = new SocialService(db);
const shared = new SharedService(db);
const guests = new GuestService(db, receipts, social);
const accounts = new AccountService(db, receipts, live);

// Stands in for storage. Files named here refuse to go.
const deleted = [];
const stuck = new Set();
receipts.erase = async (key) => {
  if (stuck.has(key)) throw new Error("storage says no");
  deleted.push(key);
};
const subjects = [];
after(async () => {
  accounts.beforeApplicationShutdown();
  await db.user.deleteMany({ where: { subject: { in: subjects } } });
  await db.closedAccount.deleteMany({
    where: { subjectHash: { in: subjects.map(hashToken) } },
  });
  await db.$disconnect();
});

async function person() {
  const subject = "test_" + randomUUID();
  const username = "tea_" + randomUUID().slice(0, 8);
  subjects.push(subject);
  await users.profile(subject, {
    username,
    displayName: "Jess",
    aesthetic: "Classified",
    agreed: true,
  });
  const { id } = await users.user(subject);
  return { subject, username, id };
}
const file = (ownerId, more = {}) =>
  db.asset.create({
    data: {
      ownerId,
      label: "a",
      mime: "image/png",
      bytes: 1,
      readyKey: "receipts/" + randomUUID(),
      ...more,
    },
  });
async function publish(subject, assetId) {
  const { id } = await users.save(subject, { title: "The brunch" });
  const saved = await stories.saveBrief(subject, id, {
    revision: 1,
    brief: {
      template: "Classified",
      cast: [],
      background: "It started on a Tuesday.",
      receipts: assetId ? [{ assetId, caption: "" }] : [],
      twist: "",
      question: "",
      options: [],
    },
  });
  await stories.generate(subject, id, saved);
  const { revision } = await stories.detail(subject, id);
  await sharing.publish(subject, id, { revision });
  const link = await sharing.createLink(subject, id, {
    label: "Girls",
    pin: null,
    days: null,
  });
  return { id, link };
}
const enter = async (token) =>
  (await guests.open(token, undefined, { pin: null })).session;
const until = async (done) => {
  for (let i = 0; i < 100 && !(await done()); i++)
    await new Promise((next) => setTimeout(next, 20));
  assert.ok(await done());
};

test("closing deletes everything owned and closes every link", async () => {
  const jess = await person();
  const [used, spare, unfinished] = [
    await file(jess.id),
    await file(jess.id, { staleKey: "receipts/old-" + randomUUID() }),
    await file(jess.id, { readyKey: null }),
  ];
  const { id, link } = await publish(jess.subject, used.id);
  const session = await enter(link.token);
  await guests.comment(link.token, session, { name: "Ama", text: "Leave" });

  await assert.rejects(accounts.close(jess.subject, { username: "wrong" }), {
    status: 400,
  });
  await assert.rejects(accounts.close(jess.subject, {}), { status: 400 });
  assert.equal((await users.list(jess.subject)).length, 1);

  const ended = [];
  const end = live.end;
  live.end = (name) => ended.push(name);
  // Typed with capitals and a space, as phones like to do.
  const typed = " " + jess.username.toUpperCase() + " ";
  await accounts.close(jess.subject, { username: typed });
  live.end = end;

  assert.equal(await db.user.count({ where: { id: jess.id } }), 0);
  assert.equal(await db.gist.count({ where: { id } }), 0);
  assert.equal(await db.asset.count({ where: { ownerId: jess.id } }), 0);
  assert.equal(await db.comment.count({ where: { gistId: id } }), 0);
  await assert.rejects(guests.story(link.token, session), { status: 404 });
  assert.deepEqual(
    new Set(ended),
    new Set([room.gist(id), room.door(link.id), room.owner(jess.id)]),
  );
  const keys = [used.readyKey, spare.readyKey, spare.staleKey];
  await until(() => keys.every((key) => deleted.includes(key)));
  // The unfinished upload could still land, so it is deleted again later.
  const late = "incoming/" + unfinished.id;
  await until(() => deleted.includes(late));
  const waiting = await db.leftover.findUnique({ where: { key: late } });
  assert.ok(waiting.after > new Date());
  await db.leftover.delete({ where: { key: late } });
});

test("a deleted account cannot come back through an open device", async () => {
  const [jess, friend] = [await person(), await person()];
  const { link } = await publish(friend.subject);
  const session = await enter(link.token);
  await accounts.close(jess.subject, { username: jess.username });
  const gone = { status: 410 };
  await assert.rejects(users.user(jess.subject), gone);
  await assert.rejects(
    users.profile(jess.subject, {
      username: jess.username,
      displayName: "Jess",
      aesthetic: "Classified",
      agreed: true,
    }),
    gone,
  );
  await assert.rejects(users.save(jess.subject, { title: "Back" }), gone);
  await assert.rejects(guests.keep(link.token, session, jess.subject), gone);
  await assert.rejects(accounts.close(jess.subject, { username: "" }), gone);
  assert.equal(await db.user.count({ where: { subject: jess.subject } }), 0);
  // The username is free for somebody else.
  const next = await person();
  await users.profile(next.subject, {
    username: jess.username,
    displayName: "New",
    aesthetic: "Classified",
    agreed: true,
  });
  // Only a hash of the sign-in is kept.
  const row = await db.closedAccount.findUnique({
    where: { subjectHash: hashToken(jess.subject) },
  });
  assert.ok(!JSON.stringify(row).includes(jess.subject));
});

test("answers on a friend's story stay, without the account", async () => {
  const [jess, friend] = [await person(), await person()];
  const { id, link } = await publish(friend.subject);
  const session = await enter(link.token);
  await guests.comment(link.token, session, { name: "J", text: "Leave him" });
  await guests.keep(link.token, session, jess.subject);
  const [kept] = await shared.list(jess.subject);
  await accounts.close(jess.subject, { username: jess.username });
  const { comments } = await social.responses(friend.subject, id);
  assert.equal(comments[0].text, "Leave him");
  const row = await db.guestSession.findUnique({ where: { id: kept.id } });
  assert.equal(row.userId, null);
  await assert.rejects(guests.story(new Kept(kept.id, jess.subject)), {
    status: 404,
  });
  // This browser is still an ordinary guest of the link.
  assert.ok(await guests.story(link.token, session));
});

test("files that storage refuses are kept on the list until they go", async () => {
  const jess = await person();
  const { readyKey } = await file(jess.id);
  stuck.add(readyKey);
  await accounts.close(jess.subject, { username: jess.username });
  const waiting = () => db.leftover.count({ where: { key: readyKey } });
  assert.ok((await accounts.tidy()) >= 1);
  assert.equal(await waiting(), 1);
  stuck.delete(readyKey);
  await accounts.tidy();
  assert.equal(await waiting(), 0);
  assert.ok(deleted.includes(readyKey));
});

test("two closings and new work at the same moment leave nothing behind", async () => {
  const jess = await person();
  await publish(jess.subject);
  const close = () => accounts.close(jess.subject, { username: jess.username });
  const results = await Promise.allSettled([
    close(),
    users.save(jess.subject, { title: "One more" }),
    close(),
    users.user(jess.subject),
  ]);
  const closed = [results[0], results[2]];
  assert.equal(closed.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    closed.find((r) => r.status === "rejected").reason.getStatus(),
    410,
  );
  assert.equal(await db.user.count({ where: { subject: jess.subject } }), 0);
  assert.equal(await db.gist.count({ where: { ownerId: jess.id } }), 0);
});
