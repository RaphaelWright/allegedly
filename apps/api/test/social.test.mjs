import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { GuestService } from "../dist/guests.js";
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
const owner = "test_" + randomUUID();
const friend = "test_" + randomUUID();
before(() => Promise.all([users.user(owner), users.user(friend)]));
after(async () => {
  await db.user.deleteMany({ where: { subject: { in: [owner, friend] } } });
  await db.$disconnect();
});

const publish = async (id, change = {}) => {
  let { revision } = await stories.detail(owner, id);
  ({ revision } = await stories.saveBrief(owner, id, {
    revision,
    brief: {
      template: "Classified",
      cast: [],
      background: "It started on a Tuesday.",
      receipts: [],
      twist: "",
      question: "What are we doing?",
      options: ["Walk away.", "Emergency meeting."],
      ...change,
    },
  }));
  ({ revision } = await stories.generate(owner, id, { revision }));
  await sharing.publish(owner, id, { revision });
};
const gist = async () => {
  const { id } = await users.save(owner, { title: "The brunch" });
  await publish(id);
  return id;
};
const link = (id, label = "Girls", days = null) =>
  sharing.createLink(owner, id, { label, pin: null, days });
const arrive = async (token) => {
  const { session, expiresAt } = await guests.open(token, undefined, {
    pin: null,
  });
  const load = () => guests.story(token, session);
  const poll = async () => {
    const { version, document } = await load();
    const element = document.slides
      .flatMap((s) => s.elements)
      .find((e) => e.type === "poll");
    return { version, poll: element.id };
  };
  return {
    session,
    expiresAt,
    load,
    poll,
    vote: async (option) =>
      guests.vote(token, session, { ...(await poll()), option }),
    react: async (slide, sticker, on = true) =>
      guests.react(token, session, {
        version: (await load()).version,
        slide,
        sticker,
        on,
      }),
    say: (text, name = "Ama") => guests.comment(token, session, { name, text }),
  };
};

test("a browser is remembered for as long as its link works", async () => {
  const id = await gist();
  const week = await arrive((await link(id, "a", 7)).token);
  const open = await arrive((await link(id)).token);
  const days = (guest) => (guest.expiresAt - Date.now()) / 86400000;
  assert.ok(Math.abs(days(week) - 7) < 0.01);
  assert.ok(Math.abs(days(open) - 400) < 0.01);
});

test("each guest has one changeable vote and sees results after voting", async () => {
  const { token } = await link(await gist());
  const [a, b] = [await arrive(token), await arrive(token)];
  const { poll } = await a.poll();
  await a.vote("option-1");
  await a.vote("option-2");
  assert.deepEqual((await b.load()).social.polls, {});
  const seen = (await b.vote("option-1")).polls[poll];
  assert.deepEqual(seen, {
    choice: "option-1",
    counts: { "option-1": 1, "option-2": 1 },
  });
  await assert.rejects(a.vote("option-9"), { status: 400 });
  await Promise.all(Array.from({ length: 5 }, () => a.vote("option-2")));
  assert.equal((await a.load()).social.polls[poll].counts["option-2"], 1);
});

test("answers survive a republish only where the slide is unchanged", async () => {
  const id = await gist();
  const { token } = await link(id);
  const guest = await arrive(token);
  await guest.vote("option-1");
  await guest.react("slide-1", "HERH!");
  const { version, poll } = await guest.poll();

  // A plot twist pushes the poll to another slide, but it reads the same.
  await publish(id, { twist: "She was not his cousin." });
  const moved = await guest.poll();
  assert.notEqual(moved.poll, poll);
  const { social: kept } = await guest.load();
  assert.equal(kept.polls[moved.poll].choice, "option-1");
  assert.deepEqual(kept.reactions["slide-1"].mine, ["HERH!"]);
  // A page still showing the old version cannot vote on the wrong poll.
  await assert.rejects(
    guests.vote(token, guest.session, { version, poll, option: "option-1" }),
    { status: 409 },
  );

  await publish(id, { question: "Would you believe him?" });
  assert.deepEqual((await guest.load()).social.polls, {});
});

