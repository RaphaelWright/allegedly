import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { S3Client } from "@aws-sdk/client-s3";
import { boardSlides, caseMoments, readBoard } from "@allegedly/contracts";
import sharp from "sharp";
import { AccountService } from "../dist/account.js";
import { CaseService } from "../dist/cases.js";
import { LiveHub, room } from "../dist/live.js";
import { ReceiptService } from "../dist/receipts.js";
import { hashToken } from "../dist/secrets.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

// Stands in for storage, including server-side copies.
const objects = new Map();
let onCopy = async () => {};
const server = createServer(async (req, res) => {
  const key = new URL(req.url, "http://local").pathname.replace("/vault/", "");
  const from = req.headers["x-amz-copy-source"];
  if (req.method === "PUT" && from) {
    objects.set(key, objects.get(from.replace("vault/", "")));
    await onCopy();
    return res
      .writeHead(200, { "Content-Type": "application/xml" })
      .end("<CopyObjectResult><ETag>x</ETag></CopyObjectResult>");
  }
  if (req.method === "DELETE") {
    objects.delete(key);
    return res.writeHead(204).end();
  }
  const body = objects.get(key);
  if (!body) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Length": body.length }).end(body);
});

const db = new Database();
const users = new WorkspaceService(db);
const receipts = new ReceiptService(db, users);
const live = new LiveHub();
const cases = new CaseService(db, users, receipts, live);
const stories = new StoryService(db);
const accounts = new AccountService(db, receipts, live);
const subjects = [];
let client;
let picture;

