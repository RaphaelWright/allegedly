import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { after, test } from "node:test";
import sharp from "sharp";
import { AccountService } from "../dist/account.js";
import { AvatarService } from "../dist/avatar.js";
import { ReceiptService } from "../dist/receipts.js";
import { hashToken } from "../dist/secrets.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const users = new WorkspaceService(db);
const files = new ReceiptService(db, users);
const accounts = new AccountService(db, files);
const avatars = new AvatarService(db, users, files, accounts);

// Stands in for storage.
const objects = new Map();
files.store = async (key, body) => void objects.set(key, body);
files.erase = async (key) => void objects.delete(key);
files.fetch = async (key) => ({
  body: Readable.from([objects.get(key)]),
  bytes: objects.get(key).length,
});
const [jess, ama] = ["test_" + randomUUID(), "test_" + randomUUID()];
after(async () => {
  accounts.beforeApplicationShutdown();
  await db.user.deleteMany({ where: { subject: { in: [jess, ama] } } });
  await db.closedAccount.deleteMany({
    where: { subjectHash: { in: [jess, ama].map(hashToken) } },
  });
  await db.$disconnect();
});
const photo = async (background) => ({
  mime: "image/jpeg",
  image: (
    await sharp({ create: { width: 900, height: 600, channels: 3, background } })
      .withExif({ IFD0: { Artist: "Jess" } })
      .jpeg()
      .toBuffer()
  ).toString("base64"),
});

test("a profile picture is squared, stripped, replaced and removed", async () => {
  assert.equal((await users.me(jess)).avatar, null);
  await assert.rejects(avatars.read(jess), { status: 404 });
  const first = await avatars.save(jess, await photo("pink"));
  const me = await users.me(jess);
  assert.equal(me.avatar, first.avatar);
  assert.equal("avatarKey" in me, false);
  const { body } = await avatars.read(jess);
  const still = await sharp(Buffer.concat(await body.toArray())).metadata();
  assert.deepEqual([still.format, still.width, still.height], ["webp", 480, 480]);
  assert.equal(still.exif, undefined);
  await assert.rejects(avatars.read(ama), { status: 404 });

  const second = await avatars.save(jess, await photo("blue"));
  assert.notEqual(second.avatar, first.avatar);
  assert.equal(objects.size, 1, "the old file is deleted");
  await avatars.remove(jess);
  await avatars.remove(jess);
  assert.equal(objects.size, 0);
  assert.equal((await users.me(jess)).avatar, null);
});

test("anything but a real picture is refused", async () => {
  const real = await photo("pink");
  for (const bad of [
    {},
    { mime: "image/svg+xml", image: real.image },
    { mime: "image/png", image: real.image },
    { mime: "image/jpeg", image: Buffer.from("<html>").toString("base64") },
    { mime: "image/jpeg", image: "A".repeat(800_000) },
  ])
    await assert.rejects(avatars.save(jess, bad), { status: 400 });
  assert.equal(objects.size, 0);
});

test("deleting an account deletes its picture", async () => {
  await avatars.save(ama, await photo("pink"));
  await accounts.close(ama, { username: "" });
  await accounts.tidy();
  assert.equal(objects.size, 0);
  await assert.rejects(avatars.save(ama, await photo("pink")), { status: 410 });
  assert.equal(objects.size, 0);
});
