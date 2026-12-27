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
const server = createServer(async (req, res) => {
  const key = new URL(req.url, "http://local").pathname.replace("/vault/", "");
  if (req.method === "PUT") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    objects.set(key, Buffer.concat(chunks));
    return res.writeHead(200).end();
  }
  if (req.method === "DELETE") {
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
