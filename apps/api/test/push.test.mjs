import "reflect-metadata";
import assert from "node:assert/strict";
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { generateVAPIDKeys, WebPushError } from "web-push";
import { AccountService } from "../dist/account.js";
import { CaseService } from "../dist/cases.js";
import { GuestService } from "../dist/guests.js";
import { LiveHub } from "../dist/live.js";
import { PushService } from "../dist/push.js";
import { hashToken } from "../dist/secrets.js";
import { SharingService } from "../dist/sharing.js";
import { SocialService } from "../dist/social.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const vapid = generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
process.env.VAPID_SUBJECT = "https://example.com";

const db = new Database();
const push = new PushService(db);
const real = push.post.bind(push);
let sent = [];
push.post = async ({ endpoint }, payload) => {
  sent.push({ endpoint, ...JSON.parse(payload) });
};
const live = new LiveHub();
const users = new WorkspaceService(db);
const stories = new StoryService(db);
const sharing = new SharingService(db);
const social = new SocialService(db, live, push);
const guests = new GuestService(db, null, social, live, push);
const cases = new CaseService(db, users, null, live, push);
const subjects = [];
const person = async () => {
  const subject = "test_" + randomUUID();
  subjects.push(subject);
  await users.user(subject);
  return subject;
};
const browser = (host = "fcm.googleapis.com") => {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return {
    endpoint: "https://" + host + "/fcm/send/" + randomUUID(),
    expirationTime: null,
    keys: {
      p256dh: ecdh.getPublicKey("base64url"),
      auth: randomBytes(16).toString("base64url"),
    },
  };
};
const subscribe = async (subject) => {
  const made = browser();
  await push.add(subject, made);
  return made.endpoint;
};
const devices = (subject) =>
  db.pushDevice.findMany({ where: { user: { subject } } });
/** Sending is not awaited by whoever caused it. */
const settle = () => new Promise((done) => setTimeout(done, 150));
const arrived = async () => {
  await settle();
  const all = sent;
  sent = [];
  return all;
};
const publish = async (owner) => {
  const { id } = await users.save(owner, { title: "The secret brunch" });
  let saved = await stories.saveBrief(owner, id, {
    revision: 1,
    brief: {
      template: "Classified",
      cast: [],
      background: "It started on a Tuesday.",
      receipts: [],
      twist: "",
      question: "What are we doing?",
      options: ["Walk away.", "Emergency meeting."],
    },
  });
  saved = await stories.generate(owner, id, saved);
  await sharing.publish(owner, id, saved);
  return id;
};
const link = async (owner, id, approval = false) =>
  (
    await sharing.createLink(owner, id, {
      label: "Girls",
      pin: null,
      days: null,
      approval,
    })
  ).token;
const enter = async (token, name = "Ama") =>
  (await guests.open(token, undefined, { pin: null, name })).session;

before(() => db.$connect());
after(async () => {
  push.beforeApplicationShutdown();
  await db.user.deleteMany({ where: { subject: { in: subjects } } });
  await db.closedAccount.deleteMany({
    where: { subjectHash: { in: subjects.map(hashToken) } },
  });
  await db.$disconnect();
});

test("only real push services are accepted", async () => {
  const owner = await person();
  for (const host of [
    "fcm.googleapis.com",
    "updates.push.services.mozilla.com",
    "wns2-par02p.notify.windows.com",
    "web.push.apple.com",
  ])
    assert.deepEqual(await push.add(owner, browser(host)), {
      key: vapid.publicKey,
    });
  const good = browser();
  for (const endpoint of [
    "https://localhost/x",
    "https://169.254.169.254/latest",
    "https://fcm.googleapis.com.evil.test/x",
    "https://evilfcm.googleapis.com.test/x",
    "https://notfcm-push.apple.com.evil.test/x",
    "https://fcm.googleapis.com:8443/x",
    "https://me:you@fcm.googleapis.com/x",
    "http://fcm.googleapis.com/x",
    "nonsense",
  ])
    await assert.rejects(push.add(owner, { ...good, endpoint }), {
      status: 400,
    });
  for (const body of [null, {}, { ...good, keys: { p256dh: "x", auth: "y" } }])
    await assert.rejects(push.add(owner, body), { status: 400 });
  assert.equal((await devices(owner)).length, 4);
});

