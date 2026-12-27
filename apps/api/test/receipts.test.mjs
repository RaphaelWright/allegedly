import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { ReceiptService } from "../dist/receipts.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

// A path-style S3 stand-in. It does not verify signatures, bucket CORS or
// lifecycle rules, so those still need a check against a real R2 bucket.
const objects = new Map();
let refuseDeletes = false;
const server = createServer(async (req, res) => {
  const key = new URL(req.url, "http://local").pathname.replace("/vault/", "");
  if (req.method === "PUT") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    objects.set(key, Buffer.concat(chunks));
    return res.writeHead(200).end();
  }
  if (req.method === "DELETE") {
    if (refuseDeletes) return res.writeHead(403).end();
    objects.delete(key);
    return res.writeHead(204).end();
  }
  const body = objects.get(key);
  if (!body)
    return res
      .writeHead(404, { "Content-Type": "application/xml" })
      .end("<Error><Code>NoSuchKey</Code></Error>");
  res.writeHead(200, { "Content-Length": body.length }).end(body);
});

const db = new Database();
const service = new ReceiptService(db, new WorkspaceService(db));
const owner = "test_" + randomUUID();
const friend = "test_" + randomUUID();
let client;
let image;

before(async () => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  client = new S3Client({
    region: "auto",
    endpoint: "http://127.0.0.1:" + server.address().port,
    forcePathStyle: true,
    credentials: { accessKeyId: "local", secretAccessKey: "local" },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  service.storage = () => ({ bucket: "vault", client });
  image = await sharp({
    create: { width: 40, height: 30, channels: 3, background: "pink" },
  })
    .png()
    .toBuffer();
});
after(async () => {
  await db.user.deleteMany({ where: { subject: { in: [owner, friend] } } });
  await db.$disconnect();
  client.destroy();
  server.closeAllConnections();
  server.close();
});

const reserve = (bytes = image.length) =>
  service.reserve(owner, { label: "chat.png", mime: "image/png", bytes });
const put = (url, body) => fetch(url, { method: "PUT", body });

test("a receipt is filed, read and deleted by its owner only", async () => {
  const ticket = await reserve();
  assert.deepEqual(
    await service.list(owner),
    [],
    "pending uploads stay hidden",
  );
  await assert.rejects(service.read(owner, ticket.id), { status: 404 });
  await put(ticket.url, image);
  await assert.rejects(service.finish(friend, ticket.id), { status: 404 });
  await service.finish(owner, ticket.id);
  await service.finish(owner, ticket.id);

  const [filed] = await service.list(owner);
  assert.equal(filed.id, ticket.id);
  assert.equal(filed.label, "chat.png");
  assert.deepEqual(await service.list(friend), []);
  assert.equal(objects.has("incoming/" + ticket.id), false);

  await assert.rejects(service.read(friend, ticket.id), { status: 404 });
  const { url } = await service.read(owner, ticket.id);
  const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
  assert.equal((await sharp(bytes).metadata()).format, "webp");
  assert.equal(filed.bytes, bytes.length);

  await assert.rejects(service.remove(friend, ticket.id), { status: 404 });
  await service.remove(owner, ticket.id);
  assert.equal(objects.size, 0);
  assert.deepEqual(await service.list(owner), []);
});

test("an upload that differs from its reservation is refused", async () => {
  const ticket = await reserve(image.length - 1);
  await assert.rejects(service.finish(owner, ticket.id), { status: 400 });
  await put(ticket.url, image);
  await assert.rejects(service.finish(owner, ticket.id), { status: 400 });
  assert.deepEqual(await service.list(owner), []);
  await service.remove(owner, ticket.id);
});

// Left half red, right half blue, 200 by 100.
const split = () =>
  sharp({ create: { width: 200, height: 100, channels: 3, background: "red" } })
    .composite([
      {
        input: {
          create: { width: 100, height: 100, channels: 3, background: "blue" },
        },
        left: 100,
        top: 0,
      },
    ])
    .png()
    .toBuffer();
async function fileSplit() {
  const body = await split();
  const ticket = await reserve(body.length);
  await put(ticket.url, body);
  await service.finish(owner, ticket.id);
  return ticket.id;
}
const stored = async (id) =>
  objects.get((await db.asset.findUnique({ where: { id } })).readyKey);
const pixels = (bytes) =>
  sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const all = { x: 0, y: 0, width: 1, height: 1 };

test("covering burns into the pixels and deletes the original", async () => {
  const id = await fileSplit();
  const { version } = await service.read(owner, id);
  const before = (await db.asset.findUnique({ where: { id } })).readyKey;
  const covers = [{ x: 0.5, y: 0, width: 0.5, height: 1 }];
  const mark = { version, covers, crop: null };

  await assert.rejects(service.edit(friend, id, mark), { status: 404 });
  assert.deepEqual(await service.edit(owner, id, mark), {
    width: 200,
    height: 100,
    originalDeleted: true,
  });
  assert.equal(objects.has(before), false);
  const { data, info } = await pixels(await stored(id));
  let kept = false;
  for (let i = 0; i < data.length; i += info.channels) {
    assert.ok(data[i + 2] < 120, "no blue is left anywhere");
    if (data[i] > 200) kept = true;
  }
  assert.ok(kept, "the uncovered half stays");
  const [filed] = await service.list(owner);
  assert.equal(filed.bytes, (await stored(id)).length);

  await assert.rejects(service.edit(owner, id, mark), { status: 409 });
  await service.remove(owner, id);
  assert.equal(objects.size, 0);
});

test("cropping keeps only the chosen part, with covers placed first", async () => {
  const id = await fileSplit();
  const { version } = await service.read(owner, id);
  const result = await service.edit(owner, id, {
    version,
    covers: [{ x: 0.75, y: 0, width: 0.25, height: 1 }],
    crop: { x: 0.5, y: 0.25, width: 0.5, height: 0.5 },
  });
  assert.deepEqual([result.width, result.height], [100, 50]);
  const { data, info } = await pixels(await stored(id));
  const at = (x) => [
    ...data.subarray((25 * info.width + x) * 3).subarray(0, 3),
  ];
  assert.ok(at(20)[2] > 200, "blue is kept");
  assert.ok(at(80)[2] < 60, "the cover lands in the right place");
  for (let i = 0; i < data.length; i += 3) assert.ok(data[i] < 120, "no red");
  await service.remove(owner, id);
});

test("only one of two simultaneous edits applies", async () => {
  const id = await fileSplit();
  const { version } = await service.read(owner, id);
  const edits = [0, 0.5].map((x) =>
    service.edit(owner, id, {
      version,
      covers: [{ x, y: 0, width: 0.5, height: 1 }],
      crop: null,
    }),
  );
  const results = await Promise.allSettled(edits);
  assert.deepEqual(results.map((r) => r.status).sort(), [
    "fulfilled",
    "rejected",
  ]);
  assert.equal(objects.size, 1, "the losing file is not left behind");
  await service.remove(owner, id);
});

test("an original that cannot be deleted is reported and retried", async () => {
  const id = await fileSplit();
  const { version } = await service.read(owner, id);
  refuseDeletes = true;
  const covered = { version, covers: [all], crop: null };
  const result = await service.edit(owner, id, covered);
  refuseDeletes = false;
  assert.equal(result.originalDeleted, false);
  assert.equal(objects.size, 2);
  await service.list(owner);
  for (let i = 0; i < 40 && objects.size > 1; i++)
    await new Promise((done) => setTimeout(done, 50));
  assert.equal(objects.size, 1);
  await service.remove(owner, id);
});

test("marks outside the image, empty edits and slivers are refused", async () => {
  const id = await fileSplit();
  const { version } = await service.read(owner, id);
  for (const body of [
    { version, covers: [], crop: null },
    { version, covers: [{ ...all, x: 0.5 }], crop: null },
    { version, covers: [{ ...all, x: -1 }], crop: null },
    { version, covers: [], crop: { x: 0, y: 0, width: 0.01, height: 1 } },
    { covers: [all], crop: null },
  ])
    await assert.rejects(service.edit(owner, id, body), { status: 400 });
  assert.equal(objects.size, 1);
  await service.remove(owner, id);
});

test("reservations count towards the vault limit", async () => {
  const user = await db.user.findUnique({ where: { subject: owner } });
  await db.asset.create({
    data: {
      ownerId: user.id,
      label: "large",
      mime: "image/png",
      bytes: 128 * 1024 * 1024,
      readyKey: "receipts/" + randomUUID(),
    },
  });
  await assert.rejects(reserve(), { status: 409 });
});