before(async () => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  client = new S3Client({
    region: "auto",
    endpoint: "http://127.0.0.1:" + server.address().port,
    forcePathStyle: true,
    credentials: { accessKeyId: "local", secretAccessKey: "local" },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  receipts.storage = () => ({ bucket: "vault", client });
  picture = await sharp({
    create: { width: 900, height: 600, channels: 3, background: "pink" },
  })
    .webp()
    .toBuffer();
});
after(async () => {
  accounts.beforeApplicationShutdown();
  await db.user.deleteMany({ where: { subject: { in: subjects } } });
  await db.closedAccount.deleteMany({
    where: { subjectHash: { in: subjects.map(hashToken) } },
  });
  await db.$disconnect();
  client.destroy();
  server.closeAllConnections();
  server.close();
});

async function person(displayName) {
  const subject = "test_" + randomUUID();
  const username = "sleuth_" + randomUUID().slice(0, 8);
  subjects.push(subject);
  await users.profile(subject, {
    username,
    displayName,
    aesthetic: "Classified",
    agreed: true,
  });
  return { subject, username, id: (await users.user(subject)).id };
}
async function file(who, mime = "image/png") {
  const readyKey =
    "receipts/" + randomUUID() + (mime === "audio/wav" ? ".mp3" : ".webp");
  objects.set(readyKey, picture);
  const { id } = await db.asset.create({
    data: {
      ownerId: who.id,
      label: "a",
      mime,
      bytes: picture.length,
      readyKey,
    },
  });
  return id;
}
async function squad(...names) {
  const people = [];
  for (const name of ["Lead", ...names]) people.push(await person(name));
  const [lead, ...rest] = people;
  const { id } = await cases.open(lead.subject, { title: "The cousin" });
  const { token } = await cases.invite(lead.subject, id);
  for (const friend of rest) await cases.join(friend.subject, { token });
  return { id, token, people };
}
const at = { x: 10, y: 20 };
const note = (text, more = {}) => ({
  clue: { kind: "note", text, ...more },
  ...at,
});
const board = (who, id) => cases.detail(who.subject, id);
const status = (code) => ({ status: code });

test("friends join through the invite and share one board", async () => {
  const { id, token, people } = await squad("Ama");
  const [lead, ama] = people;
  const stranger = await person("Stranger");
  await assert.rejects(board(stranger, id), status(404));
  await assert.rejects(
    cases.peek(stranger.subject, { token: "x" }),
    status(404),
  );
  assert.deepEqual(await cases.peek(ama.subject, { token }), {
    id,
    title: "The cousin",
    lead: "Lead",
    joined: true,
  });
  // Joining twice is one place on the squad.
  await cases.join(ama.subject, { token });
  await cases.pin(ama.subject, id, note("Same jacket in both photos"));
  const seen = await board(lead, id);
  assert.deepEqual(
    seen.members.map((m) => [m.name, m.lead, m.me]),
    [
      ["Lead", true, true],
      ["Ama", false, false],
    ],
  );
  assert.equal(seen.clues[0].by, "Ama");
  assert.equal(seen.clues[0].mine, false);
  assert.equal((await board(ama, id)).inviteUntil, null);
  const row = await db.caseFile.findUnique({ where: { id } });
  assert.notEqual(row.inviteHash, token);
  // No account identifiers reach the squad.
  const shown = JSON.stringify(await board(ama, id));
  for (const secret of [lead.id, lead.subject, lead.username])
    assert.ok(!shown.includes(secret));
});

test("a stranger can do nothing, and friends cannot run the squad", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  const stranger = await person("Stranger");
  const { id: clue } = await cases.pin(lead.subject, id, note("One"));
  const { id: other } = await cases.pin(lead.subject, id, note("Two"));
  const { id: tied } = await cases.tie(lead.subject, id, {
    from: clue,
    to: other,
  });
  await cases.say(lead.subject, id, { text: "Hello" });
  const before = await board(lead, id);
  const message = before.messages[0].id;
  const leadPlace = before.members[0].id;
  const run = {
    rename: (s) => cases.rename(s, id, { title: "Mine" }),
    remove: (s) => cases.remove(s, id),
    invite: (s) => cases.invite(s, id),
    stopInvite: (s) => cases.stopInvite(s, id),
    dismiss: (s) => cases.dismiss(s, id, leadPlace),
    unpin: (s) => cases.unpin(s, id, clue),
    edit: (s) => cases.edit(s, id, clue, { text: "No" }),
    unsay: (s) => cases.unsay(s, id, message),
    story: (s) => cases.story(s, id, { template: "Classified", clues: [clue] }),
  };
  for (const [name, attempt] of Object.entries(run))
    for (const who of [ama, stranger])
      await assert.rejects(attempt(who.subject), status(404), name);
  for (const attempt of [
    () => cases.pin(stranger.subject, id, note("Hi")),
    () => cases.place(stranger.subject, id, clue, at),
    () => cases.tie(stranger.subject, id, { from: clue, to: other }),
    () => cases.cut(stranger.subject, id, tied),
    () => cases.say(stranger.subject, id, { text: "Hi" }),
    () => cases.listen(stranger.subject, id),
  ])
    await assert.rejects(attempt(), status(404));
  assert.deepEqual(await board(lead, id), before);
});

test("clues are checked, edited by their author and moved by anyone", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  for (const bad of [
    note(""),
    note("x", { happened: "2026-02-30" }),
    note("x", { sure: "certain" }),
    { ...note("x"), x: 5000 },
    { ...note("x"), y: -1 },
    { clue: { kind: "person", name: " " }, ...at },
  ])
    await assert.rejects(cases.pin(ama.subject, id, bad), status(400));
  const { id: clue } = await cases.pin(
    ama.subject,
    id,
    note("He said Tuesday", { sure: "heard", happened: "2026-03-12T21:40" }),
  );
  await cases.edit(ama.subject, id, clue, { text: "He said Monday" });
  await assert.rejects(
    cases.edit(lead.subject, id, clue, { text: "Words in their mouth" }),
    status(404),
  );
  await assert.rejects(
    cases.edit(ama.subject, id, clue, { text: "" }),
    status(400),
  );
  await cases.place(lead.subject, id, clue, { x: 300, y: 400 });
  const [now] = (await board(ama, id)).clues;
  assert.deepEqual(
    [now.text, now.sure, now.happened, now.x, now.y, now.mine],
    ["He said Monday", "heard", "2026-03-12T21:40", 300, 400, true],
  );
  await cases.unpin(lead.subject, id, clue);
  assert.equal((await board(ama, id)).clues.length, 0);
});

