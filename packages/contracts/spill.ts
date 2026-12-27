import { z } from "zod";
import {
  aesthetics,
  readStory,
  storyVersion,
  type StoryColor,
  type StoryDocument,
  type StoryElement,
  type StorySlide,
} from "./story.js";

/** Quick Spill answers. Every step can be saved before the next is filled in. */
export const spillBrief = z.strictObject({
  template: z.enum(aesthetics),
  cast: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1).max(40),
        role: z.string().trim().max(60),
      }),
    )
    .max(6),
  background: z.string().trim().max(1500),
  receipts: z
    .array(
      z.strictObject({
        assetId: z.uuid(),
        caption: z.string().trim().max(120),
      }),
    )
    .max(6)
    .refine(
      (items) => new Set(items.map((i) => i.assetId)).size === items.length,
      "Add each receipt once.",
    ),
  twist: z.string().trim().max(400),
  question: z.string().trim().max(120),
  options: z.array(z.string().trim().min(1).max(60)).max(4),
});
export type SpillBrief = z.infer<typeof spillBrief>;

type Theme = {
  covers: [StoryColor, StoryColor];
  pages: StoryColor[];
  cards: StoryColor[];
  twist: StoryColor;
  labels: Record<"cover" | "cast" | "context" | "receipt" | "twist", string>;
  castTitle: string;
  stamp: string;
  body: "body" | "hand" | "mono";
  reveal: "scratch" | "envelope";
  lined: boolean;
};
const themes: Record<(typeof aesthetics)[number], Theme> = {
  Classified: {
    covers: ["butter", "ink"],
    pages: ["paper", "butter"],
    cards: ["butter", "white"],
    twist: "ink",
    labels: {
      cover: "CASE FILE 001",
      cast: "PERSONS OF INTEREST",
      context: "WITNESS STATEMENT",
      receipt: "EXHIBIT",
      twist: "NEW EVIDENCE",
    },
    castTitle: "Who’s involved?",
    stamp: "CLASSIFIED",
    body: "mono",
    reveal: "scratch",
    lined: false,
  },
  "Hot Off The Press": {
    covers: ["pink", "ink"],
    pages: ["yellow", "bubblegum"],
    cards: ["white", "acid"],
    twist: "cherry",
    labels: {
      cover: "SPECIAL EDITION",
      cast: "SPOTTED",
      context: "THE FULL STORY",
      receipt: "CAUGHT ON CAMERA",
      twist: "BREAKING",
    },
    castTitle: "Meet the cast.",
    stamp: "EXCLUSIVE!",
    body: "body",
    reveal: "scratch",
    lined: false,
  },
  "Dear Diary": {
    covers: ["bubblegum", "ink"],
    pages: ["lilac", "bubblegum"],
    cards: ["white", "butter"],
    twist: "lilac",
    labels: {
      cover: "DEAR DIARY",
      cast: "THE USUAL SUSPECTS",
      context: "SO, TODAY…",
      receipt: "TAPED IN",
      twist: "P.S.",
    },
    castTitle: "Who was there?",
    stamp: "PRIVATE",
    body: "hand",
    reveal: "envelope",
    lined: true,
  },
};

// Average glyph widths relative to font size, rounded up so estimates err small.
const glyph = { display: 0.52, hand: 0.45, body: 0.58, mono: 0.63 };
type Font = keyof typeof glyph;

/** Largest size, in canvas units, at which wrapped text fits its box. */
export function fitText(
  text: string,
  font: Font,
  width: number,
  height: number,
  max: number,
) {
  const words = text.split(/\s+/);
  for (let size = max; size > 28; size -= 4) {
    const columns = Math.floor(width / (size * glyph[font]));
    let lines = 1;
    let used = 0;
    let fits = true;
    for (const word of words) {
      if (word.length > columns) fits = false;
      if (used && used + 1 + word.length > columns) {
        lines++;
        used = word.length;
      } else used += (used ? 1 : 0) + word.length;
    }
    if (fits && lines * size * 1.25 <= height) return size;
  }
  return 28;
}

