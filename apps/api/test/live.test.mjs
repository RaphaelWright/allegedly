import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { WsAdapter } from "@nestjs/platform-ws";
import { WebSocket } from "ws";
import { GuestService } from "../dist/guests.js";
import { LiveGateway, LiveHub, room } from "../dist/live.js";
import { SharingService } from "../dist/sharing.js";
import { SocialService } from "../dist/social.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

class App {}
Module({ providers: [LiveHub, LiveGateway] })(App);
const db = new Database();
const users = new WorkspaceService(db);
const stories = new StoryService(db);
const owner = "test_" + randomUUID();
let app, live, sharing, guests, url, ownerId;
before(async () => {
  app = await NestFactory.create(App, { logger: false });
  app.useWebSocketAdapter(new WsAdapter(app));
  await app.listen(0, "127.0.0.1");
  url = "ws://127.0.0.1:" + app.getHttpServer().address().port + "/v1/live";
  live = app.get(LiveHub);
  sharing = new SharingService(db, live);
  guests = new GuestService(db, null, new SocialService(db, live), live);
  ownerId = (await users.user(owner)).id;
});
after(async () => {
  await db.user.deleteMany({ where: { subject: owner } });
  await db.$disconnect();
  await app.close();
});

const pause = (ms = 60) => new Promise((done) => setTimeout(done, ms));
/** Connect with a ticket. heard() returns and clears what arrived. */
const connect = async ({ ticket }) => {
  const socket = new WebSocket(url);
  const got = [];
  socket.on("message", (data) => got.push(String(data)));
  const closed = once(socket, "close");
  await once(socket, "open");
  socket.send(ticket);
  await pause();
  return {
    socket,
    closed,
    heard: async () => {
      await pause();
      return got.splice(0).join();
    },
  };
};
const gist = async () => {
  const { id } = await users.save(owner, { title: "The brunch" });
  let saved = await stories.saveBrief(owner, id, {
    revision: 1,
    brief: {
      template: "Classified",
      cast: [],
      background: "It started on a Tuesday.",
      receipts: [],
      twist: "",
      question: "",
      options: [],
    },
  });
  saved = await stories.generate(owner, id, saved);
  await sharing.publish(owner, id, saved);
  return id;
};
const link = (id, approval = false) =>
  sharing.createLink(owner, id, {
    label: "Girls",
    pin: null,
    days: null,
    approval,
  });
const arrive = async (token) => {
  const { session } = await guests.open(token, undefined, {
    pin: null,
    name: "Ama",
  });
  const listen = async () => connect(await guests.listen(token, session));
  const line = await listen();
  assert.equal(await line.heard(), "ready");
  return {
    session,
    line,
    listen,
    say: (text = "Hi") => guests.comment(token, session, { name: "Ama", text }),
    react: () =>
      guests.react(token, session, {
        version: 1,
        slide: "slide-1",
        sticker: "HERH!",
        on: true,
      }),
  };
};

test("a ticket works once, for a short time, and nothing else gets in", async () => {
  const pass = live.issue([room.owner("x")]);
  const first = await connect(pass);
  assert.equal(await first.heard(), "ready");
  for (const ticket of [pass.ticket, "nonsense", "x".repeat(300)]) {
    const { heard, closed } = await connect({ ticket });
    await closed;
    assert.equal(await heard(), "");
  }
  const old = live.issue([room.owner("x")]);
  const now = Date.now;
  Date.now = () => now() + 31_000;
  try {
    assert.equal(live.redeem(old.ticket), null);
  } finally {
    Date.now = now;
  }
  const elsewhere = new WebSocket(url.replace("/v1/live", "/v1/other"));
  await once(elsewhere, "error");
  live.ping(room.owner("x"));
  assert.equal(await first.heard(), "changed");
  first.socket.close();
});

test("comments reach their link, stickers reach everyone, both the creator", async () => {
  const id = await gist();
  const [one, two] = [await link(id), await link(id)];
  const other = await link(await gist());
  const [a, b, c, stranger] = [
    await arrive(one.token),
    await arrive(one.token),
    await arrive(two.token),
    await arrive(other.token),
  ];
  const creator = await connect(live.issue([room.owner(ownerId)]));
  await creator.heard();
  const all = async () =>
    Promise.all([b, c, stranger].map(({ line }) => line.heard())).then(
      async (rest) => [...rest, await creator.heard()],
    );
  await a.say();
  assert.deepEqual(await all(), ["changed", "", "", "changed"]);
  await a.react();
  assert.deepEqual(await all(), ["changed", "changed", "", "changed"]);
  // A refused answer changes nothing, so nobody is told.
  await assert.rejects(a.say(""));
  assert.deepEqual(await all(), ["", "", "", ""]);
  for (const { line } of [a, b, c, stranger]) line.socket.close();
  creator.socket.close();
});

test("a waiting guest hears only about the door", async () => {
  const id = await gist();
  const { id: linkId, token } = await link(id, true);
  const creator = await connect(live.issue([room.owner(ownerId)]));
  await creator.heard();
  const [ama, efua] = [await arrive(token), await arrive(token)];
  assert.equal(await creator.heard(), "changed,changed");
  const find = async (session) =>
    db.guestSession.findFirst({
      where: { invitationId: linkId },
      orderBy: { createdAt: session === ama ? "asc" : "desc" },
    });
  const { id: amaId } = await find(ama);
  await sharing.changeGuest(owner, id, amaId, { status: "in" });
  // Hung up on, so she comes back with the right rooms.
  await ama.line.closed;
  assert.equal(await ama.line.heard(), "changed");
  assert.equal(await efua.line.heard(), "");
  const inside = await ama.listen();
  await inside.heard();
  await ama.say();
  assert.equal(await inside.heard(), "changed");
  assert.equal(await efua.line.heard(), "");
  await sharing.changeLink(owner, id, linkId, { approval: false });
  assert.equal(await efua.line.heard(), "changed");
  for (const { socket } of [creator, inside, efua.line]) socket.close();
});

test("removed guests and closed links are cut off", async () => {
  const id = await gist();
  const { id: linkId, token } = await link(id);
  const [ama, efua] = [await arrive(token), await arrive(token)];
  const { id: amaId } = await db.guestSession.findFirst({
    where: { invitationId: linkId },
    orderBy: { createdAt: "asc" },
  });
  await sharing.changeGuest(owner, id, amaId, { status: "removed" });
  await ama.line.closed;
  await assert.rejects(ama.listen(), { status: 403 });
  assert.equal(await efua.line.heard(), "changed");
  await sharing.revokeLink(owner, id, linkId);
  await efua.line.closed;
  await assert.rejects(efua.listen(), { status: 404 });
  const second = await arrive((await link(id)).token);
  await sharing.unpublish(owner, id);
  await second.line.closed;
});
