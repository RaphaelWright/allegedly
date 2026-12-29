import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { Controller, Get, Module } from "@nestjs/common";
import { APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { AccountService } from "../dist/account.js";
import { GuestService } from "../dist/guests.js";
import {
  Limiter,
  Line,
  RequestLimit,
  Shelf,
  visitorOf,
} from "../dist/limits.js";
import { ReceiptService } from "../dist/receipts.js";
import { SharingService } from "../dist/sharing.js";
import { SocialService } from "../dist/social.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const users = new WorkspaceService(db);
const sharing = new SharingService(db);
const receipts = new ReceiptService(db, users);
const accounts = new AccountService(db, receipts);
const owner = "test_" + randomUUID();
let guests, ownerId, erased, refuse;
receipts.erase = async (key) => {
  if (refuse) throw new Error("storage says no");
  erased.push(key);
};
before(async () => {
  ownerId = (await users.user(owner)).id;
});
beforeEach(() => {
  guests = new GuestService(db, receipts, new SocialService(db));
  erased = [];
  refuse = false;
});
after(async () => {
  accounts.beforeApplicationShutdown();
  await db.report.deleteMany({ where: { gist: { ownerId } } });
  await db.user.deleteMany({ where: { subject: owner } });
  await db.$disconnect();
});
const slow = (error) =>
  error.getStatus() === 429 && error.getResponse().reason === "slow";
const link = async (extra = {}) => {
  const { id } = await users.save(owner, {
    title: "The brunch",
    template: "Classified",
  });
  await sharing.publish(owner, id, { revision: 1 });
  const { token } = await sharing.createLink(owner, id, {
    label: "Girls",
    pin: null,
    days: null,
    ...extra,
  });
  return { id, token };
};
const later = async (ms, work) => {
  const now = Date.now;
  Date.now = () => now() + ms;
  try {
    return await work();
  } finally {
    Date.now = now;
  }
};

test("a limit counts per key and starts over after its window", async () => {
  const limiter = new Limiter();
  const take = (key) => limiter.take(key, 2, 1000);
  assert.deepEqual([take("a"), take("a"), take("a")], [true, true, false]);
  assert.equal(take("b"), true);
  await later(1001, () => assert.equal(take("a"), true));
});

test("only the web app may say who the visitor is", () => {
  const from = (headers) => visitorOf({ headers });
  const web = { "x-visitor": "1.2.3.4", "x-real-ip": "9.9.9.9" };
  assert.equal(from({ ...web, "x-web-key": "" }), null, "off without a key");
  process.env.WEB_KEY = "secret";
  try {
    assert.equal(from({ ...web, "x-web-key": "secret" }), "1.2.3.4");
    assert.equal(from({ ...web, "x-web-key": "guess" }), "9.9.9.9");
    assert.equal(from(web), "9.9.9.9");
    assert.equal(from({ "x-real-ip": "nonsense" }), null);
    const six = (ip) => from({ "x-real-ip": ip });
    assert.equal(six("2001:db8:1:2:3:4:5:6"), six("2001:0db8:1:2::9"));
    assert.notEqual(six("2001:db8:1:2::9"), six("2001:db8:1:3::9"));
    assert.equal(six("2001:db8::1"), "2001:db8:0:0");
    assert.equal(six("::ffff:9.9.9.9"), "9.9.9.9");
  } finally {
    delete process.env.WEB_KEY;
  }
});

test("requests over the limit get a 429, one visitor at a time", async () => {
  class Hello {
    hi() {
      return "hi";
    }
  }
  Controller("hi")(Hello);
  Get()(
    Hello.prototype,
    "hi",
    Object.getOwnPropertyDescriptor(Hello.prototype, "hi"),
  );
  class App {}
  Module({
    controllers: [Hello],
    providers: [Limiter, { provide: APP_INTERCEPTOR, useClass: RequestLimit }],
  })(App);
  const app = await NestFactory.create(App, { logger: false });
  process.env.WEB_KEY = "secret";
  try {
    await app.listen(0, "127.0.0.1");
    const url = "http://127.0.0.1:" + app.getHttpServer().address().port + "/hi";
    const ask = async (ip) => {
      const response = await fetch(url, { headers: { "X-Real-IP": ip } });
      return [response.status, await response.text()];
    };
    for (let i = 0; i < 1200; i += 100)
      for (const [status] of await Promise.all(
        Array.from({ length: 100 }, () => ask("1.1.1.1")),
      ))
        assert.equal(status, 200);
    const [status, body] = await ask("1.1.1.1");
    assert.equal(status, 429);
    assert.equal(JSON.parse(body).reason, "slow");
    assert.equal((await ask("2.2.2.2"))[0], 200);
  } finally {
    delete process.env.WEB_KEY;
    await app.close();
  }
});

test("a line runs a few at once, keeps order and turns the rest away", async () => {
  const line = new Line(2, 2);
  const done = [];
  let most = 0;
  let now = 0;
  const job = (name) => () =>
    new Promise((finish, fail) => {
      most = Math.max(most, ++now);
      setTimeout(() => {
        now--;
        done.push(name);
        if (name === "b") fail(new Error("b"));
        else finish();
      }, 10);
    });
  const results = await Promise.allSettled(
    ["a", "b", "c", "d", "e"].map((name) => line.run(job(name))),
  );
  assert.equal(most, 2);
  assert.deepEqual(done, ["a", "b", "c", "d"]);
  assert.equal(results[4].reason.getStatus(), 503);
  await line.run(job("f"));
  assert.equal(done.at(-1), "f", "a failed job gives its place back");
});

test("the shelf drops what was used longest ago", () => {
  const shelf = new Shelf(10);
  const file = () => Buffer.alloc(4);
  shelf.put("a", file());
  shelf.put("b", file());
  shelf.get("a");
  shelf.put("c", file());
  assert.deepEqual(
    ["a", "b", "c"].map((key) => Boolean(shelf.get(key))),
    [true, false, true],
  );
  shelf.put("big", Buffer.alloc(11));
  assert.equal(shelf.get("big"), undefined);
});

test("one address cannot fill a link with made-up guests", async () => {
  const [{ token }, other] = [await link(), await link()];
  const come = (to, ip) => guests.open(to, undefined, { pin: null }, ip);
  for (let i = 0; i < 20; i++) await come(token, "1.1.1.1");
  await assert.rejects(come(token, "1.1.1.1"), slow);
  await come(token, "2.2.2.2");
  await come(other.token, "1.1.1.1");
  // Again after ten minutes, but only so many a day.
  for (const round of [1, 2])
    await later(round * 601_000, async () => {
      for (let i = 0; i < 20; i++) await come(token, "1.1.1.1");
    });
  await later(3 * 601_000, () =>
    assert.rejects(come(token, "1.1.1.1"), slow),
  );
});

test("many addresses still cannot fill a link at once", async () => {
  const { token } = await link();
  for (let i = 0; i < 100; i++)
    await guests.open(token, undefined, { pin: null }, "10.0.0." + i);
  await assert.rejects(
    guests.open(token, undefined, { pin: null }, "10.0.1.1"),
    slow,
  );
});

test("wrong PINs do not use up the room for new guests", async () => {
  const { token } = await link({ pin: "2468" });
  for (let i = 0; i < 25; i++)
    await guests
      .open(token, undefined, { pin: "1111" }, "1.1.1.1")
      .catch(() => {});
  await db.invitation.updateMany({
    where: { gist: { ownerId } },
    data: { lockedUntil: null },
  });
  await guests.open(token, undefined, { pin: "2468" }, "1.1.1.1");
});

test("a pile of reports never blocks an urgent one", async () => {
  const { id, token } = await link();
  const report = (reason, ip) => guests.report(token, { reason }, ip);
  for (let i = 0; i < 20; i++)
    assert.equal((await report("other", "10.0.0." + i)).email, true);
  await assert.rejects(report("other", "10.0.1.1"), { status: 429 });
  for (let i = 0; i < 20; i++)
    assert.equal((await report("minor", "10.0.0." + i)).email, true);
  // Still filed, without yet another email.
  assert.equal((await report("intimate", "10.0.1.1")).email, false);
  assert.equal(await db.report.count({ where: { gistId: id } }), 41);
});

test("one address can only report a story a few times a day", async () => {
  const [{ token }, other] = [await link(), await link()];
  const report = (to, ip) => guests.report(to, { reason: "minor" }, ip);
  for (let i = 0; i < 5; i++) await report(token, "1.1.1.1");
  await assert.rejects(report(token, "1.1.1.1"), slow);
  await report(token, "2.2.2.2");
  await report(other.token, "1.1.1.1");
});

const upload = (hours, readyKey = null) =>
  db.asset.create({
    data: {
      ownerId,
      label: "a",
      mime: "image/png",
      bytes: 1,
      readyKey,
      createdAt: new Date(Date.now() - hours * 3600_000),
    },
  });
test("originals of unfinished uploads are deleted, even after a refusal", async () => {
  const old = await upload(2);
  const fresh = await upload(0);
  const filed = await upload(2, "receipts/" + randomUUID());
  const key = "incoming/" + old.id;
  refuse = true;
  await receipts.abandon(ownerId);
  assert.equal(await db.asset.count({ where: { id: old.id } }), 0);
  assert.equal(await db.leftover.count({ where: { key } }), 1);
  assert.equal(
    await db.asset.count({ where: { id: { in: [fresh.id, filed.id] } } }),
    2,
  );
  refuse = false;
  await accounts.sweep();
  assert.ok(erased.includes(key));
  assert.equal(await db.leftover.count({ where: { key } }), 0);
  // The daily round finds them without the person coming back.
  const next = await upload(2);
  await accounts.sweep();
  assert.ok(erased.includes("incoming/" + next.id));
  assert.ok(!erased.includes("incoming/" + fresh.id));
});

test("an account holds a limited number of gists, even in parallel", async () => {
  const have = await db.gist.count({ where: { ownerId } });
  await db.gist.createMany({
    data: Array.from({ length: 498 - have }, () => ({ ownerId, title: "x" })),
  });
  const made = await Promise.allSettled(
    Array.from({ length: 4 }, () => users.save(owner, { title: "More" })),
  );
  assert.equal(made.filter((m) => m.status === "fulfilled").length, 2);
  assert.ok(made.every((m) => m.value || m.reason.getStatus() === 409));
});
