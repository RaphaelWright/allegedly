import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { GuestGuard, GuestService, Kept } from "../dist/guests.js";
import { SharingService } from "../dist/sharing.js";
import { SharedService } from "../dist/shared.js";
import { SocialService } from "../dist/social.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const users = new WorkspaceService(db);
const stories = new StoryService(db);
const sharing = new SharingService(db);
const social = new SocialService(db);
const guests = new GuestService(db, null, social);
const shared = new SharedService(db);
const [owner, friend] = [0, 0].map(() => "test_" + randomUUID());
before(() => Promise.all([users.user(owner), users.user(friend)]));
after(async () => {
  await db.user.deleteMany({ where: { subject: { in: [owner, friend] } } });
  await db.$disconnect();
});

const gist = async (title = "The brunch", subject = owner) => {
  const { id } = await users.save(subject, { title });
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
const link = (id) =>
  sharing.createLink(owner, id, { label: "Girls", pin: null, days: null });
const arrive = async (token) =>
  (await guests.open(token, undefined, { pin: null })).session;
const at = (token, session, slide, version = 1) =>
  guests.progress(token, session, { version, slide });
const list = () => shared.list(friend);

test("a guest picks up where they stopped, until the slide is gone", async () => {
  const id = await gist();
  const { token } = await link(id);
  const [ama, efua] = [await arrive(token), await arrive(token)];
  const resume = async (session) => (await guests.story(token, session)).resume;
  assert.equal(await resume(ama), null);
  await at(token, ama, "slide-2");
  assert.equal(await resume(ama), "slide-2");
  assert.equal(await resume(efua), null);
  await assert.rejects(at(token, ama, "slide-99"), { status: 400 });
  await assert.rejects(at(token, ama, "slide-1", 7), { status: 409 });
  assert.equal(await resume(ama), "slide-2");
  await at(token, ama, null);
  assert.equal(await resume(ama), null);
  // The creator is never told who read how far.
  const told = JSON.stringify([
    await sharing.detail(owner, id),
    await social.responses(owner, id),
  ]);
  for (const word of ["slideKey", "finished", "keptAt", "userId"])
    assert.ok(!told.includes(word));
});

test("a kept story opens for the account that kept it and nobody else", async () => {
  const id = await gist("The dinner");
  const { token } = await link(id);
  const session = await arrive(token);
  await at(token, session, "slide-2");
  await guests.keep(token, session, friend);
  const mine = (await list()).find((row) => row.title === "The dinner");
  assert.equal(mine.step, 2);
  assert.equal(mine.finished, false);
  const kept = new Kept(mine.id, friend);
  const story = await guests.story(kept);
  assert.equal(story.resume, "slide-2");
  assert.equal(story.kept, true);
  // The same guest, so an answer given on either side is one answer.
  await guests.comment(kept, undefined, { name: "Ama", text: "From my Desk" });
  const { social: seen } = await guests.story(token, session);
  assert.equal(seen.comments[0].mine, true);
  await at(kept, undefined, null);
  assert.equal((await list()).find((row) => row.id === mine.id).finished, true);
  for (const attempt of [
    () => guests.story(new Kept(mine.id, owner)),
    () => guests.story(new Kept(randomUUID(), friend)),
    // An ID on its own is not a key.
    () => guests.story(mine.id, session),
    () => shared.drop(owner, mine.id),
    () =>
      guests.keep(token, undefined, owner).catch((e) => {
        assert.equal(e.status, 401);
        throw Object.assign(new Error(), { status: 404 });
      }),
  ])
    await assert.rejects(attempt(), { status: 404 });
  await shared.drop(friend, mine.id);
  await assert.rejects(guests.story(kept), { status: 404 });
  await guests.story(token, session);
});

test("a kept story leaves the Desk when it can no longer be opened", async () => {
  const has = async (title) =>
    (await list()).some((row) => row.title === title);
  const keep = async (title) => {
    const id = await gist(title);
    const { id: linkId, token } = await link(id);
    await guests.keep(token, await arrive(token), friend);
    assert.ok(await has(title));
    return { id, linkId };
  };
  const [off, down, out, late] = await Promise.all(
    ["Off", "Down", "Out", "Late"].map(keep),
  );
  await sharing.revokeLink(owner, off.id, off.linkId);
  await sharing.unpublish(owner, down.id);
  const [{ guests: inside }] = (await sharing.detail(owner, out.id)).links;
  await sharing.changeGuest(owner, out.id, inside[0].id, { status: "removed" });
  await assert.rejects(guests.story(new Kept(inside[0].id, friend)), {
    status: 403,
  });
  await db.invitation.update({
    where: { id: late.linkId },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  for (const title of ["Off", "Down", "Out", "Late"])
    assert.ok(!(await has(title)), title);
});

test("one story is one entry, even through two links", async () => {
  const id = await gist("Twice");
  for (const { token } of [await link(id), await link(id)])
    await guests.keep(token, await arrive(token), friend);
  assert.equal((await list()).filter((row) => row.title === "Twice").length, 1);
});

test("deleting an account lets go of kept stories, not the answers", async () => {
  const leaver = "test_" + randomUUID();
  const { token } = await link(await gist("Leaving"));
  const session = await arrive(token);
  await guests.keep(token, session, leaver);
  await guests.comment(token, session, { name: "Ama", text: "Still here" });
  await db.user.delete({ where: { subject: leaver } });
  const { social: seen } = await guests.story(token, session);
  assert.equal(seen.comments.length, 1);
});

test("naming a kept story requires an account, a link does not", async () => {
  const asked = [];
  const guard = new GuestGuard({
    canActivate: async () => asked.push(1) > 0,
  });
  const visit = (value) =>
    guard.canActivate({
      switchToHttp: () => ({
        getRequest: () => ({ headers: { "x-invitation": value } }),
      }),
    });
  await visit("A".repeat(43));
  await visit(undefined);
  assert.equal(asked.length, 0);
  await visit(randomUUID());
  assert.equal(asked.length, 1);
});
