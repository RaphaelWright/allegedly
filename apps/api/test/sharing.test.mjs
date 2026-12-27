import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { after, before, test } from "node:test";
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
  const { session } = await guests.open(token, { pin: null });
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
  const { session } = await guests.open(token, { pin: null });
  await sharing.unpublish(owner, id);
  await assert.rejects(guests.arrive(token), { status: 404 });
  await assert.rejects(guests.story(token, session), { status: 404 });
  await assert.rejects(guests.image(token, session, picture.id), {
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
    const { session } = await guests.open(token, { pin: null });
    assert.equal((await guests.image(token, session, picture.id)).bytes, 5);
    if (linkId === off.id) await sharing.revokeLink(owner, id, linkId);
    else
      await db.invitation.update({
        where: { id: linkId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
    for (const attempt of [
      () => guests.arrive(token, session),
      () => guests.open(token, { pin: null }),
      () => guests.story(token, session),
      () => guests.image(token, session, picture.id),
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
  const { session } = await guests.open(a.token, { pin: null });
  await assert.rejects(guests.story(b.token, session), { status: 401 });
  await assert.rejects(guests.image(b.token, session, other.id), {
    status: 401,
  });
  await assert.rejects(guests.image(a.token, session, other.id), {
    status: 404,
  });
  await write(first, "One.", [mine, draftOnly]);
  await assert.rejects(guests.image(a.token, session, draftOnly.id), {
    status: 404,
  });
  await guests.image(a.token, session, mine.id);
  await assert.rejects(guests.image(a.token, undefined, mine.id), {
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
  assert.deepEqual(await guests.arrive(token), { needsPin: true });
  await assert.rejects(guests.open(token, { pin: null }), { status: 401 });
  await assert.rejects(guests.open(token, { pin: "0000" }), { status: 401 });

  const { session } = await guests.open(token, { pin: "2468" });
  assert.deepEqual(await guests.arrive(token, session), { needsPin: false });
  const row = () => db.invitation.findUnique({ where: { id: linkId } });
  assert.equal((await row()).failedPins, 0);

  const results = await Promise.allSettled(
    Array.from({ length: 12 }, () => guests.open(token, { pin: "1111" })),
  );
  const count = (status) =>
    results.filter((r) => r.reason?.status === status).length;
  assert.equal(count(401), 5);
  assert.equal(count(429), 7);
  await assert.rejects(guests.open(token, { pin: "2468" }), { status: 429 });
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
    await assert.rejects(guests.open(token, { pin: "1111" }), { status: 401 });
  assert.ok(Math.abs((await wait()) - 30 * 60000) < 10000);
  await unlock();
  await guests.open(token, { pin: "2468" });
});

test("tokens and PINs are stored as hashes only", async () => {
  const id = await gist();
  const { id: linkId, token } = await link(id, { pin: "97531864" });
  const { session } = await guests.open(token, { pin: "97531864" });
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
  await guests.open(token, { pin: null });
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