test("a pair of clues has one string, within one case", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  const { id: a } = await cases.pin(lead.subject, id, note("A"));
  const { id: b } = await cases.pin(ama.subject, id, note("B"));
  await Promise.all([
    cases.tie(lead.subject, id, { from: a, to: b, label: "Same day" }),
    cases.tie(ama.subject, id, { from: b, to: a, label: "Same day" }),
  ]);
  assert.equal((await board(lead, id)).strings.length, 1);
  await assert.rejects(
    cases.tie(lead.subject, id, { from: a, to: a }),
    status(400),
  );
  const { id: elsewhere } = await cases.open(lead.subject, { title: "Other" });
  const { id: c } = await cases.pin(lead.subject, elsewhere, note("C"));
  await assert.rejects(
    cases.tie(lead.subject, id, { from: a, to: c }),
    status(404),
  );
  await cases.unpin(lead.subject, id, a);
  assert.equal((await board(lead, id)).strings.length, 0);
});

test("only pinned files open, only for the squad, and deleting one unpins it", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  const stranger = await person("Stranger");
  const pinned = await file(ama);
  const loose = await file(ama);
  const voice = await file(ama, "audio/wav");
  const pin = (who, kind, assetId) =>
    cases.pin(who.subject, id, { clue: { kind, assetId }, ...at });
  await assert.rejects(pin(lead, "image", pinned), status(400));
  await assert.rejects(pin(ama, "image", voice), status(400));
  await assert.rejects(pin(ama, "voice", pinned), status(400));
  await pin(ama, "image", pinned);
  await pin(ama, "voice", voice);
  const full = await cases.media(lead.subject, id, pinned, false);
  assert.equal(full.bytes, picture.length);
  full.body.destroy();
  const small = await cases.media(lead.subject, id, pinned, true);
  const chunks = [];
  for await (const chunk of small.body) chunks.push(chunk);
  const { width } = await sharp(Buffer.concat(chunks)).metadata();
  assert.equal(width, 480);
  await assert.rejects(cases.media(lead.subject, id, voice, true), status(404));
  await assert.rejects(
    cases.media(lead.subject, id, loose, false),
    status(404),
  );
  await assert.rejects(
    cases.media(stranger.subject, id, pinned, false),
    status(404),
  );
  await receipts.remove(ama.subject, pinned);
  assert.deepEqual(
    (await board(lead, id)).clues.map((c) => c.kind),
    ["voice"],
  );
});

test("a removed friend is out for good, and what they pinned stays", async () => {
  const { id, token, people } = await squad("Ama", "Efua");
  const [lead, ama, efua] = people;
  await cases.pin(ama.subject, id, note("From Ama"));
  const members = (await board(lead, id)).members;
  const place = (name) => members.find((m) => m.name === name).id;
  await assert.rejects(
    cases.dismiss(efua.subject, id, place("Ama")),
    status(404),
  );
  const closed = [];
  for (const [name, who] of [
    ["ama", ama],
    ["efua", efua],
  ]) {
    const { ticket } = await cases.listen(who.subject, id);
    const socket = { send: () => {}, close: () => closed.push(name) };
    live.join(socket, live.redeem(ticket));
  }
  await cases.dismiss(lead.subject, id, place("Ama"));
  assert.deepEqual(closed, ["ama"]);
  await assert.rejects(board(ama, id), status(404));
  await assert.rejects(cases.join(ama.subject, { token }), status(404));
  assert.equal((await board(lead, id)).clues[0].by, "Ama");
  await cases.dismiss(efua.subject, id, place("Efua"));
  assert.equal((await board(lead, id)).members.length, 1);
  await assert.rejects(
    cases.dismiss(lead.subject, id, place("Lead")),
    status(400),
  );
});

