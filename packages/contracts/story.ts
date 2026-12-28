import { z } from "zod";

export const canvas = { width: 1080, height: 1920 } as const;
export const storyVersion = 1;
export const aesthetics = [
  "Classified",
  "Hot Off The Press",
  "Dear Diary",
  "The Documentary",
  "Your Honour",
  "Corporate Baddie",
  "The Lore",
  "Emergency Broadcast",
  "Trotro Diaries",
  "Wedding Programme",
] as const;

const id = z.string().regex(/^[a-z0-9-]{1,64}$/);
export const storyColor = z.enum([
  "pink",
  "bubblegum",
  "cherry",
  "butter",
  "yellow",
  "lilac",
  "paper",
  "ink",
  "acid",
  "white",
]);
const base = {
  id,
  x: z.number().min(-canvas.width).max(canvas.width),
  y: z.number().min(-canvas.height).max(canvas.height),
  width: z
    .number()
    .positive()
    .max(canvas.width * 2),
  height: z
    .number()
    .positive()
    .max(canvas.height * 2),
  rotation: z.number().min(-360).max(360),
  opacity: z.number().min(0).max(1),
  layer: z.number().int().min(0).max(999),
  animation: z.enum(["none", "rise", "drop", "stamp"]),
};
const line = (max: number) => z.string().trim().min(1).max(max);

/** Limits that keep a saved story under the API's request size. */
export const maxStrokes = 100;
export const maxInk = 60000;
const stroke = z.strictObject({
  color: storyColor,
  /** Line width, in the drawing's own units. */
  size: z.number().min(2).max(120),
  highlight: z.boolean(),
  /** x, y, x, y… measured from the drawing's top-left corner. */
  points: z
    .array(
      z
        .number()
        .int()
        .min(0)
        .max(canvas.height * 2),
    )
    .min(2)
    .max(1000)
    .refine((points) => points.length % 2 === 0),
});

// Decorative frames join this union with the editor that creates them.
export const storyElement = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("text"),
    text: line(1500),
    font: z.enum(["display", "hand", "body", "mono"]),
    size: z.number().min(16).max(400),
    color: storyColor,
    align: z.enum(["left", "center", "right"]),
  }),
  z.strictObject({
    ...base,
    type: z.literal("image"),
    assetId: z.uuid(),
    alt: line(200),
  }),
  z.strictObject({
    ...base,
    type: z.literal("sticker"),
    name: z.enum(["kiss", "star", "heart", "tape", "stamp", "burst"]),
    text: line(40).optional(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("shape"),
    fill: storyColor,
    lined: z.boolean(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("character"),
    name: line(60),
    role: z.string().trim().max(80),
    fill: storyColor,
  }),
  z.strictObject({
    ...base,
    type: z.literal("reveal"),
    effect: z.enum(["scratch", "envelope"]),
    text: line(600),
    size: z.number().min(16).max(400),
  }),
  z.strictObject({
    ...base,
    type: z.literal("poll"),
    options: z
      .array(z.strictObject({ id, label: line(60) }))
      .min(2)
      .max(4),
  }),
  z.strictObject({
    ...base,
    type: z.literal("audio"),
    assetId: z.uuid(),
    title: line(60),
    // For friends who cannot listen. Empty until the creator writes it.
    transcript: z.string().trim().max(1500),
    fill: storyColor,
  }),
  z.strictObject({
    ...base,
    type: z.literal("drawing"),
    // For friends who cannot see it. Empty until the creator writes it.
    label: z.string().trim().max(200),
    /** The size it was drawn at. Strokes stretch from this to the box. */
    view: z.strictObject({
      width: z
        .number()
        .positive()
        .max(canvas.width * 2),
      height: z
        .number()
        .positive()
        .max(canvas.height * 2),
    }),
    strokes: z.array(stroke).min(1).max(maxStrokes),
  }),
]);
export const storySlide = z.strictObject({
  id,
  type: z.enum([
    "cover",
    "cast",
    "context",
    "receipt",
    "twist",
    "verdict",
    "closing",
  ]),
  background: storyColor,
  elements: z.array(storyElement).max(40),
  transition: z.enum(["cut", "fade", "slide"]),
  duration: z.number().int().min(1000).max(60000),
  advance: z.enum(["tap", "auto"]),
});
/** How many stored numbers a story's drawings take. */
export const inkUsed = (story: { slides: z.infer<typeof storySlide>[] }) =>
  story.slides
    .flatMap((slide) => slide.elements)
    .flatMap((e) => (e.type === "drawing" ? e.strokes : []))
    .reduce((sum, s) => sum + s.points.length, 0);
export const storyDocument = z
  .strictObject({
    id: z.uuid(),
    schemaVersion: z.literal(storyVersion),
    title: line(120),
    template: z.enum(aesthetics),
    cover: z.strictObject({ slideId: id }),
    settings: z.strictObject({ motion: z.enum(["full", "calm"]) }),
    slides: z.array(storySlide).min(1).max(60),
  })
  .superRefine((story, ctx) => {
    const slides = story.slides.map((slide) => slide.id);
    const elements = story.slides.flatMap((s) => s.elements.map((e) => e.id));
    if (new Set(slides).size < slides.length)
      ctx.addIssue({ code: "custom", message: "Slide IDs must be unique." });
    if (new Set(elements).size < elements.length)
      ctx.addIssue({ code: "custom", message: "Element IDs must be unique." });
    if (!slides.includes(story.cover.slideId))
      ctx.addIssue({ code: "custom", message: "The cover must be a slide." });
    if (inkUsed(story) > maxInk)
      ctx.addIssue({ code: "custom", message: "Too much drawing." });
  });
export type StoryDocument = z.infer<typeof storyDocument>;
export type StorySlide = z.infer<typeof storySlide>;
export type StoryElement = z.infer<typeof storyElement>;
export type StoryColor = z.infer<typeof storyColor>;

// Each entry upgrades a stored document from its key version to the next one.
const migrations: Record<
  number,
  (story: Record<string, unknown>) => Record<string, unknown>
> = {};

/** Validate a stored document, upgrading older schema versions first. */
export function readStory(input: unknown): StoryDocument {
  let story = z.looseObject({ schemaVersion: z.number().int() }).parse(input);
  while (story.schemaVersion < storyVersion) {
    const migrate = migrations[story.schemaVersion];
    if (!migrate)
      throw new Error("Unsupported story version " + story.schemaVersion);
    story = { ...migrate(story), schemaVersion: story.schemaVersion + 1 };
  }
  return storyDocument.parse(story);
}
export function storyAssets(story: StoryDocument) {
  return story.slides.flatMap((slide) =>
    slide.elements.flatMap((e) => ("assetId" in e ? [e.assetId] : [])),
  );
}