test("a browser has one owner, who alone can remove it", async () => {
  const [first, second] = [await person(), await person()];
  const made = browser();
  await push.add(first, made);
  await push.add(first, made);
  assert.equal((await devices(first)).length, 1);
  await push.forget(second, made);
  assert.equal((await devices(first)).length, 1);
  await push.add(second, made);
  assert.equal((await devices(first)).length, 0);
  await push.forget(second, made);
  assert.equal((await devices(second)).length, 0);
  // Only the ten used last are kept.
  const all = [];
  for (let i = 0; i < 12; i++) all.push(await subscribe(first));
  const kept = (await devices(first)).map(({ endpoint }) => endpoint);
  assert.deepEqual(kept.sort(), all.slice(2).sort());
});

test("creators hear about answers, without what was said", async () => {
  const owner = await person();
  const endpoint = await subscribe(owner);
  const id = await publish(owner);
  const token = await link(owner, id);
  const session = await enter(token);
  assert.deepEqual(await arrived(), []);
  await guests.comment(token, session, { name: "Ama", text: "Block him." });
  const [note, ...rest] = await arrived();
  assert.equal(rest.length, 0);
  assert.equal(note.endpoint, endpoint);
  assert.equal(note.url, "/desk/gists/" + id + "/responses");
  assert.doesNotMatch(JSON.stringify(note), /Ama|Block|brunch/);
  // A guest at an open link just walks in. At a guarded one they wait.
  await enter(await link(owner, id, true));
  assert.deepEqual(
    (await arrived()).map(({ url }) => url),
    ["/desk/gists/" + id + "/share"],
  );
});

test("a vote counts once", async () => {
  const owner = await person();
  await subscribe(owner);
  const token = await link(owner, await publish(owner));
  const session = await enter(token);
  const { document } = await guests.story(token, session);
  const poll = document.slides
    .flatMap((slide) => slide.elements)
    .find((element) => element.type === "poll").id;
  const vote = (option) =>
    guests.vote(token, session, { version: 1, poll, option });
  push.quiet = 0;
  await vote("option-1");
  assert.equal((await arrived()).length, 1);
  await vote("option-2");
  assert.equal((await arrived()).length, 0);
  push.quiet = 60_000;
});

test("a busy story becomes two notifications, not twenty", async () => {
  const [owner, other] = [await person(), await person()];
  await subscribe(owner);
  await subscribe(other);
  const [a, b] = await Promise.all(
    [owner, other].map((subject) => users.user(subject)),
  );
  push.quiet = 400;
  const note = (body) => ({ title: "t", body, url: "/desk", tag: "one" });
  for (let i = 1; i <= 20; i++) push.tell([a.id], note("n" + i));
  push.tell([b.id], note("theirs"));
  push.tell([a.id], { ...note("elsewhere"), tag: "two" });
  assert.deepEqual(
    (await arrived()).map(({ body }) => body).sort(),
    ["elsewhere", "n1", "theirs"],
  );
  await new Promise((done) => setTimeout(done, 400));
  assert.deepEqual(
    (await arrived()).map(({ body }) => body),
    ["n20"],
  );
  push.quiet = 60_000;
});

