import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import {
  aesthetics,
  generateStory,
  paginate,
  readStory,
} from "@allegedly/contracts";
import { ReceiptService } from "../dist/receipts.js";
import { StoryService } from "../dist/stories.js";
import { Database, WorkspaceService } from "../dist/workspace.js";

const db = new Database();
const users = new WorkspaceService(db);
const stories = new StoryService(db);
const owner = "test_" + randomUUID();
const friend = "test_" + randomUUID();
after(async () => {
  await db.user.deleteMany({ where: { subject: { in: [owner, friend] } } });
  await db.$disconnect();
});

const brief = {
  template: "Classified",
  cast: [{ name: "Kai", role: "The suspect" }],
  background: "It started on a Tuesday. ".repeat(30).trim(),
  receipts: [],
  twist: "She was not his cousin.",
  question: "What are we doing?",
  options: ["Walk away.", "Emergency meeting."],
};
const asset = async (subject, readyKey = "receipts/" + randomUUID()) => {
  const user = await users.user(subject);
  return db.asset.create({
    data: {
      ownerId: user.id,
      label: "a",
      mime: "image/png",
      bytes: 1,
      readyKey,
    },
  });
};

test("the generator is deterministic and valid for every template", () => {
  const id = randomUUID();
  for (const template of aesthetics) {
    const input = {
      id,
      title: "He said she was his cousin",
      brief: {
        ...brief,
        template,
        receipts: [{ assetId: randomUUID(), caption: "Dinner" }],
      },
    };
    const story = generateStory(input);
    assert.deepEqual(generateStory(input), story);
    assert.deepEqual(readStory(JSON.parse(JSON.stringify(story))), story);
    assert.deepEqual(
      [...new Set(story.slides.map((s) => s.type))],
      ["cover", "cast", "context", "receipt", "twist", "verdict", "closing"],
    );
  }
});

test("the generator accepts the longest answers and skips empty sections", () => {
  const full = generateStory({
    id: randomUUID(),
    title: "W".repeat(120),
    brief: {
      template: "Dear Diary",
      cast: Array(6).fill({ name: "N".repeat(40), role: "R".repeat(60) }),
      background: "x".repeat(1500),
      receipts: Array.from({ length: 6 }, () => ({
        assetId: randomUUID(),
        caption: "c".repeat(120),
      })),
      twist: "t".repeat(400),
      question: "q".repeat(120),
      options: Array(4).fill("o".repeat(60)),
    },
  });
  assert.ok(full.slides.length <= 60);
  const bare = generateStory({
    id: randomUUID(),
    title: "Hi",
    brief: { ...brief, cast: [], twist: "", options: [], background: "Short." },
  });
  assert.deepEqual(
    bare.slides.map((s) => s.type),
    ["cover", "context", "closing"],
  );
});

test("pagination keeps every word", () => {
  const pages = paginate(brief.background);
  assert.ok(pages.length > 1 && pages.every((p) => p.length <= 260));
  assert.equal(pages.join(" "), brief.background);
});

test("unknown versions, extra fields and duplicate IDs are refused", () => {
  const story = generateStory({ id: randomUUID(), title: "Hi", brief });
  assert.throws(() => readStory({ ...story, schemaVersion: 0 }));
  assert.throws(() => readStory({ ...story, schemaVersion: 2 }));
  assert.throws(() => readStory({ ...story, script: "alert(1)" }));
  assert.throws(() =>
    readStory({ ...story, slides: [story.slides[0], story.slides[0]] }),
  );
});

test("a draft moves from answers to slides for its owner only", async () => {
  const { id } = await users.save(owner, { title: "The brunch" });
  await users.user(friend);
  await assert.rejects(stories.detail(friend, id), { status: 404 });
  await assert.rejects(stories.saveBrief(friend, id, { revision: 1, brief }), {
    status: 404,
  });
  await assert.rejects(stories.generate(friend, id, { revision: 1 }), {
    status: 404,
  });
  await assert.rejects(stories.generate(owner, id, { revision: 1 }), {
    status: 400,
  });
  await assert.rejects(
    stories.saveBrief(owner, id, { revision: 1, brief: { ...brief, x: 1 } }),
    { status: 400 },
  );
  const { revision } = await stories.saveBrief(owner, id, {
    revision: 1,
    brief,
  });
  await assert.rejects(stories.saveBrief(owner, id, { revision: 1, brief }), {
    status: 409,
  });
  await stories.generate(owner, id, { revision });
  const saved = await stories.detail(owner, id);
  assert.equal(saved.document.title, "The brunch");
  const [listed] = await users.list(owner);
  assert.equal(listed.slideCount, saved.document.slides.length);

  await users.save(owner, { title: "The dinner" }, id);
  const renamed = await stories.detail(owner, id);
  assert.equal(renamed.revision, saved.revision + 1);
  assert.equal(renamed.document.title, "The dinner");
  assert.ok(
    renamed.document.slides[0].elements.some((e) => e.text === "The dinner"),
  );
});

test("simultaneous saves of one revision keep a single winner", async () => {
  const { id } = await users.save(owner, { title: "Race" });
  const results = await Promise.allSettled(
    Array.from({ length: 4 }, () =>
      stories.saveBrief(owner, id, { revision: 1, brief }),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.ok(
    results.every((r) => r.status === "fulfilled" || r.reason.status === 409),
  );
});

test("stories use owned, filed receipts and protect them from deletion", async () => {
  const { id } = await users.save(owner, { title: "Receipts" });
  const [mine, theirs, pending] = await Promise.all([
    asset(owner),
    asset(friend),
    asset(owner, null),
  ]);
  const using = (assetId, revision) =>
    stories.saveBrief(owner, id, {
      revision,
      brief: { ...brief, receipts: [{ assetId, caption: "" }] },
    });
  for (const item of [theirs, pending])
    await assert.rejects(using(item.id, 1), { status: 400 });
  let { revision } = await using(mine.id, 1);
  ({ revision } = await stories.generate(owner, id, { revision }));

  const receipts = new ReceiptService(db, users);
  receipts.storage = () => ({
    bucket: "vault",
    client: { send: async () => ({}) },
  });
  await assert.rejects(receipts.remove(owner, mine.id), { status: 409 });
  // The existing slides still show the receipt until they are rebuilt.
  ({ revision } = await stories.saveBrief(owner, id, { revision, brief }));
  await assert.rejects(receipts.remove(owner, mine.id), { status: 409 });
  await stories.generate(owner, id, { revision });
  await receipts.remove(owner, mine.id);
});

test("deleting an account removes its stories and referenced receipts", async () => {
  const subject = "test_" + randomUUID();
  const { id } = await users.save(subject, { title: "Bye" });
  const used = await asset(subject);
  await stories.saveBrief(subject, id, {
    revision: 1,
    brief: { ...brief, receipts: [{ assetId: used.id, caption: "" }] },
  });
  await db.user.delete({ where: { subject } });
  assert.equal(await db.asset.count({ where: { id: used.id } }), 0);
});