test("invites expire, are replaced and stop at a full squad", async () => {
  const { id, token, people } = await squad();
  const [lead] = people;
  const friend = await person("Ama");
  const join = (value) => cases.join(friend.subject, { token: value });
  const { token: second } = await cases.invite(lead.subject, id);
  await assert.rejects(join(token), status(404));
  await db.caseFile.update({
    where: { id },
    data: { inviteUntil: new Date(Date.now() - 1000) },
  });
  await assert.rejects(join(second), status(404));
  const { token: third } = await cases.invite(lead.subject, id);
  const crowd = [];
  for (let i = 0; i < 13; i++) crowd.push(await person("Friend " + i));
  const results = await Promise.allSettled(
    crowd.map((who) => cases.join(who.subject, { token: third })),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 11);
  assert.equal(await db.caseMember.count({ where: { caseId: id } }), 12);
  await cases.stopInvite(lead.subject, id);
  await assert.rejects(join(third), status(404));
});

test("the chat counts as news, slows floods and forgets old messages", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  await board(ama, id);
  const news = async (who) =>
    (await cases.list(who.subject)).find((c) => c.id === id).news;
  await cases.say(lead.subject, id, { text: "Wait, start again." });
  await cases.pin(lead.subject, id, note("Clue"));
  assert.equal(await news(ama), 2);
  assert.equal(await news(lead), 0);
  await board(ama, id);
  assert.equal(await news(ama), 0);
  const flood = await Promise.allSettled(
    Array.from({ length: 24 }, () =>
      cases.say(ama.subject, id, { text: "HERH!" }),
    ),
  );
  assert.equal(flood.filter((r) => r.status === "fulfilled").length, 20);
  await db.caseMessage.createMany({
    data: Array.from({ length: 300 }, () => ({
      caseId: id,
      authorId: lead.id,
      text: "old",
      createdAt: new Date(0),
    })),
  });
  await cases.say(lead.subject, id, { text: "Latest" });
  assert.equal(await db.caseMessage.count({ where: { caseId: id } }), 300);
  const { messages } = await board(ama, id);
  assert.equal(messages.at(-1).text, "Latest");
});

test("a finished case becomes a gist, with copies of friends' files", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  const [hers, mine] = [await file(ama), await file(lead)];
  const pin = async (who, clue) =>
    (await cases.pin(who.subject, id, { clue, ...at })).id;
  const late = await pin(ama, {
    kind: "image",
    assetId: hers,
    text: "The jacket",
    happened: "2026-03-14",
  });
  const early = await pin(lead, {
    kind: "note",
    text: "He said he was home",
    sure: "heard",
    happened: "2026-03-12T21:40",
  });
  const who = await pin(ama, { kind: "person", name: "M.", text: "Cousin?" });
  const own = await pin(lead, { kind: "image", assetId: mine });
  const skipped = await pin(lead, { kind: "note", text: "Never mind" });
  await cases.tie(ama.subject, id, {
    from: late,
    to: early,
    label: "Not home, then",
  });
  await cases.tie(ama.subject, id, { from: late, to: skipped, label: "Hm" });
  const chosen = [late, early, who, own];
  const { id: gist } = await cases.story(lead.subject, id, {
    template: "Classified",
    clues: chosen,
  });
  const saved = await stories.detail(lead.subject, gist);
  assert.equal(saved.title, "The cousin");
  const { moments } = saved.brief;
  assert.deepEqual(
    moments.map((m) => m.type),
    ["cast", "text", "image", "text", "image", "poll"],
  );
  assert.equal(moments[1].when, "12 Mar 2026, 21:40 · Heard it");
  assert.equal(
    moments[3].text,
    "“He said he was home” and “The jacket”: Not home, then",
  );
  // Ama's picture is a copy the lead owns. The lead's own is reused.
  assert.notEqual(moments[2].assetId, hers);
  assert.equal(moments[4].assetId, mine);
  await stories.generate(lead.subject, gist, { revision: saved.revision });
  await receipts.remove(ama.subject, hers);
  await receipts.read(lead.subject, moments[2].assetId);
  // That took her clue off the board, so the old choice no longer fits.
  await assert.rejects(
    cases.story(lead.subject, id, { template: "Classified", clues: chosen }),
    status(409),
  );
});

