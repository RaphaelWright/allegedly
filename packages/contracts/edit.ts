import {
  canvas,
  inkUsed,
  maxInk,
  type StoryDocument,
  type StoryElement,
  type StorySlide,
} from "./story.js";

// Pure edits to a story document. The editor keeps every returned document as
// an undo step, so nothing here changes its input.
export const maxSlides = 60;
export const maxElements = 40;
const smallest = 40;

const limit = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
const round = (value: number) => Math.round(value * 10) / 10;
const turn = (degrees: number) => {
  const rest = ((degrees % 360) + 360) % 360;
  return rest > 180 ? rest - 360 : rest;
};

/** Keep an element valid and its centre on the slide, so it can't be lost. */
function settle<E extends StoryElement>(e: E): E {
  const width = limit(e.width, smallest, canvas.width * 2);
  const height = limit(e.height, smallest, canvas.height * 2);
  const cx = limit(e.x + e.width / 2, 0, canvas.width);
  const cy = limit(e.y + e.height / 2, 0, canvas.height);
  return {
    ...e,
    width: round(width),
    height: round(height),
    x: round(cx - width / 2),
    y: round(cy - height / 2),
    rotation: round(turn(e.rotation)),
  };
}

export type Move = { dx?: number; dy?: number; scale?: number; turn?: number };
/** Move, scale and rotate around the centre, as a drag or pinch does. */
export function transform<E extends StoryElement>(
  e: E,
  { dx = 0, dy = 0, scale = 1, turn: by = 0 }: Move,
): E {
  const sized = "size" in e ? e.size : null;
  const factor = limit(
    scale,
    Math.max(
      smallest / Math.min(e.width, e.height),
      sized === null ? 0 : 16 / sized,
    ),
    Math.min(
      (canvas.width * 2) / e.width,
      (canvas.height * 2) / e.height,
      sized === null ? Infinity : 400 / sized,
    ),
  );
  const width = e.width * factor;
  const height = e.height * factor;
  return settle({
    ...e,
    width,
    height,
    x: e.x + dx + (e.width - width) / 2,
    y: e.y + dy + (e.height - height) / 2,
    rotation: e.rotation + by,
    ...(sized !== null && { size: round(sized * factor) }),
  });
}

/** Change the box while its top-left corner stays put, even when rotated. */
export function resize<E extends StoryElement>(
  e: E,
  to: { width?: number; height?: number },
): E {
  const width = limit(to.width ?? e.width, smallest, canvas.width * 2);
  const height = limit(to.height ?? e.height, smallest, canvas.height * 2);
  const angle = (e.rotation * Math.PI) / 180;
  const [w, h] = [(width - e.width) / 2, (height - e.height) / 2];
  const cx = e.x + e.width / 2 + w * Math.cos(angle) - h * Math.sin(angle);
  const cy = e.y + e.height / 2 + w * Math.sin(angle) + h * Math.cos(angle);
  return settle({
    ...e,
    width,
    height,
    x: cx - width / 2,
    y: cy - height / 2,
  });
}

export type Guides = { x: number | null; y: number | null };
const near = 14;
/** Pull a moving element onto the slide's centre, margins or a neighbour. */
export function snap<E extends StoryElement>(
  e: E,
  others: StoryElement[],
): { element: E; guides: Guides } {
  const along = (
    start: number,
    size: number,
    length: number,
    centres: number[],
  ) => {
    const margin = 90;
    const pulls = [
      ...[length / 2, ...centres].map((line) => [line, line - size / 2]),
      [margin, margin],
      [length - margin, length - margin - size],
    ].map(([line, to]) => ({ line, to, gap: Math.abs(to - start) }));
    const best = pulls.reduce((a, b) => (b.gap < a.gap ? b : a));
    return best.gap <= near
      ? { at: best.to, line: best.line }
      : { at: start, line: null };
  };
  const x = along(
    e.x,
    e.width,
    canvas.width,
    others.map((o) => o.x + o.width / 2),
  );
  const y = along(
    e.y,
    e.height,
    canvas.height,
    others.map((o) => o.y + o.height / 2),
  );
  return {
    element: settle({ ...e, x: x.at, y: y.at }),
    guides: { x: x.line, y: y.line },
  };
}