test("stickers toggle per slide and only branded ones are accepted", async () => {
  const { token } = await link(await gist());
  const [a, b] = [await arrive(token), await arrive(token)];
  await a.react("slide-1", "GIRL???");
  await a.react("slide-1", "GIRL???");
  const after = await b.react("slide-1", "GIRL???");
  assert.equal(after.reactions["slide-1"].counts["GIRL???"], 2);
  assert.deepEqual(after.reactions["slide-2"].counts, {});
  const undone = await b.react("slide-1", "GIRL???", false);
  assert.deepEqual(undone.reactions["slide-1"], {
    mine: [],
    counts: { "GIRL???": 1 },
  });
  await assert.rejects(a.react("slide-1", "rude"), { status: 400 });
  await assert.rejects(a.react("slide-99", "HERH!"), { status: 400 });
});

test("comments stay within one link and belong to their author", async () => {
  const id = await gist();
  const [girls, cousin] = [await link(id), await link(id, "Cousin")];
  const [a, b] = [await arrive(girls.token), await arrive(girls.token)];
  const c = await arrive(cousin.token);
  const [mine] = (await a.say("  Block him.  ")).comments;
  assert.equal(mine.text, "Block him.");
  assert.equal(mine.mine, true);
  assert.equal((await a.load()).social.name, "Ama");
  assert.equal((await b.load()).social.comments[0].mine, false);
  assert.deepEqual((await c.load()).social.comments, []);
  for (const [token, guest] of [
    [girls.token, b],
    [cousin.token, c],
  ])
    await assert.rejects(guests.removeComment(token, guest.session, mine.id), {
      status: 404,
    });
  await assert.rejects(a.say("x", "  "), { status: 400 });
  await assert.rejects(a.say("x".repeat(301)), { status: 400 });
  const left = await guests.removeComment(girls.token, a.session, mine.id);
  assert.deepEqual(left.comments, []);
});

test("comment floods are limited, even in parallel", async () => {
  const guest = await arrive((await link(await gist())).token);
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, () => guest.say("hello")),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 5);
  assert.ok(results.every((r) => !r.reason || r.reason.status === 429));
});

test("turning a link off stops answers and keeps earlier ones for the owner", async () => {
  const id = await gist();
  const { id: linkId, token } = await link(id);
  const guest = await arrive(token);
  await guest.vote("option-2");
  await guest.react("slide-2", "I KNEW IT");
  await guest.say("Told you.");
  const { version, poll } = await guest.poll();
  await sharing.revokeLink(owner, id, linkId);
  for (const attempt of [
    () =>
      guests.vote(token, guest.session, { version, poll, option: "option-1" }),
    () => guest.say("Still here"),
  ])
    await assert.rejects(attempt(), { status: 404 });

  await sharing.unpublish(owner, id);
  const seen = await social.responses(owner, id);
  assert.equal(seen.published, false);
  assert.deepEqual(seen.polls, [
    {
      question: "What are we doing?",
      options: [
        { label: "Walk away.", votes: 0 },
        { label: "Emergency meeting.", votes: 1 },
      ],
    },
  ]);
  assert.deepEqual(seen.reactions, [{ slide: 2, counts: { "I KNEW IT": 1 } }]);
  const [comment] = seen.comments;
  assert.equal(comment.link, "Girls");

  await assert.rejects(social.responses(friend, id), { status: 404 });
  await assert.rejects(social.removeAny(friend, id, comment.id), {
    status: 404,
  });
  await assert.rejects(social.removeAny(owner, await gist(), comment.id), {
    status: 404,
  });
  await social.removeAny(owner, id, comment.id);
  assert.deepEqual((await social.responses(owner, id)).comments, []);
});

test("a full link forgets idle guests before turning anyone away", async () => {
  const { id: invitationId, token } = await link(await gist());
  const first = await arrive(token);
  await first.vote("option-1");
  const idle = await arrive(token);
  await db.guestSession.createMany({
    data: Array.from({ length: 498 }, () => ({
      invitationId,
      tokenHash: randomUUID(),
      expiresAt: new Date(Date.now() + 60000),
    })),
  });
  await arrive(token);
  await first.load();
  await assert.rejects(idle.load(), { status: 401 });
});

test("deleting a gist removes every answer", async () => {
  const id = await gist();
  const guest = await arrive((await link(id)).token);
  await guest.vote("option-1");
  await guest.react("slide-1", "HERH!");
  await guest.say("Bye");
  await users.remove(owner, id);
  const where = { where: { gistId: id } };
  assert.deepEqual(
    await Promise.all([
      db.pollVote.count(where),
      db.reaction.count(where),
      db.comment.count(where),
    ]),
    [0, 0, 0],
  );
});