test("covering a picture while it is copied stops the copy", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  const hers = await file(ama);
  const { id: clue } = await cases.pin(ama.subject, id, {
    clue: { kind: "image", assetId: hers },
    ...at,
  });
  const count = objects.size;
  onCopy = async () => {
    await db.asset.update({
      where: { id: hers },
      data: { readyKey: "receipts/" + randomUUID() + ".webp" },
    });
  };
  await assert.rejects(
    cases.story(lead.subject, id, { template: "Classified", clues: [clue] }),
    status(409),
  );
  onCopy = async () => {};
  assert.equal(objects.size, count);
  assert.equal(await db.asset.count({ where: { ownerId: lead.id } }), 0);
  assert.equal(await db.gist.count({ where: { ownerId: lead.id } }), 0);
});

test("the longest allowed clues still make valid slides", () => {
  const clue = (more) => ({
    id: randomUUID(),
    kind: "note",
    name: "",
    text: "W".repeat(500),
    assetId: null,
    file: null,
    sure: "hunch",
    happened: "2026-12-30T21:40",
    ...at,
    by: "Ama",
    mine: true,
    ...more,
  });
  const [a, b] = [clue(), clue()];
  const people = Array.from({ length: 7 }, () =>
    clue({ kind: "person", name: "N".repeat(40), text: "R".repeat(60) }),
  );
  const strings = [
    { id: randomUUID(), from: a.id, to: b.id, label: "L".repeat(80) },
  ];
  const board = readBoard({
    template: "Classified",
    moments: caseMoments([a, b, ...people], strings),
  });
  assert.equal(board.moments.filter((m) => m.type === "cast").length, 2);
  assert.ok(boardSlides("Case", board).length > 5);
});

test("closing an account ends its cases and takes its clues off others", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  await cases.pin(ama.subject, id, note("From Ama"));
  await cases.pin(lead.subject, id, note("From the lead"));
  await cases.say(ama.subject, id, { text: "Hi" });
  // Both at once, to check that neither blocks the other for good.
  const [closed] = await Promise.allSettled([
    accounts.close(ama.subject, { username: ama.username }),
    cases.pin(ama.subject, id, note("Last word")),
    cases.pin(lead.subject, id, note("Meanwhile")),
  ]);
  assert.equal(closed.status, "fulfilled");
  const left = await board(lead, id);
  assert.deepEqual(
    left.clues.map((c) => c.by),
    ["Lead", "Lead"],
  );
  assert.equal(left.messages.length, 0);
  let hungUp = false;
  live.join({ send: () => {}, close: () => (hungUp = true) }, [room.case(id)]);
  await accounts.close(lead.subject, { username: lead.username });
  assert.ok(hungUp);
  assert.equal(await db.caseFile.count({ where: { id } }), 0);
});

test("anyone with the viewing link sees the board, without names or chat", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  const pinned = await file(ama);
  const loose = await file(ama);
  const { id: a } = await cases.pin(lead.subject, id, note("Same jacket"));
  const { id: b } = await cases.pin(ama.subject, id, {
    clue: { kind: "image", assetId: pinned },
    ...at,
  });
  await cases.tie(ama.subject, id, { from: a, to: b, label: "Same night" });
  await cases.say(ama.subject, id, { text: "Between us" });
  assert.equal((await board(ama, id)).viewing, false);

  // Only the lead opens or closes it, and the whole squad is told.
  await assert.rejects(cases.share(ama.subject, id), status(404));
  const { token } = await cases.share(lead.subject, id);
  await assert.rejects(cases.unshare(ama.subject, id), status(404));
  assert.equal((await board(ama, id)).viewing, true);
  const row = await db.caseFile.findUnique({ where: { id } });
  assert.equal(row.viewHash, hashToken(token));

  const seen = await cases.view(token);
  assert.deepEqual(Object.keys(seen).sort(), ["clues", "strings", "title"]);
  assert.deepEqual(
    seen.clues.map((c) => c.id),
    [a, b],
  );
  assert.equal(seen.strings[0].label, "Same night");
  const shown = JSON.stringify(seen);
  for (const secret of ["Ama", "Lead", "Between us", id, lead.id, ama.id])
    assert.ok(!shown.includes(secret), secret);

  const { body, bytes } = await cases.viewMedia(token, pinned, false);
  assert.equal(bytes, picture.length);
  body.destroy();
  await assert.rejects(cases.viewMedia(token, loose, false), status(404));

  // Looking is all it does, and a squad invite is not a viewing link.
  const { token: invite } = await cases.invite(lead.subject, id);
  await assert.rejects(cases.view(invite), status(404));
  await assert.rejects(cases.join(ama.subject, { token }), status(404));
  for (const bad of [undefined, "", "x", null, "a".repeat(43)])
    await assert.rejects(cases.view(bad), status(404));
});