test("friends who kept a story hear about replies to them", async () => {
  const [owner, friend] = [await person(), await person()];
  const endpoint = await subscribe(friend);
  const id = await publish(owner);
  const token = await link(owner, id);
  const [mine, theirs] = [await enter(token), await enter(token, "Efua")];
  const say = async (session, text, replyTo) => {
    await guests.comment(token, session, { name: "x", text, replyTo });
    return db.comment.findFirstOrThrow({ where: { gistId: id, text } });
  };
  const comment = await say(mine, "First");
  await social.reply(owner, id, comment.id, { text: "Noted." });
  assert.deepEqual(await arrived(), []);
  await guests.keep(token, mine, friend);
  await say(mine, "Me again", comment.id);
  assert.deepEqual(await arrived(), []);
  await say(theirs, "Same", comment.id);
  const { sessionId } = comment;
  assert.deepEqual(
    (await arrived()).map(({ endpoint, url }) => [endpoint, url]),
    [[endpoint, "/desk/shared/" + sessionId]],
  );
  push.beforeApplicationShutdown();
  await social.reply(owner, id, comment.id, { text: "Really." });
  assert.equal((await arrived()).length, 1);
});

test("the squad hears about a case, but not from themselves", async () => {
  const [lead, friend, stranger] = [
    await person(),
    await person(),
    await person(),
  ];
  for (const subject of [lead, friend, stranger])
    await users.profile(subject, {
      displayName: "Detective",
      username: "d" + randomUUID().slice(0, 12).replaceAll("-", ""),
      aesthetic: "Classified",
      agreed: true,
    });
  await subscribe(lead);
  const theirs = await subscribe(friend);
  await subscribe(stranger);
  const { id } = await cases.open(lead, { title: "Who ate it" });
  const { token } = await cases.invite(lead, id);
  await cases.join(friend, { token });
  await cases.say(lead, id, { text: "It was Michael." });
  const heard = await arrived();
  assert.deepEqual(
    heard.map(({ endpoint, url }) => [endpoint, url]),
    [[theirs, "/desk/cases/" + id]],
  );
  assert.doesNotMatch(JSON.stringify(heard), /Michael|Who ate/);
});

test("gone browsers are dropped, and others survive an outage", async () => {
  const owner = await person();
  const [gone, down, fine] = [
    await subscribe(owner),
    await subscribe(owner),
    await subscribe(owner),
  ];
  const usual = push.post;
  push.post = async (device, payload) => {
    const status = { [gone]: 410, [down]: 503 }[device.endpoint];
    if (status) throw new WebPushError("no", status, {}, "", device.endpoint);
    return usual(device, payload);
  };
  const { id } = await users.user(owner);
  push.tell([id], { title: "t", body: "b", url: "/desk", tag: "gone" });
  assert.deepEqual(
    (await arrived()).map(({ endpoint }) => endpoint),
    [fine],
  );
  push.post = usual;
  assert.deepEqual(
    (await devices(owner)).map(({ endpoint }) => endpoint).sort(),
    [down, fine].sort(),
  );
});

test("suspended and deleted accounts hear nothing", async () => {
  const owner = await person();
  await subscribe(owner);
  const { id } = await users.user(owner);
  const note = { title: "t", body: "b", url: "/desk", tag: "quiet" };
  await db.user.update({ where: { id }, data: { suspendedAt: new Date() } });
  push.tell([id], note);
  assert.deepEqual(await arrived(), []);
  await db.user.update({ where: { id }, data: { suspendedAt: null } });
  const accounts = new AccountService(db, { erase: async () => {} }, live);
  await accounts.close(owner, { username: "" });
  accounts.beforeApplicationShutdown();
  assert.equal(await db.pushDevice.count({ where: { userId: id } }), 0);
  await assert.rejects(push.add(owner, browser()), { status: 410 });
});

test("without keys nothing is offered or sent", async () => {
  const owner = await person();
  await subscribe(owner);
  const { id } = await users.user(owner);
  delete process.env.VAPID_PRIVATE_KEY;
  assert.deepEqual(push.key(), { key: null });
  push.tell([id], { title: "t", body: "b", url: "/desk", tag: "none" });
  assert.deepEqual(await arrived(), []);
  process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
});

test("the library is called the way it expects", async () => {
  // Nothing listens here, so it must fail on the network, not on the keys.
  const { endpoint, keys } = browser();
  const refused = endpoint.replace("fcm.googleapis.com", "127.0.0.1:1");
  await assert.rejects(real({ endpoint: refused, ...keys }, "{}"), {
    code: "ECONNREFUSED",
  });
});
