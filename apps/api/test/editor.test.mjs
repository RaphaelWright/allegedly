import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import {
  addElement,
  addSlide,
  arrow,
  canvas,
  circle,
  drawStroke,
  duplicateSlide,
  editElement,
  freehand,
  generateStory,
  maxInk,
  moveSlide,
  onInk,
  readStory,
  removeElement,
  removeSlide,
  resize,
  sameStory,
  shiftLayer,
  snap,
  transform,
} from "@allegedly/contracts";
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
  cast: [{ name: "Kai", role: "" }],
  background: "It started on a Tuesday.",
  receipts: [],
  twist: "She was not his cousin.",
  question: "What are we doing?",
  options: ["Walk away.", "Emergency meeting."],
};
const story = generateStory({ id: randomUUID(), title: "Brunch", brief });
const box = {
  id: "box",
  type: "shape",
  fill: "pink",
  lined: false,
  x: 200,
  y: 300,
  width: 400,
  height: 200,
  rotation: 0,
  opacity: 1,
  layer: 0,
  animation: "none",
};
const text = { ...box, type: "text", text: "Hi", size: 100 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.2, a + " is not " + b);

test("transforms scale around the centre and stay within the schema", () => {
  const big = transform(text, { scale: 2 });
  assert.deepEqual(
    [big.x, big.y, big.width, big.height, big.size],
    [0, 200, 800, 400, 200],
  );
  assert.equal(transform(text, { scale: 100 }).size, 400);
  assert.equal(transform(text, { scale: 0 }).size, 20);
  const lost = transform(box, { dx: 9999, dy: -9999 });
  assert.equal(lost.x + lost.width / 2, canvas.width);
  assert.equal(lost.y + lost.height / 2, 0);
  assert.equal(transform(box, { turn: 270 }).rotation, -90);
});

test("resizing keeps the opposite corner still at any angle", () => {
  const corner = (e) => {
    const a = (e.rotation * Math.PI) / 180;
    const [w, h] = [-e.width / 2, -e.height / 2];
    return [
      e.x + e.width / 2 + w * Math.cos(a) - h * Math.sin(a),
      e.y + e.height / 2 + w * Math.sin(a) + h * Math.cos(a),
    ];
  };
  for (const rotation of [0, 30, 90, -135]) {
    const before = { ...box, rotation, x: 340, y: 860 };
    const next = resize(before, { width: 300, height: 260 });
    assert.deepEqual([next.width, next.height], [300, 260]);
    corner(before).forEach((value, i) => close(value, corner(next)[i]));
  }
});

test("snapping finds the centre, margins and neighbours", () => {
  const at = (x, y) => ({ ...box, x, y });
  const centred = snap(at(332, 1000), []);
  assert.equal(centred.element.x, 340);
  assert.deepEqual(centred.guides, { x: 540, y: null });
  assert.equal(snap(at(95, 1000), []).element.x, 90);
  const beside = snap(at(200, 612), [{ ...box, y: 620, x: 700, id: "b" }]);
  assert.equal(beside.element.y, 620);
  assert.equal(beside.guides.y, 720);
  assert.deepEqual(snap(at(200, 1000), []).guides, { x: null, y: null });
});