/** Break long context into readable pages, preferring sentence endings. */
export function paginate(text: string, limit = 260) {
  const pages: string[] = [];
  let rest = text.trim().replace(/\s+/g, " ");
  while (rest.length > limit) {
    const head = rest.slice(0, limit + 1);
    const sentence = Math.max(
      ...[". ", "! ", "? ", "… "].map((end) => head.lastIndexOf(end) + 1),
    );
    const word = head.lastIndexOf(" ");
    const cut = sentence > limit / 3 ? sentence : word > 0 ? word : limit;
    pages.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pages.push(rest);
  return pages;
}

const rest = {
  rotation: 0,
  opacity: 1,
  animation: "none" as StoryElement["animation"],
};
type Box = [x: number, y: number, width: number, height: number];
const box = ([x, y, width, height]: Box) => ({ x, y, width, height });
type Draft = StoryElement extends infer E
  ? E extends StoryElement
    ? Omit<E, "id" | "layer">
    : never
  : never;

function words(
  text: string,
  font: Font,
  area: Box,
  max: number,
  color: StoryColor = "ink",
  extra: Partial<typeof rest> = {},
): Draft {
  return {
    ...rest,
    ...extra,
    type: "text",
    ...box(area),
    text,
    font,
    size: fitText(text, font, area[2], area[3], max),
    color,
    align: "left",
  };
}

/** Turn Quick Spill answers into slides. The same answers give the same story. */
export function generateStory(input: {
  id: string;
  title: string;
  brief: SpillBrief;
}): StoryDocument {
  const brief = spillBrief.parse(input.brief);
  const theme = themes[brief.template];
  const slides: StorySlide[] = [];
  const page = (
    type: StorySlide["type"],
    background: StoryColor,
    drafts: Draft[],
    transition: StorySlide["transition"] = "slide",
  ) => {
    const id = "slide-" + (slides.length + 1);
    slides.push({
      id,
      type,
      background,
      transition,
      duration: 6000,
      advance: "tap",
      elements: drafts.map((element, layer) => ({
        ...element,
        id: id + "-" + (layer + 1),
        layer,
      })) as StoryElement[],
    });
  };
  const paper = () => theme.pages[slides.length % theme.pages.length];
  const label = (text: string, color: StoryColor = "ink") =>
    words(text, "mono", [90, 190, 900, 60], 40, color);

  page(
    "cover",
    theme.covers[0],
    [
      label(theme.labels.cover, theme.covers[1]),
      words(input.title, "display", [90, 330, 900, 850], 210, theme.covers[1], {
        rotation: -3,
        animation: "rise",
      }),
      {
        ...rest,
        type: "sticker",
        name: "star",
        ...box([720, 1330, 260, 260]),
        rotation: 12,
        animation: "drop",
      },
      {
        ...rest,
        type: "sticker",
        name: "stamp",
        text: theme.stamp,
        ...box([90, 1370, 560, 170]),
        rotation: -7,
        animation: "stamp",
      },
    ],
    "fade",
  );

  if (brief.cast.length)
    page("cast", paper(), [
      label(theme.labels.cast),
      words(theme.castTitle, "display", [90, 270, 900, 170], 130),
      ...brief.cast.map((person, i): Draft => ({
        ...rest,
        type: "character",
        name: person.name,
        role: person.role,
        fill: theme.cards[i % theme.cards.length],
        // A small cast gets full-width cards, a larger one shares rows.
        ...box(
          brief.cast.length < 4
            ? [90, 540 + i * 380, 900, 320]
            : [90 + (i % 2) * 465, 520 + Math.floor(i / 2) * 400, 435, 365],
        ),
        rotation: i % 2 ? 2 : -2,
        animation: "drop",
      })),
    ]);

  for (const text of paginate(brief.background))
    page("context", paper(), [
      label(theme.labels.context),
      {
        ...rest,
        type: "shape",
        fill: "white",
        lined: theme.lined,
        ...box([70, 330, 940, 1230]),
        rotation: -1,
      },
      {
        ...rest,
        type: "sticker",
        name: "tape",
        ...box([400, 285, 280, 90]),
        rotation: -4,
      },
      words(text, theme.body, [140, 440, 800, 1020], 92, "ink", {
        animation: "rise",
      }),
    ]);

  brief.receipts.forEach((item, i) => {
    const name = theme.labels.receipt + " " + "ABCDEF"[i];
    page("receipt", paper(), [
      label(name),
      {
        ...rest,
        type: "image",
        assetId: item.assetId,
        alt: item.caption || "Receipt " + "ABCDEF"[i],
        ...box([110, 310, 860, item.caption ? 1010 : 1240]),
        rotation: i % 2 ? 2 : -2,
        animation: "drop",
      },
      ...(item.caption
        ? [words(item.caption, "hand", [110, 1390, 860, 220], 96)]
        : []),
    ]);
  });

  if (brief.twist) {
    const color = theme.twist === "lilac" ? "ink" : "white";
    page(
      "twist",
      theme.twist,
      [
        label(theme.labels.twist, color),
        words(
          "Unfortunately, there’s more.",
          "display",
          [90, 290, 900, 420],
          170,
          color,
          { animation: "rise" },
        ),
        {
          ...rest,
          type: "reveal",
          effect: theme.reveal,
          text: brief.twist,
          size: fitText(brief.twist, "body", 760, 560, 84),
          ...box([90, 800, 900, 700]),
        },
      ],
      "cut",
    );
  }

  if (brief.options.length > 1)
    page("verdict", paper(), [
      label("THE VERDICT"),
      words(
        brief.question || "What do the girls say?",
        "display",
        [90, 280, 900, 480],
        150,
        "ink",
        { animation: "rise" },
      ),
      {
        ...rest,
        type: "poll",
        options: brief.options.map((text, i) => ({
          id: "option-" + (i + 1),
          label: text,
        })),
        ...box([90, 830, 900, 740]),
      },
    ]);

  page(
    "closing",
    theme.covers[0],
    [
      words("Anyway…", "display", [90, 480, 900, 260], 220, theme.covers[1], {
        rotation: -3,
        animation: "rise",
      }),
      words(
        "For legal reasons, it’s all alleged.",
        "hand",
        [90, 820, 800, 260],
        110,
        theme.covers[1],
      ),
      {
        ...rest,
        type: "sticker",
        name: "kiss",
        ...box([600, 1180, 360, 230]),
        rotation: -12,
        animation: "stamp",
      },
    ],
    "fade",
  );

  return readStory({
    id: input.id,
    schemaVersion: storyVersion,
    title: input.title,
    template: brief.template,
    cover: { slideId: slides[0].id },
    settings: { motion: "full" },
    slides,
  });
}

/** Rename a story and any cover line that still shows its old title. */
export function retitleStory(story: StoryDocument, title: string) {
  return readStory({
    ...story,
    title,
    slides: story.slides.map((slide) =>
      slide.id !== story.cover.slideId
        ? slide
        : {
            ...slide,
            elements: slide.elements.map((e) =>
              e.type === "text" && e.text === story.title
                ? {
                    ...e,
                    text: title,
                    size: fitText(title, e.font, e.width, e.height, 210),
                  }
                : e,
            ),
          },
    ),
  });
}
