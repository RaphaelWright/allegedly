import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { after, before, test } from "node:test";
import { guestCode } from "@allegedly/contracts";
import { GuestService } from "../dist/guests.js";
import { ReceiptService } from "../dist/receipts.js";
import { SharingService } from "../dist/sharing.js";
import { SocialService } from "../dist/social.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const users = new WorkspaceService(db);
const stories = new StoryService(db);
const sharing = new SharingService(db);
const receipts = new ReceiptService(db, users);
receipts.storage = () => ({
  bucket: "vault",
  client: {
    send: async () => ({ Body: Readable.from(["image"]), ContentLength: 5 }),
  },
});
const guests = new GuestService(db, receipts, new SocialService(db));
const owner = "test_" + randomUUID();
const friend = "test_" + randomUUID();
let ownerId;
before(async () => {
  ownerId = (await users.user(owner)).id;
  await users.user(friend);
});
after(async () => {
  await db.user.deleteMany({ where: { subject: { in: [owner, friend] } } });
  await db.$disconnect();
});

const asset = () =>
  db.asset.create({
    data: {
      ownerId,
      label: "a",
      mime: "image/png",
      bytes: 1,
      readyKey: "receipts/" + randomUUID(),
    },
  });
const write = async (id, background, images = []) => {
  const { revision } = await stories.detail(owner, id);
  const saved = await stories.saveBrief(owner, id, {
    revision,
    brief: {
      template: "Classified",
      cast: [],
      background,
      receipts: images.map((image) => ({ assetId: image.id, caption: "" })),
      twist: "",
      question: "",
      options: [],
    },
  });
  return stories.generate(owner, id, saved);
};
const publish = async (id) => {
  const { revision } = await stories.detail(owner, id);
  await sharing.publish(owner, id, { revision });
};
const gist = async (background = "First version.", images = []) => {
  const { id } = await users.save(owner, { title: "The brunch" });
  await write(id, background, images);
  await publish(id);
  return id;
};
const link = (id, extra = {}) =>
  sharing.createLink(owner, id, {
    label: "Group chat",
    pin: null,
    days: null,
    ...extra,
  });
const says = async (token, session, text) =>
  JSON.stringify(await guests.story(token, session)).includes(text);

test("only the owner can publish, share or see sharing controls", async () => {
  const id = await gist();
  const { id: linkId } = await link(id);
  const { revision } = await stories.detail(owner, id);
  for (const attempt of [
    () => sharing.detail(friend, id),
    () => sharing.publish(friend, id, { revision }),
    () => sharing.unpublish(friend, id),
    () => sharing.createLink(friend, id, { label: "x", pin: null, days: null }),
    () => sharing.revokeLink(friend, id, linkId),
  ])
    await assert.rejects(attempt(), { status: 404 });
  // A link must be turned off through the gist it belongs to.
  await assert.rejects(sharing.revokeLink(owner, await gist(), linkId), {
    status: 404,
  });
  assert.equal((await sharing.detail(owner, id)).links[0].status, "on");
});

test("publishing needs slides and the current revision", async () => {
  const { id } = await users.save(owner, { title: "Empty" });
  await assert.rejects(sharing.publish(owner, id, { revision: 1 }), {
    status: 400,
  });
  await assert.rejects(link(id), { status: 400 });
  await write(id, "Text.");
  await assert.rejects(sharing.publish(owner, id, { revision: 1 }), {
    status: 409,
  });
});

test("guests keep the published version until it is published again", async () => {
  const id = await gist();
  const { token } = await link(id);
  const { session } = await guests.open(token, undefined, { pin: null });
  await write(id, "Second version.");
  await users.save(owner, { title: "Renamed" }, id);
  assert.ok(await says(token, session, "First version."));
  assert.ok(!(await says(token, session, "Renamed")));
  assert.equal((await sharing.detail(owner, id)).changed, true);

  await publish(id);
  assert.ok(await says(token, session, "Second version."));
  assert.equal((await sharing.detail(owner, id)).changed, false);
  await publish(id);
  assert.equal(await db.storyVersion.count({ where: { gistId: id } }), 2);
  const listed = (await users.list(owner)).find((item) => item.id === id);
  assert.equal(listed.published, true);
  assert.ok(!("publishedId" in listed));
});

test("unpublishing stops guests and publishing again restores the link", async () => {
  const picture = await asset();
  const id = await gist("Text.", [picture]);
  const { token } = await link(id);
  const { session } = await guests.open(token, undefined, { pin: null });
  await sharing.unpublish(owner, id);
  await assert.rejects(guests.arrive(token), { status: 404 });
  await assert.rejects(guests.story(token, session), { status: 404 });
  await assert.rejects(guests.media(token, session, picture.id), {
    status: 404,
  });
  await publish(id);
  // The same browser is still recognised.
  await guests.story(token, session);
});