test("a viewing link stops when replaced, turned off, suspended or deleted", async () => {
  const { id, people } = await squad();
  const [lead] = people;
  const heard = [];
  const watch = async (token) => {
    const { ticket } = await cases.watch(token);
    const socket = {
      send: (word) => heard.push(word),
      close: () => heard.push("closed"),
    };
    live.join(socket, live.redeem(ticket));
  };
  const said = () => heard.splice(0);
  const dead = async (token) => {
    await assert.rejects(cases.view(token), status(404));
    await assert.rejects(cases.watch(token), status(404));
  };

  const { token: first } = await cases.share(lead.subject, id);
  await watch(first);
  await cases.pin(lead.subject, id, note("New"));
  assert.deepEqual(said(), ["changed"]);
  await cases.say(lead.subject, id, { text: "Hi" });
  const [message] = (await board(lead, id)).messages;
  await cases.unsay(lead.subject, id, message.id);
  assert.deepEqual(said(), []);

  const { token: second } = await cases.share(lead.subject, id);
  assert.equal(said().at(-1), "closed");
  await dead(first);
  await cases.view(second);

  await db.user.update({
    where: { id: lead.id },
    data: { suspendedAt: new Date() },
  });
  await dead(second);
  await db.user.update({ where: { id: lead.id }, data: { suspendedAt: null } });

  await watch(second);
  await cases.unshare(lead.subject, id);
  assert.equal(said().at(-1), "closed");
  await dead(second);
  assert.equal((await board(lead, id)).viewing, false);

  const { token: third } = await cases.share(lead.subject, id);
  await watch(third);
  await cases.remove(lead.subject, id);
  assert.equal(said().at(-1), "closed");
  await dead(third);

  const { id: other } = await cases.open(lead.subject, { title: "Other" });
  const { token: last } = await cases.share(lead.subject, other);
  await watch(last);
  await accounts.close(lead.subject, { username: lead.username });
  assert.equal(said().at(-1), "closed");
  await dead(last);
});

test("openings are counted for the lead only, and start over with a new link", async () => {
  const { id, people } = await squad("Ama");
  const [lead, ama] = people;
  assert.equal((await board(lead, id)).views, null);
  const { token } = await cases.share(lead.subject, id);
  assert.equal((await board(lead, id)).views, 0);
  const row = () => db.caseFile.findUnique({ where: { id } });
  const { updatedAt } = await row();
  const heard = [];
  for (const who of [lead, ama]) {
    const { ticket } = await cases.listen(who.subject, id);
    const socket = { send: () => heard.push(who), close: () => {} };
    live.join(socket, live.redeem(ticket));
  }
  await Promise.all(Array.from({ length: 5 }, () => cases.opened(token)));
  assert.equal((await board(lead, id)).views, 5);
  assert.equal((await board(ama, id)).views, null);
  assert.ok(heard.length === 5 && heard.every((who) => who === lead));
  assert.ok(!("views" in (await cases.view(token))));
  // Loading the board is not an opening, and an opening is not a change.
  assert.equal((await board(lead, id)).views, 5);
  assert.deepEqual((await row()).updatedAt, updatedAt);

  const { token: next } = await cases.share(lead.subject, id);
  await assert.rejects(cases.opened(token), status(404));
  assert.equal((await board(lead, id)).views, 0);
  await cases.opened(next);
  assert.equal((await board(lead, id)).views, 1);
  await cases.unshare(lead.subject, id);
  await assert.rejects(cases.opened(next), status(404));
  assert.equal((await board(lead, id)).views, null);
});
