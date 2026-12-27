import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { GuestService } from "../dist/guests.js";
import { InboxService } from "../dist/inbox.js";
import { SharingService } from "../dist/sharing.js";
import { SocialService } from "../dist/social.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const users = new WorkspaceService(db);
const stories = new StoryService(db);
const sharing = new SharingService(db);
const social = new SocialService(db);
const guests = new GuestService(db, null, social);
const inbox = new InboxService(db);
const [owner, friend] = [0, 0].map(() => "test_" + randomUUID());
before(() => Promise.all([users.user(owner), users.user(friend)]));
after(async () => {
  await db.user.deleteMany({ where: { subject: { in: [owner, friend] } } });
  await db.$disconnect();
});

const gist = async (subject = owner) => {
  const { id } = await users.save(subject, { title: "The brunch" });
  let saved = await stories.saveBrief(subject, id, {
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
  saved = await stories.generate(subject, id, saved);
  await sharing.publish(subject, id, saved);
  return id;
};
const arrive = async (id, approval = false) => {
  const link = await sharing.createLink(owner, id, {
    label: "Girls",
    pin: null,
    days: null,
    approval,
  });
  const { token } = link;
  const { session } = await guests.open(token, undefined, {
    pin: null,
    name: "Ama",
  });
  return {
    link: link.id,
    say: (text) => guests.comment(token, session, { name: "Ama", text }),
    react: (on = true) =>
      guests.react(token, session, {
        version: 1,
        slide: "slide-1",
        sticker: "HERH!",
        on,
      }),
    vote: async (option) => {
      const { document } = await guests.story(token, session);
      const poll = document.slides
        .flatMap((slide) => slide.elements)
        .find((element) => element.type === "poll").id;
      await guests.vote(token, session, { version: 1, poll, option });
    },
  };
};
const item = async (id) =>
  (await inbox.list(owner)).items.find((row) => row.gist === id);
const fresh = async (id) => {
  const row = await item(id);
  return row && [row.comments, row.votes, row.reactions, row.waiting];
};
const read = async (gist) =>
  inbox.seen(owner, { gist, asOf: new Date().toISOString() });
// Timestamps are kept to the millisecond.
const tick = () => new Promise((done) => setTimeout(done, 5));

test("answers are new until the creator reads them", async () => {
  const id = await gist();
  assert.equal(await item(id), undefined);
  const ama = await arrive(id);
  await tick();
  await ama.say("Block him.");
  await ama.vote("option-1");
  await ama.react();
  assert.deepEqual(await fresh(id), [1, 1, 1, 0]);
  assert.deepEqual((await item(id)).latest, {
    name: "Ama",
    text: "Block him.",
  });
  const before = await db.gist.findUnique({ where: { id } });
  await tick();
  await read(id);
  assert.deepEqual(await fresh(id), [0, 0, 0, 0]);
  const after = await db.gist.findUnique({ where: { id } });
  assert.deepEqual(after.updatedAt, before.updatedAt);
  await tick();
  // Changing a vote is not another vote.
  await ama.vote("option-2");
  await ama.say("I mean it.");
  assert.deepEqual(await fresh(id), [1, 0, 0, 0]);
});

test("reading an old page leaves later answers unread", async () => {
  const id = await gist();
  const ama = await arrive(id);
  await tick();
  await ama.say("One");
  await tick();
  const { asOf } = await inbox.list(owner);
  await tick();
  await ama.say("Two");
  await inbox.seen(owner, { gist: id, asOf: asOf.toISOString() });
  assert.deepEqual(await fresh(id), [1, 0, 0, 0]);
  // Neither an older page nor a wrong clock can move it the wrong way.
  await tick();
  await inbox.seen(owner, { gist: id, asOf: "2099-01-01T00:00:00.000Z" });
  await inbox.seen(owner, { gist: id, asOf: "2020-01-01T00:00:00.000Z" });
  assert.deepEqual(await fresh(id), [0, 0, 0, 0]);
  await tick();
  await ama.say("Three");
  assert.deepEqual(await fresh(id), [1, 0, 0, 0]);
});

test("deleted answers and removed guests are not counted", async () => {
  const id = await gist();
  const ama = await arrive(id);
  await tick();
  await ama.react();
  await ama.react(false);
  assert.equal(await item(id), undefined);
  await ama.say("Regret");
  const [{ guests: list }] = (await sharing.detail(owner, id)).links;
  await sharing.changeGuest(owner, id, list[0].id, { status: "removed" });
  assert.equal(await item(id), undefined);
});

test("waiting guests stay until they are answered or the link goes off", async () => {
  const [id, off] = [await gist(), await gist()];
  await arrive(id, true);
  const { link } = await arrive(off, true);
  await tick();
  await read(null);
  assert.deepEqual(await fresh(id), [0, 0, 0, 1]);
  const [{ guests: list }] = (await sharing.detail(owner, id)).links;
  await sharing.changeGuest(owner, id, list[0].id, { status: "in" });
  assert.equal(await item(id), undefined);
  assert.deepEqual(await fresh(off), [0, 0, 0, 1]);
  await sharing.revokeLink(owner, off, link);
  assert.equal(await item(off), undefined);
});

test("an inbox belongs to one creator", async () => {
  const id = await gist();
  const ama = await arrive(id);
  await tick();
  await ama.say("Private");
  await tick();
  assert.deepEqual((await inbox.list(friend)).items, []);
  const asOf = new Date().toISOString();
  await inbox.seen(friend, { gist: id, asOf });
  await inbox.seen(friend, { gist: null, asOf });
  assert.deepEqual(await fresh(id), [1, 0, 0, 0]);
  for (const body of [{}, { gist: "x", asOf }, { gist: id, asOf: "soon" }])
    await assert.rejects(inbox.seen(owner, body), { status: 400 });
  await read(null);
  assert.deepEqual(await fresh(id), [0, 0, 0, 0]);
});