test("turned-off and expired links stop the story and its images", async () => {
  const picture = await asset();
  const id = await gist("Text.", [picture]);
  const off = await link(id);
  const old = await link(id, { days: 1 });
  for (const { token, id: linkId } of [off, old]) {
    const { session } = await guests.open(token, undefined, { pin: null });
    assert.equal((await guests.media(token, session, picture.id)).bytes, 5);
    if (linkId === off.id) await sharing.revokeLink(owner, id, linkId);
    else
      await db.invitation.update({
        where: { id: linkId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
    for (const attempt of [
      () => guests.arrive(token, session),
      () => guests.open(token, undefined, { pin: null }),
      () => guests.story(token, session),
      () => guests.media(token, session, picture.id),
    ])
      await assert.rejects(attempt(), { status: 404 });
  }
  const { links } = await sharing.detail(owner, id);
  assert.deepEqual(links.map((item) => item.status).sort(), ["expired", "off"]);
});

test("a guest session opens one story and only its published images", async () => {
  const [mine, other, draftOnly] = [
    await asset(),
    await asset(),
    await asset(),
  ];
  const first = await gist("One.", [mine]);
  const second = await gist("Two.", [other]);
  const a = await link(first);
  const b = await link(second);
  const { session } = await guests.open(a.token, undefined, { pin: null });
  await assert.rejects(guests.story(b.token, session), { status: 401 });
  await assert.rejects(guests.media(b.token, session, other.id), {
    status: 401,
  });
  await assert.rejects(guests.media(a.token, session, other.id), {
    status: 404,
  });
  await write(first, "One.", [mine, draftOnly]);
  await assert.rejects(guests.media(a.token, session, draftOnly.id), {
    status: 404,
  });
  await guests.media(a.token, session, mine.id);
  await assert.rejects(guests.media(a.token, undefined, mine.id), {
    status: 401,
  });
  await db.guestSession.updateMany({
    where: { invitationId: a.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await assert.rejects(guests.story(a.token, session), { status: 401 });
});

test("PIN guesses are limited, even in parallel", async () => {
  const id = await gist();
  await assert.rejects(link(id, { pin: "12" }), { status: 400 });
  const { id: linkId, token } = await link(id, { pin: "2468" });
  assert.equal((await guests.arrive(token)).needsPin, true);
  await assert.rejects(guests.open(token, undefined, { pin: null }), {
    status: 401,
  });
  await assert.rejects(guests.open(token, undefined, { pin: "0000" }), {
    status: 401,
  });

  const { session } = await guests.open(token, undefined, { pin: "2468" });
  assert.equal((await guests.arrive(token, session)).needsPin, false);
  const row = () => db.invitation.findUnique({ where: { id: linkId } });
  assert.equal((await row()).failedPins, 0);

  const results = await Promise.allSettled(
    Array.from({ length: 12 }, () =>
      guests.open(token, undefined, { pin: "1111" }),
    ),
  );
  const count = (status) =>
    results.filter((r) => r.reason?.status === status).length;
  assert.equal(count(401), 5);
  assert.equal(count(429), 7);
  await assert.rejects(guests.open(token, undefined, { pin: "2468" }), {
    status: 429,
  });
  const wait = async () => (await row()).lockedUntil.getTime() - Date.now();
  assert.ok(Math.abs((await wait()) - 15 * 60000) < 10000);
  // Someone already inside is not thrown out by another person's guesses.
  await guests.story(token, session);

  const unlock = () =>
    db.invitation.update({
      where: { id: linkId },
      data: { lockedUntil: new Date(Date.now() - 1000) },
    });
  await unlock();
  for (let i = 0; i < 5; i++)
    await assert.rejects(guests.open(token, undefined, { pin: "1111" }), {
      status: 401,
    });
  assert.ok(Math.abs((await wait()) - 30 * 60000) < 10000);
  await unlock();
  await guests.open(token, undefined, { pin: "2468" });
});

const come = async (token, name = null, pin = null) =>
  (await guests.open(token, undefined, { pin, name })).session;
const list = async (id) => (await sharing.detail(owner, id)).links[0].guests;
const refusal = (reason) => (error) =>
  error.status === 403 && error.getResponse().reason === reason;
const answer = async (token, session) => {
  const { version, document } = await guests.story(token, session);
  return {
    version,
    slide: document.slides[0].id,
    sticker: "GIRL???",
    on: true,
  };
};

test("a guest on an approval link waits until the creator lets them in", async () => {
  const picture = await asset();
  const id = await gist("Text.", [picture]);
  const { token } = await link(id, { approval: true, pin: "2468" });
  assert.deepEqual(await guests.arrive(token), {
    needsPin: true,
    needsName: true,
    watermark: true,
    state: "new",
  });
  await assert.rejects(come(token, "Ama"), { status: 401 });
  await assert.rejects(come(token, null, "2468"), { status: 400 });
  await assert.rejects(come(token, "   ", "2468"), { status: 400 });
  const session = await come(token, " Ama ", "2468");
  assert.deepEqual(await guests.arrive(token, session), {
    needsPin: false,
    needsName: false,
    watermark: true,
    state: "waiting",
  });
  for (const attempt of [
    () => guests.story(token, session),
    () => guests.media(token, session, picture.id),
    () => guests.vote(token, session, {}),
    () => guests.react(token, session, {}),
    () => guests.comment(token, session, { name: "Ama", text: "Hi" }),
    () => guests.open(token, session, { pin: "2468", name: "Ama" }),
  ])
    await assert.rejects(attempt(), refusal("waiting"));
  const waiting = async () =>
    (await users.list(owner)).find((row) => row.id === id).waiting;
  assert.equal(await waiting(), 1);
  const [ama] = await list(id);
  assert.deepEqual([ama.name, ama.status], ["Ama", "waiting"]);
  await sharing.changeGuest(owner, id, ama.id, { status: "in" });
  assert.equal(await waiting(), 0);
  assert.ok(await says(token, session, "Text."));
  // One guest's approval lets nobody else in.
  const other = await come(token, "Efua", "2468");
  await assert.rejects(guests.story(token, other), refusal("waiting"));
});

test("a removed guest loses access and answers, and only on that browser", async () => {
  const id = await gist();
  const { token } = await link(id);
  const [session, other] = [await come(token), await come(token)];
  await guests.react(token, session, await answer(token, session));
  await guests.comment(token, session, { name: "Ama", text: "Leaving this" });
  const ama = (await list(id)).find((guest) => guest.name === "Ama");
  assert.equal(ama.comments, 1);
  await sharing.changeGuest(owner, id, ama.id, { status: "removed" });
  for (const attempt of [
    () => guests.story(token, session),
    () => guests.comment(token, session, { name: "Ama", text: "Again" }),
    () => guests.open(token, session, { pin: null }),
  ])
    await assert.rejects(attempt(), refusal("removed"));
  assert.equal((await guests.arrive(token, session)).state, "removed");
  assert.ok(!(await says(token, other, "Leaving this")));
  for (const model of [db.comment, db.reaction, db.pollVote])
    assert.equal(await model.count({ where: { sessionId: ama.id } }), 0);
  // The documented limit: another browser is a new guest.
  await guests.story(token, await come(token));
  await sharing.changeGuest(owner, id, ama.id, { status: "in" });
  await guests.story(token, session);
});

test("answers sent while a guest is being removed leave nothing behind", async () => {
  const id = await gist();
  const { token } = await link(id);
  const session = await come(token);
  const [guest] = await list(id);
  const reaction = await answer(token, session);
  await Promise.allSettled([
    ...["a", "b", "c"].map((text) =>
      guests.comment(token, session, { name: "Ama", text }),
    ),
    guests.react(token, session, reaction),
    sharing.changeGuest(owner, id, guest.id, { status: "removed" }),
  ]);
  const where = { sessionId: guest.id };
  assert.equal(await db.comment.count({ where }), 0);
  assert.equal(await db.reaction.count({ where }), 0);
});

test("reactions and comments can be switched off for one link", async () => {
  const id = await gist();
  const quiet = await link(id, { comments: false, reactions: false });
  const loud = await link(id);
  const [a, b] = [await come(quiet.token), await come(loud.token)];
  const { social } = await guests.story(quiet.token, a);
  assert.deepEqual(social.can, { react: false, comment: false });
  assert.deepEqual(social.reactions, {});
  const say = (token, session) =>
    guests.comment(token, session, { name: "Ama", text: "Hidden words" });
  await assert.rejects(say(quiet.token, a), refusal("closed"));
  const reaction = await answer(quiet.token, a);
  await assert.rejects(
    guests.react(quiet.token, a, reaction),
    refusal("closed"),
  );
  await say(loud.token, b);
  // Switching off hides what was said. Switching on brings it back.
  await sharing.changeLink(owner, id, loud.id, { comments: false });
  assert.ok(!(await says(loud.token, b, "Hidden words")));
  await sharing.changeLink(owner, id, loud.id, { comments: true });
  assert.ok(await says(loud.token, b, "Hidden words"));
});

test("a marked link tells guests first, then marks each copy differently", async () => {
  const id = await gist();
  const marked = await link(id);
  const plain = await link(id, { watermark: false });
  assert.equal((await guests.arrive(marked.token)).watermark, true);
  assert.equal((await guests.arrive(plain.token)).watermark, false);
  const [a, b, c] = [
    await come(marked.token),
    await come(marked.token),
    await come(plain.token),
  ];
  const mark = async (token, session) =>
    (await guests.story(token, session)).watermark;
  const first = await mark(marked.token, a);
  assert.match(first.code, /^[0-9A-F]{4}-[0-9A-F]{4}$/);
  assert.notEqual(first.code, (await mark(marked.token, b)).code);
  assert.deepEqual(await mark(marked.token, a), first);
  assert.equal(await mark(plain.token, c), null);
  // The creator finds the same code beside the guest.
  const { links } = await sharing.detail(owner, id);
  const listed = links.find((l) => l.id === marked.id);
  assert.equal(listed.watermark, true);
  assert.ok(listed.guests.some((g) => guestCode(g.id) === first.code));
  // Switching it reaches stories that are already open.
  await sharing.changeLink(owner, id, marked.id, { watermark: false });
  assert.equal((await guests.current(marked.token, a)).watermark, null);
});

test("changing approval later spares guests inside and frees those waiting", async () => {
  const id = await gist();
  const { id: linkId, token } = await link(id);
  const inside = await come(token);
  await sharing.changeLink(owner, id, linkId, { approval: true });
  await guests.story(token, inside);
  const late = await come(token, "Efua");
  await assert.rejects(guests.story(token, late), refusal("waiting"));
  await sharing.changeLink(owner, id, linkId, { approval: false });
  await guests.story(token, late);
});

test("only the owner can manage guests, through the right gist", async () => {
  const [id, second] = [await gist(), await gist()];
  const { id: linkId, token } = await link(id, { approval: true });
  const session = await come(token, "Ama");
  const [guest] = await list(id);
  const inside = { status: "in" };
  for (const [who, where] of [
    [friend, id],
    [owner, second],
  ]) {
    await assert.rejects(sharing.changeGuest(who, where, guest.id, inside), {
      status: 404,
    });
    await assert.rejects(
      sharing.changeLink(who, where, linkId, { approval: false }),
      { status: 404 },
    );
  }
  for (const body of [{}, { status: "waiting" }, { status: "in", x: 1 }])
    await assert.rejects(sharing.changeGuest(owner, id, guest.id, body), {
      status: 400,
    });
  await assert.rejects(
    sharing.changeLink(owner, id, linkId, { pinHash: null }),
    { status: 400 },
  );
  await assert.rejects(guests.story(token, session), refusal("waiting"));
});

test("tokens and PINs are stored as hashes only", async () => {
  const id = await gist();
  const { id: linkId, token } = await link(id, { pin: "97531864" });
  const { session } = await guests.open(token, undefined, { pin: "97531864" });
  const stored = JSON.stringify(
    await db.invitation.findUnique({
      where: { id: linkId },
      include: { sessions: true },
    }),
  );
  for (const secret of [token, session, "97531864"])
    assert.ok(!stored.includes(secret));
  assert.ok(!JSON.stringify(await sharing.detail(owner, id)).includes("Hash"));
  for (const bad of [undefined, "", "x", "é".repeat(43), linkId])
    await assert.rejects(guests.arrive(bad), { status: 404 });
});

test("a published receipt cannot be deleted until it is unpublished", async () => {
  const picture = await asset();
  const id = await gist("Text.", [picture]);
  await write(id, "No picture now.");
  await assert.rejects(receipts.remove(owner, picture.id), { status: 409 });
  await sharing.unpublish(owner, id);
  await receipts.remove(owner, picture.id);
});

test("deleting a gist or account removes versions, links and sessions", async () => {
  const id = await gist();
  const { id: linkId, token } = await link(id);
  await guests.open(token, undefined, { pin: null });
  await users.remove(owner, id);
  await assert.rejects(guests.arrive(token), { status: 404 });
  assert.equal(await db.storyVersion.count({ where: { gistId: id } }), 0);
  assert.equal(
    await db.guestSession.count({ where: { invitationId: linkId } }),
    0,
  );
  await gist("Text.", [await asset()]);
  await db.user.delete({ where: { subject: owner } });
  assert.equal(await db.gist.count({ where: { ownerId } }), 0);
});