test("element and slide edits always leave a valid story", () => {
  const before = JSON.stringify(story);
  const [cover, second] = story.slides;
  let n = 0;
  const newId = () => "new-" + n++;
  let next = addElement(story, cover.id, { ...box, id: newId() });
  const layers = (s) =>
    [...s.slides[0].elements]
      .sort((a, b) => a.layer - b.layer)
      .map((e) => e.id);
  const top = layers(next).at(-1);
  assert.equal(top, "new-0");
  next = shiftLayer(next, cover.id, top, -1);
  assert.equal(layers(next).at(-2), top);
  assert.equal(
    shiftLayer(next, cover.id, layers(next)[0], -1).slides[0],
    next.slides[0],
  );
  next = editElement(next, cover.id, top, (e) => ({ ...e, fill: "acid" }));
  next = duplicateSlide(next, cover.id, newId);
  assert.equal(next.slides.length, story.slides.length + 1);
  next = moveSlide(next, second.id, -1);
  assert.equal(next.slides[1].id, second.id);
  next = addSlide(next, second.id, newId());
  assert.equal(next.slides[2].elements.length, 0);
  next = removeElement(next, cover.id, top);
  next = removeSlide(next, cover.id);
  assert.equal(next.cover.slideId, next.slides[0].id);
  assert.ok(sameStory(readStory(next), next));
  assert.equal(JSON.stringify(story), before, "the input is unchanged");

  for (const slide of next.slides) next = removeSlide(next, slide.id);
  assert.equal(next.slides.length, 1);
  for (let i = 0; i < 80; i++)
    next = addSlide(next, next.slides[0].id, newId());
  for (let i = 0; i < 60; i++)
    next = addElement(next, next.slides[0].id, { ...box, id: newId() });
  readStory(next);
});

test("stories compare by value, whatever the key order", () => {
  const reversed = JSON.parse(JSON.stringify(story), (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).reverse())
      : v,
  );
  assert.ok(sameStory(story, reversed));
  assert.ok(!sameStory(story, { ...story, title: "x" }));
  assert.ok(!sameStory([1], [1, 2]));
});

test("edited slides are saved for their owner, against a revision", async () => {
  const { id } = await users.save(owner, { title: "The brunch" });
  await users.user(friend);
  const mine = { ...story, id };
  await assert.rejects(
    stories.saveDocument(owner, id, { revision: 1, document: mine }),
    { status: 400 },
  );
  let { revision } = await stories.saveBrief(owner, id, { revision: 1, brief });
  ({ revision } = await stories.generate(owner, id, { revision }));
  const { document, edited } = await stories.detail(owner, id);
  assert.equal(edited, false);
  const changed = addSlide(document, document.slides[0].id, "extra");
  const save = (who, body) =>
    stories.saveDocument(who, id, { revision, document: changed, ...body });
  await assert.rejects(save(friend), { status: 404 });
  await assert.rejects(save(owner, { revision: 1 }), { status: 409 });
  for (const bad of [
    null,
    { ...changed, id: randomUUID() },
    { ...changed, script: "alert(1)" },
    { ...changed, slides: [] },
  ])
    await assert.rejects(save(owner, { document: bad }), { status: 400 });

  const stolen = await db.asset.create({
    data: {
      ownerId: (await users.user(friend)).id,
      label: "a",
      mime: "image/png",
      bytes: 1,
      readyKey: "receipts/" + randomUUID(),
    },
  });
  const { fill, lined, ...rest } = box;
  const image = { ...rest, type: "image", assetId: stolen.id, alt: "x" };
  await assert.rejects(
    save(owner, { document: addElement(changed, "extra", image) }),
    { status: 400 },
  );

  ({ revision } = await save(owner, {
    document: { ...changed, title: "Something else" },
  }));
  const saved = await stories.detail(owner, id);
  assert.equal(saved.edited, true);
  assert.ok(sameStory(saved.document, changed), "the gist title is kept");
  const [listed] = await users.list(owner);
  assert.equal(listed.slideCount, changed.slides.length);
  await stories.generate(owner, id, { revision });
  assert.equal((await stories.detail(owner, id)).edited, false);
});

const mark = (points, more = {}) => ({
  color: "cherry",
  size: 16,
  highlight: false,
  points,
  ...more,
});
const drawn = (from, slide = from.slides[0]) =>
  from.slides
    .find((s) => s.id === slide.id)
    .elements.find((e) => e.id === "ink");

