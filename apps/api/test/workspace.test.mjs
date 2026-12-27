import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Database, WorkspaceService } from "../dist/workspace.js";

test("profiles and drafts are isolated across users", async () => {
  const db = new Database();
  const service = new WorkspaceService(db);
  const owner = "test_" + randomUUID();
  const friend = "test_" + randomUUID();
  const username = "tea_" + randomUUID().slice(0, 8);
  try {
    const first = await service.user(owner);
    assert.equal((await service.user(owner)).id, first.id);
    const input = {
      username,
      displayName: "Jess",
      aesthetic: "Classified",
      agreed: true,
    };
    await service.profile(owner, input);
    await assert.rejects(service.profile(friend, input), { status: 409 });
    // Nobody gets a profile without saying they are 18 and accept the terms.
    const { agreed: _agreed, ...silent } = input;
    for (const body of [silent, { ...silent, agreed: false }])
      await assert.rejects(service.profile(friend, body), { status: 400 });
    const when = async () =>
      (await db.user.findUnique({ where: { subject: owner } })).agreedAt;
    const agreedAt = await when();
    assert.ok(agreedAt);
    await service.profile(owner, { ...input, displayName: "Jessica" });
    assert.deepEqual(await when(), agreedAt);
    await assert.rejects(
      service.profile(owner, { ...input, subject: friend }),
      { status: 400 },
    );
    await assert.rejects(service.save(owner, { title: "   " }), {
      status: 400,
    });
    const file = await service.save(owner, { title: "The brunch" });
    assert.deepEqual(await service.list(friend), []);
    await assert.rejects(service.save(friend, { title: "Changed" }, file.id), {
      status: 404,
    });
    await assert.rejects(service.remove(friend, file.id), { status: 404 });
    assert.equal(
      (await service.save(owner, { title: "Brunch update" }, file.id)).title,
      "Brunch update",
    );
    await service.remove(owner, file.id);
    assert.deepEqual(await service.list(owner), []);
  } finally {
    await db.user.deleteMany({ where: { subject: { in: [owner, friend] } } });
    await db.$disconnect();
  }
});

test("receipt image processing checks actual format and removes metadata", async () => {
  const { sanitiseImage } = await import("../dist/receipts.js");
  const { default: sharp } = await import("sharp");
  const original = await sharp({
    create: { width: 16, height: 12, channels: 3, background: "pink" },
  })
    .jpeg()
    .withMetadata()
    .toBuffer();
  const clean = await sanitiseImage(original, "image/jpeg");
  const metadata = await sharp(clean).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.exif, undefined);
  await assert.rejects(sanitiseImage(original, "image/png"), { status: 400 });
  await assert.rejects(
    sanitiseImage(Buffer.from("not an image"), "image/png"),
    { status: 400 },
  );
});