const stack = (elements: StoryElement[]) =>
  [...elements].sort((a, b) => a.layer - b.layer);
const relayer = (elements: StoryElement[]) =>
  elements.map((e, layer) => (e.layer === layer ? e : { ...e, layer }));

export function editSlide(
  story: StoryDocument,
  slideId: string,
  edit: (slide: StorySlide) => StorySlide,
): StoryDocument {
  return {
    ...story,
    slides: story.slides.map((s) => (s.id === slideId ? edit(s) : s)),
  };
}
export function editElement(
  story: StoryDocument,
  slideId: string,
  id: string,
  edit: (element: StoryElement) => StoryElement,
) {
  return editSlide(story, slideId, (slide) => ({
    ...slide,
    elements: slide.elements.map((e) => (e.id === id ? edit(e) : e)),
  }));
}
/** Put a new element on top of the slide. */
export function addElement(
  story: StoryDocument,
  slideId: string,
  element: StoryElement,
) {
  return editSlide(story, slideId, (slide) =>
    slide.elements.length >= maxElements
      ? slide
      : {
          ...slide,
          elements: relayer([
            ...stack(slide.elements),
            settle({ ...element, layer: slide.elements.length }),
          ]),
        },
  );
}
export function removeElement(
  story: StoryDocument,
  slideId: string,
  id: string,
) {
  return editSlide(story, slideId, (slide) => ({
    ...slide,
    elements: relayer(stack(slide.elements).filter((e) => e.id !== id)),
  }));
}
/** Move an element one step towards the front (1) or back (-1). */
export function shiftLayer(
  story: StoryDocument,
  slideId: string,
  id: string,
  by: 1 | -1,
) {
  return editSlide(story, slideId, (slide) => {
    const elements = stack(slide.elements);
    const from = elements.findIndex((e) => e.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= elements.length) return slide;
    elements.splice(to, 0, ...elements.splice(from, 1));
    return { ...slide, elements: relayer(elements) };
  });
}

const insert = <T>(list: T[], at: number, item: T) => [
  ...list.slice(0, at),
  item,
  ...list.slice(at),
];
export function addSlide(story: StoryDocument, after: string, id: string) {
  if (story.slides.length >= maxSlides) return story;
  const at = story.slides.findIndex((s) => s.id === after);
  const slide: StorySlide = {
    id,
    type: "context",
    background: story.slides[at]?.background ?? "paper",
    elements: [],
    transition: "slide",
    duration: 6000,
    advance: "tap",
  };
  return { ...story, slides: insert(story.slides, at + 1, slide) };
}
export function duplicateSlide(
  story: StoryDocument,
  slideId: string,
  newId: () => string,
) {
  const at = story.slides.findIndex((s) => s.id === slideId);
  if (at < 0 || story.slides.length >= maxSlides) return story;
  const slide = story.slides[at];
  const ink = inkUsed({ slides: [slide] });
  if (ink && inkUsed(story) + ink > maxInk) return story;
  const copy = {
    ...slide,
    id: newId(),
    elements: slide.elements.map((e) => ({ ...e, id: newId() })),
  };
  return { ...story, slides: insert(story.slides, at + 1, copy) };
}
export function moveSlide(story: StoryDocument, slideId: string, by: 1 | -1) {
  const from = story.slides.findIndex((s) => s.id === slideId);
  const to = from + by;
  if (from < 0 || to < 0 || to >= story.slides.length) return story;
  const slides = [...story.slides];
  slides.splice(to, 0, ...slides.splice(from, 1));
  return { ...story, slides };
}
/** A story always keeps one slide and a cover. */
export function removeSlide(story: StoryDocument, slideId: string) {
  if (story.slides.length < 2) return story;
  const slides = story.slides.filter((s) => s.id !== slideId);
  return {
    ...story,
    slides,
    cover: slides.some((s) => s.id === story.cover.slideId)
      ? story.cover
      : { slideId: slides[0].id },
  };
}

/** Compare documents by value. PostgreSQL does not keep the order of keys. */
export function sameStory(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [left, right] = [a, b] as Record<string, unknown>[];
  const names = Object.keys(left);
  return (
    names.length === Object.keys(right).length &&
    names.every((name) => name in right && sameStory(left[name], right[name]))
  );
}