test("strokes join one drawing and stay where they were drawn", () => {
  const slide = story.slides[0].id;
  const one = drawStroke(story, slide, "ink", mark([300, 400, 500, 600]));
  const two = drawStroke(one, slide, "ink", mark([100, 200, 700, 300]));
  readStory(two);
  const e = drawn(two);
  assert.equal(e.strokes.length, 2);
  assert.equal(
    two.slides[0].elements.length,
    story.slides[0].elements.length + 1,
  );
  const at = e.strokes[0].points.map((n, i) => n + (i % 2 ? e.y : e.x));
  assert.deepEqual(at, [300, 400, 500, 600]);
  assert.ok(e.x <= 92 && e.x + e.width >= 708);
  // Undo keeps earlier documents, so they must not change.
  assert.equal(drawn(one).strokes.length, 1);
  // A moved drawing takes no more strokes.
  const moved = editElement(two, slide, "ink", (x) =>
    transform(x, { scale: 2 }),
  );
  assert.equal(drawStroke(moved, slide, "ink", mark([1, 1])), moved);
});

test("dots, long lines, circles and arrows are valid and stay on the slide", () => {
  const slide = story.slides[0].id;
  const scribble = Array.from({ length: 9000 }, (_, i) => ({
    x: 540 + 700 * Math.sin(i),
    y: 960 + 1200 * Math.cos(i * 1.7),
  }));
  for (const points of [
    [0, 0],
    freehand([{ x: 5, y: 5 }]),
    freehand(scribble),
    circle({ x: 1080, y: 1920 }, { x: 900, y: 1500 }),
    arrow({ x: 0, y: 0 }, { x: 1080, y: 0 }),
  ]) {
    const e = drawn(readStory(drawStroke(story, slide, "ink", mark(points))));
    assert.ok(e.width >= 40 && e.height >= 40);
  }
  const straight = Array.from({ length: 500 }, (_, i) => ({ x: i, y: i }));
  assert.deepEqual(freehand(straight), [0, 0, 499, 499]);
});

test("a press inside a circle misses its ink, even once it is turned", () => {
  const slide = story.slides[0].id;
  const ring = circle({ x: 200, y: 400 }, { x: 800, y: 1000 });
  let e = drawn(drawStroke(story, slide, "ink", mark(ring)));
  assert.equal(onInk(e, { x: 500, y: 700 }), false);
  assert.equal(onInk(e, { x: 790, y: 700 }), true);
  const line = drawStroke(story, slide, "ink", mark([200, 700, 800, 700]));
  e = transform(drawn(line), { turn: 90, scale: 1.5 });
  assert.equal(onInk(e, { x: 500, y: 1120 }), true);
  assert.equal(onInk(e, { x: 780, y: 700 }), false);
});

test("drawing stops before a story is too big to save", () => {
  const slide = story.slides[0].id;
  const long = mark(Array.from({ length: 1000 }, (_, i) => i));
  let now = story;
  for (let i = 0; ; i++) {
    const next = drawStroke(now, slide, "ink" + Math.floor(i / 100), long);
    if (next === now) break;
    now = next;
    assert.ok(i < 100);
  }
  assert.ok(readStory(now) && JSON.stringify(now).length < 600000);
  assert.equal(maxInk, 60000);
  assert.equal(duplicateSlide(now, slide, randomUUID), now);
});

test("drawings are saved, and malformed ones refused", async () => {
  const { id } = await users.save(owner, { title: "Marked up" });
  const saved = await stories.saveBrief(owner, id, { revision: 1, brief });
  await stories.generate(owner, id, saved);
  const { document, revision } = await stories.detail(owner, id);
  const slide = document.slides[1].id;
  const marked = drawStroke(document, slide, "ink", mark([300, 400, 500, 600]));
  const after = await stories.saveDocument(owner, id, {
    revision,
    document: marked,
  });
  assert.ok(sameStory((await stories.detail(owner, id)).document, marked));
  for (const part of [
    { points: [1, 2, 3] },
    { points: [] },
    { points: [1.5, 2] },
    { points: [-1, 2] },
    { color: "url(https://example.com)" },
    { size: 5000 },
    { onclick: "alert(1)" },
  ]) {
    const bad = editElement(marked, slide, "ink", (e) => ({
      ...e,
      strokes: [{ ...e.strokes[0], ...part }],
    }));
    await assert.rejects(
      stories.saveDocument(owner, id, {
        revision: after.revision,
        document: bad,
      }),
      (error) => error.getStatus() === 400,
    );
  }
});
