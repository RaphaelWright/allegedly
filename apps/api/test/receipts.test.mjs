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

  await assert.rejects(service.small(friend, ticket.id), { status: 404 });
  const small = await service.small(owner, ticket.id);
  const still = Buffer.concat(await small.body.toArray());
  assert.equal((await sharp(still).metadata()).format, "webp");
  assert.equal(small.bytes, still.length);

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
  assert.equal(objects.has("incoming/" + ticket.id), false);
  await service.remove(owner, ticket.id);
});

test("a refused original does not stay in storage", async () => {
  const fake = Buffer.from("not a picture at all");
  const ticket = await reserve(fake.length);
  await put(ticket.url, fake);
  assert.ok(objects.has("incoming/" + ticket.id));
  await assert.rejects(service.finish(owner, ticket.id), { status: 400 });
  assert.equal(objects.has("incoming/" + ticket.id), false);
  await service.remove(owner, ticket.id);
});

test("a thumbnail is made once, and never outlives its picture", async () => {
  const ticket = await reserve();
  await put(ticket.url, image);
  await service.finish(owner, ticket.id);
  const fetched = service.fetch;
  let loads = 0;
  service.fetch = (key) => (loads++, fetched.call(service, key));
  try {
    const look = async () => {
      const { body } = await service.small(owner, ticket.id);
      return Buffer.concat(await body.toArray());
    };
    const [first] = await Promise.all([look(), look(), look()]);
    assert.deepEqual(await look(), first);
    assert.ok(loads <= 3);
    const before = loads;
    await look();
    assert.equal(loads, before);
    const { version } = await service.read(owner, ticket.id);
    await service.edit(owner, ticket.id, {
      version,
      covers: [{ x: 0, y: 0, width: 1, height: 1 }],
      crop: null,
    });
    assert.notDeepEqual(await look(), first, "a cover shows at once");
  } finally {
    service.fetch = fetched;
  }
  await service.remove(owner, ticket.id);
  await assert.rejects(service.small(owner, ticket.id), { status: 404 });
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

// A WAV file as the browser writes it. Overrides build broken ones.
function wav(seconds, { rate = 16000, channels = 1, note = "" } = {}) {
  const count = Math.round(seconds * rate) * channels;
  const text = Buffer.from(note.padEnd(note.length + (note.length % 2)));
  const file = Buffer.alloc(52 + text.length + count * 2);
  file.write("RIFF", 0);
  file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(channels, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * channels * 2, 28);
  file.writeUInt16LE(channels * 2, 32);
  file.writeUInt16LE(16, 34);
  file.write("LIST", 36);
  file.writeUInt32LE(text.length, 40);
  text.copy(file, 44);
  file.write("data", 44 + text.length);
  file.writeUInt32LE(count * 2, 48 + text.length);
  for (let i = 0; i < count; i++)
    file.writeInt16LE(
      Math.round(Math.sin(i / 6) * 9000),
      52 + text.length + i * 2,
    );
  return file;
}
async function sendVoice(body) {
  const ticket = await service.reserve(owner, {
    label: "note",
    mime: "audio/wav",
    bytes: body.length,
  });
  await put(ticket.url, body);
  return ticket.id;
}

test("a voice note is filed as MP3 without anything but its sound", async () => {
  const id = await sendVoice(wav(3, { note: "Ama at 5 Osu Avenue" }));
  await service.finish(owner, id);
  const file = await stored(id);
  assert.equal(file[0], 0xff, "starts with an MP3 frame");
  assert.equal(file[1] & 0xe0, 0xe0);
  assert.equal(file.includes("Osu"), false);
  // 40 kbit/s, so about 5000 bytes a second.
  assert.ok(file.length > 14000 && file.length < 17000);
  const [filed] = await service.list(owner);
  assert.equal(filed.kind, "voice");
  assert.equal(filed.bytes, file.length);
  assert.equal((await service.open(id)).type, "audio/mpeg");

  await assert.rejects(service.read(friend, id), { status: 404 });
  const { version } = await service.read(owner, id);
  await assert.rejects(
    service.edit(owner, id, { version, covers: [all], crop: null }),
    { status: 400 },
  );
  await service.remove(owner, id);
  assert.equal(objects.size, 0);
});

test("voice notes that are too long, short or in another format are refused", async () => {
  const liar = wav(2);
  liar.writeUInt32LE(0xfffffff0, 48);
  for (const body of [
    wav(122),
    wav(0.1),
    wav(2, { rate: 44100 }),
    wav(2, { channels: 2 }),
    liar,
    image,
    Buffer.from("RIFF"),
  ]) {
    const id = await sendVoice(body);
    await assert.rejects(service.finish(owner, id), { status: 400 });
    await service.remove(owner, id);
  }
  assert.equal(objects.size, 0);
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
