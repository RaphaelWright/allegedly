import { addElement, editElement, maxElements } from "./edit.js";
import {
  canvas,
  inkUsed,
  maxInk,
  maxStrokes,
  type StoryDocument,
  type StoryElement,
} from "./story.js";

// Turns finger movements into the strokes a story stores. Points here are
// canvas positions. Stored points are measured from the drawing's own corner.
export type Drawing = Extract<StoryElement, { type: "drawing" }>;
export type Stroke = Drawing["strokes"][number];
export type Dot = { x: number; y: number };

const maxDots = 400;
const flat = (dots: Dot[]) =>
  dots.flatMap(({ x, y }) => [
    Math.round(Math.min(canvas.width, Math.max(0, x))),
    Math.round(Math.min(canvas.height, Math.max(0, y))),
  ]);

/** Distance from a point to the line between two others. */
function gap(p: Dot, a: Dot, b: Dot) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = dx * dx + dy * dy;
  const along = length
    ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
    : 0;
  return Math.hypot(p.x - a.x - along * dx, p.y - a.y - along * dy);
}

/** Drop dots that hardly change the line (Ramer–Douglas–Peucker). */
function thin(dots: Dot[], tolerance: number) {
  const keep = new Set([0, dots.length - 1]);
  const spans = [[0, dots.length - 1]];
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [from, to] = span;
    let far = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const away = gap(dots[i], dots[from], dots[to]);
      if (away > far) [far, at] = [away, i];
    }
    if (far <= tolerance) continue;
    keep.add(at);
    spans.push([from, at], [at, to]);
  }
  return dots.filter((_, i) => keep.has(i));
}
/** A freehand line, small enough to store. */
export function freehand(dots: Dot[]) {
  let tolerance = 1.5;
  let line = thin(dots, tolerance);
  while (line.length > maxDots) line = thin(dots, (tolerance *= 2));
  return flat(line);
}

/** A marker circle inside the dragged box. Its ends overlap, as by hand. */
export function circle(a: Dot, b: Dot) {
  const steps = 30;
  return flat(
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = -2.2 + (i / steps) * (Math.PI * 2 + 0.5);
      const drift = 0.94 + (i / steps) * 0.08;
      return {
        x:
          (a.x + b.x) / 2 + (Math.abs(b.x - a.x) / 2) * drift * Math.cos(angle),
        y:
          (a.y + b.y) / 2 + (Math.abs(b.y - a.y) / 2) * drift * Math.sin(angle),
      };
    }),
  );
}
/** A slightly bent arrow ending at b. Repeated dots keep a corner sharp. */
export function arrow(a: Dot, b: Dot) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const bend = {
    x: (a.x + b.x) / 2 - dy * 0.12,
    y: (a.y + b.y) / 2 + dx * 0.12,
  };
  const shaft = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const mix = (from: number, mid: number, to: number) =>
      (1 - t) ** 2 * from + 2 * t * (1 - t) * mid + t ** 2 * to;
    return { x: mix(a.x, bend.x, b.x), y: mix(a.y, bend.y, b.y) };
  });
  const size = Math.min(150, Math.max(45, Math.hypot(dx, dy) * 0.3));
  const back = Math.atan2(bend.y - b.y, bend.x - b.x);
  const barb = (turn: number) => ({
    x: b.x + size * Math.cos(back + turn),
    y: b.y + size * Math.sin(back + turn),
  });
  const [left, right] = [barb(0.55), barb(-0.55)];
  return flat([...shaft, b, left, left, b, b, right]);
}

/** Fit a drawing's box around strokes given in canvas positions. */
function frame(strokes: Stroke[]) {
  const side = (offset: 0 | 1) => {
    let [low, high] = [Infinity, -Infinity];
    for (const { points, size } of strokes)
      for (let i = offset; i < points.length; i += 2) {
        low = Math.min(low, points[i] - size / 2);
        high = Math.max(high, points[i] + size / 2);
      }
    // Leave room to grab a dot or a straight line.
    const spare = Math.max(4, Math.ceil((60 - (high - low)) / 2));
    const start = Math.floor(low - spare);
    return { start, length: Math.ceil(high + spare) - start };
  };
  const [x, y] = [side(0), side(1)];
  return {
    x: x.start,
    y: y.start,
    width: x.length,
    height: y.length,
    view: { width: x.length, height: y.length },
    strokes: strokes.map((s) => ({
      ...s,
      points: s.points.map((n, i) => n - (i % 2 ? y.start : x.start)),
    })),
  };
}

/**
 * Add a stroke to a drawing, or start the drawing if the slide lacks it.
 * Returns the same story when there is no room.
 */
export function drawStroke(
  story: StoryDocument,
  slideId: string,
  id: string,
  stroke: Stroke,
): StoryDocument {
  const slide = story.slides.find((s) => s.id === slideId);
  if (!slide || inkUsed(story) + stroke.points.length > maxInk) return story;
  const old = slide.elements.find((e) => e.id === id);
  if (!old)
    return slide.elements.length >= maxElements
      ? story
      : addElement(story, slideId, {
          id,
          type: "drawing",
          label: "",
          rotation: 0,
          opacity: 1,
          layer: 0,
          animation: "none",
          ...frame([stroke]),
        });
  // Once moved, turned or scaled, a drawing is finished.
  if (
    old.type !== "drawing" ||
    old.rotation ||
    old.width !== old.view.width ||
    old.strokes.length >= maxStrokes
  )
    return story;
  const before = old.strokes.map((s) => ({
    ...s,
    points: s.points.map((n, i) => n + (i % 2 ? old.y : old.x)),
  }));
  return editElement(story, slideId, id, () => ({
    ...old,
    ...frame([...before, stroke]),
  }));
}

/** Whether a canvas position is on, or a finger's width from, the ink. */
export function onInk(e: Drawing, at: Dot, reach = 45) {
  const angle = (-e.rotation * Math.PI) / 180;
  const [dx, dy] = [at.x - e.x - e.width / 2, at.y - e.y - e.height / 2];
  const scale = e.width / e.view.width;
  const p = {
    x: (dx * Math.cos(angle) - dy * Math.sin(angle)) / scale + e.view.width / 2,
    y:
      (dx * Math.sin(angle) + dy * Math.cos(angle)) / scale + e.view.height / 2,
  };
  return e.strokes.some(({ points, size }) => {
    const near = reach / scale + size / 2;
    for (let i = 0; i < points.length; i += 2) {
      const a = { x: points[i], y: points[i + 1] };
      const b =
        i + 2 < points.length ? { x: points[i + 2], y: points[i + 3] } : a;
      if (gap(p, a, b) <= near) return true;
    }
    return false;
  });
}
