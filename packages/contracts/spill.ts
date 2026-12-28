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

/** Answers from the first, step-by-step Quick Spill. Only old drafts have them. */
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

const point = {
  id: z.string().regex(/^[a-z0-9-]{1,64}$/),
  /** Optional words for when it happened, such as "Tuesday, 9pm". */
  when: z.string().trim().max(40),
};
/** One dot on the gistboard. Unfinished ones are saved but get no slide. */
export const moment = z.discriminatedUnion("type", [
  z.strictObject({
    ...point,
    type: z.literal("text"),
    text: z.string().trim().max(1500),
  }),
  z.strictObject({
    ...point,
    type: z.literal("image"),
    assetId: z.uuid(),
    caption: z.string().trim().max(120),
  }),
  z.strictObject({
    ...point,
    type: z.literal("voice"),
    assetId: z.uuid(),
    title: z.string().trim().max(60),
    transcript: z.string().trim().max(1500),
  }),
  z.strictObject({
    ...point,
    type: z.literal("cast"),
    people: z
      .array(
        z.strictObject({
          name: z.string().trim().max(40),
          role: z.string().trim().max(60),
        }),
      )
      .max(6),
  }),
  z.strictObject({
    ...point,
    type: z.literal("twist"),
    text: z.string().trim().max(400),
  }),
  z.strictObject({
    ...point,
    type: z.literal("poll"),
    question: z.string().trim().max(120),
    options: z.array(z.string().trim().max(60)).max(4),
  }),
]);
export type Moment = z.infer<typeof moment>;
export const maxMoments = 40;
/** The gist in the order it happened. */
export const spillBoard = z.strictObject({
  template: z.enum(aesthetics),
  moments: z
    .array(moment)
    .max(maxMoments)
    .refine(
      (all) => new Set(all.map((m) => m.id)).size === all.length,
      "Moment IDs must be unique.",
    ),
});
export type SpillBoard = z.infer<typeof spillBoard>;

/** Read a saved board. Old step-by-step answers become moments in order. */
export function readBoard(input: unknown): SpillBoard {
  if (typeof input === "object" && input !== null && "moments" in input)
    return spillBoard.parse(input);
  const brief = spillBrief.parse(input);
  const moments: Moment[] = [];
  if (brief.cast.length)
    moments.push({ id: "cast", when: "", type: "cast", people: brief.cast });
  if (brief.background)
    moments.push({
      id: "background",
      when: "",
      type: "text",
      text: brief.background,
    });
  brief.receipts.forEach((item, i) =>
    moments.push({
      id: "receipt-" + (i + 1),
      when: "",
      type: "image",
      ...item,
    }),
  );
  if (brief.twist)
    moments.push({ id: "twist", when: "", type: "twist", text: brief.twist });
  if (brief.question || brief.options.length)
    moments.push({
      id: "verdict",
      when: "",
      type: "poll",
      question: brief.question,
      options: brief.options,
    });
  return { template: brief.template, moments };
}
/** Whether a moment has enough in it to become a slide. */
export function momentReady(m: Moment) {
  if (m.type === "text" || m.type === "twist") return Boolean(m.text.trim());
  if (m.type === "cast") return m.people.some((p) => p.name.trim());
  if (m.type === "poll")
    return m.options.filter((option) => option.trim()).length > 1;
  return true;
}
export const boardAssets = (board: SpillBoard) =>
  board.moments.flatMap((m) => ("assetId" in m ? [m.assetId] : []));

type Theme = {
  covers: [StoryColor, StoryColor];
  pages: StoryColor[];
  cards: StoryColor[];
  twist: StoryColor;
  labels: Record<
    "cover" | "cast" | "context" | "receipt" | "voice" | "twist",
    string
  >;
  castTitle: string;
  stamp: string;
  motif: "star" | "burst" | "heart" | "tape" | "kiss";
  twistTitle: string;
  closingTitle: string;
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
      voice: "WIRETAP",
      twist: "NEW EVIDENCE",
    },
    castTitle: "Who’s involved?",
    stamp: "CLASSIFIED",
    motif: "tape",
    twistTitle: "One exhibit changes everything.",
    closingTitle: "File closed.",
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
      voice: "ON THE RECORD",
      twist: "BREAKING",
    },
    castTitle: "Meet the cast.",
    stamp: "EXCLUSIVE!",
    motif: "burst",
    twistTitle: "Stop the press.",
    closingTitle: "End of edition.",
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
      voice: "IN MY OWN WORDS",
      twist: "P.S.",
    },
    castTitle: "Who was there?",
    stamp: "PRIVATE",
    motif: "heart",
    twistTitle: "One thing I left out.",
    closingTitle: "Until tomorrow,",
    body: "hand",
    reveal: "envelope",
    lined: true,
  },
  "The Documentary": {
    covers: ["ink", "paper"],
    pages: ["paper", "lilac"],
    cards: ["white", "butter"],
    twist: "ink",
    labels: {
      cover: "A SHORT FILM",
      cast: "ON CAMERA",
      context: "FIELD NOTES",
      receipt: "STILL",
      voice: "LOCATION SOUND",
      twist: "ANOTHER ANGLE",
    },
    castTitle: "On camera.",
    stamp: "FINAL CUT",
    motif: "tape",
    body: "mono",
    reveal: "scratch",
    lined: false,
    twistTitle: "Roll the next clip.",
    closingTitle: "End credits.",
  },
  "Your Honour": {
    covers: ["butter", "ink"],
    pages: ["paper", "butter"],
    cards: ["white", "butter"],
    twist: "cherry",
    labels: {
      cover: "IN SESSION",
      cast: "APPEARANCES",
      context: "TESTIMONY",
      receipt: "EXHIBIT",
      voice: "ORAL EVIDENCE",
      twist: "OBJECTION",
    },
    castTitle: "At the hearing.",
    stamp: "ON RECORD",
    motif: "star",
    body: "body",
    reveal: "envelope",
    lined: false,
    twistTitle: "A witness asks to speak.",
    closingTitle: "Court adjourned.",
  },
  "Corporate Baddie": {
    covers: ["lilac", "ink"],
    pages: ["paper", "lilac"],
    cards: ["white", "acid"],
    twist: "ink",
    labels: {
      cover: "INTERNAL MEMO",
      cast: "ATTENDEES",
      context: "STATUS REPORT",
      receipt: "ATTACHMENT",
      voice: "MEETING AUDIO",
      twist: "REVISED FIGURES",
    },
    castTitle: "In attendance.",
    stamp: "REVIEWED",
    motif: "tape",
    body: "mono",
    reveal: "scratch",
    lined: true,
    twistTitle: "Revised figures just landed.",
    closingTitle: "Meeting closed.",
  },
  "The Lore": {
    covers: ["bubblegum", "ink"],
    pages: ["butter", "paper"],
    cards: ["white", "lilac"],
    twist: "lilac",
    labels: {
      cover: "FROM THE ARCHIVE",
      cast: "FAMILIAR FACES",
      context: "I REMEMBER",
      receipt: "ALBUM PRINT",
      voice: "ORAL HISTORY",
      twist: "FOUND LATER",
    },
    castTitle: "Faces in the album.",
    stamp: "KEEPSAKE",
    motif: "heart",
    body: "hand",
    reveal: "envelope",
    lined: false,
    twistTitle: "On the back of the photo…",
    closingTitle: "Keep this one.",
  },
  "Emergency Broadcast": {
    covers: ["cherry", "white"],
    pages: ["paper", "yellow"],
    cards: ["white", "yellow"],
    twist: "ink",
    labels: {
      cover: "LIVE BULLETIN",
      cast: "CORRESPONDENTS",
      context: "LIVE UPDATE",
      receipt: "INCOMING IMAGE",
      voice: "ON AIR",
      twist: "JUST IN",
    },
    castTitle: "Reporting live.",
    stamp: "ON AIR",
    motif: "burst",
    body: "mono",
    reveal: "scratch",
    lined: false,
    twistTitle: "This just came in.",
    closingTitle: "All clear.",
  },
  "Trotro Diaries": {
    covers: ["yellow", "ink"],
    pages: ["butter", "paper"],
    cards: ["white", "acid"],
    twist: "ink",
    labels: {
      cover: "ROUTE CARD",
      cast: "ON BOARD",
      context: "NEXT STOP",
      receipt: "TICKET",
      voice: "FROM THE STATION",
      twist: "DETOUR",
    },
    castTitle: "Who was on board.",
    stamp: "LAST STOP",
    motif: "star",
    body: "body",
    reveal: "scratch",
    lined: false,
    twistTitle: "Then we took a detour.",
    closingTitle: "Everybody alight.",
  },
  "Wedding Programme": {
    covers: ["paper", "ink"],
    pages: ["butter", "bubblegum"],
    cards: ["white", "butter"],
    twist: "lilac",
    labels: {
      cover: "ORDER OF EVENTS",
      cast: "THE FAMILIES",
      context: "ON THE PROGRAMME",
      receipt: "ALBUM PRINT",
      voice: "AT THE MIC",
      twist: "UNSCHEDULED",
    },
    castTitle: "At the high table.",
    stamp: "WITH LOVE",
    motif: "heart",
    body: "hand",
    reveal: "envelope",
    lined: false,
    twistTitle: "That wasn’t in the programme.",
    closingTitle: "Vote of thanks.",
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

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Lay out a cover, each finished moment in order, and a closing slide. */
export function boardSlides(title: string, input: unknown): StorySlide[] {
  const board = readBoard(input);
  const theme = themes[board.template];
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
      words(title, "display", [90, 330, 900, 850], 210, theme.covers[1], {
        rotation: -3,
        animation: "rise",
      }),
      {
        ...rest,
        type: "sticker",
        name: theme.motif,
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

  let exhibits = 0;
  for (const m of board.moments.filter(momentReady)) {
    const tag = (usual: string, color?: StoryColor) =>
      label(m.when ? m.when.toUpperCase() : usual, color);
    if (m.type === "cast") {
      const people = m.people.filter((person) => person.name);
      page("cast", paper(), [
        tag(theme.labels.cast),
        words(theme.castTitle, "display", [90, 270, 900, 170], 130),
        ...people.map((person, i): Draft => ({
          ...rest,
          type: "character",
          name: person.name,
          role: person.role,
          fill: theme.cards[i % theme.cards.length],
          // A small cast gets full-width cards, a larger one shares rows.
          ...box(
            people.length < 4
              ? [90, 540 + i * 380, 900, 320]
              : [90 + (i % 2) * 465, 520 + Math.floor(i / 2) * 400, 435, 365],
          ),
          rotation: i % 2 ? 2 : -2,
          animation: "drop",
        })),
      ]);
    } else if (m.type === "text") {
      for (const text of paginate(m.text))
        page("context", paper(), [
          tag(theme.labels.context),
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
    } else if (m.type === "image") {
      const mark = letters[exhibits] ?? String(exhibits + 1);
      const tilt = exhibits++ % 2 ? 2 : -2;
      page("receipt", paper(), [
        tag(theme.labels.receipt + " " + mark),
        {
          ...rest,
          type: "image",
          assetId: m.assetId,
          alt: m.caption || "Receipt " + mark,
          ...box([110, 310, 860, m.caption ? 1010 : 1240]),
          rotation: tilt,
          animation: "drop",
        },
        ...(m.caption
          ? [words(m.caption, "hand", [110, 1390, 860, 220], 96)]
          : []),
      ]);
    } else if (m.type === "voice") {
      const background = paper();
      page("receipt", background, [
        tag(theme.labels.voice),
        words("Hear it from me.", "display", [90, 330, 900, 420], 190, "ink", {
          rotation: -2,
          animation: "rise",
        }),
        {
          ...rest,
          type: "audio",
          assetId: m.assetId,
          title: m.title || "Voice note",
          transcript: m.transcript,
          fill: theme.cards.find((color) => color !== background) ?? "white",
          ...box([90, 860, 900, 340]),
          animation: "drop",
        },
        {
          ...rest,
          type: "sticker",
          name: "tape",
          ...box([400, 790, 280, 90]),
          rotation: -4,
        },
      ]);
    } else if (m.type === "twist") {
      const color = theme.twist === "lilac" ? "ink" : "white";
      page(
        "twist",
        theme.twist,
        [
          tag(theme.labels.twist, color),
          words(
            theme.twistTitle,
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
            text: m.text,
            size: fitText(m.text, "body", 760, 560, 84),
            ...box([90, 800, 900, 700]),
          },
        ],
        "cut",
      );
    } else {
      page("verdict", paper(), [
        tag("THE VERDICT"),
        words(
          m.question || "What do the girls say?",
          "display",
          [90, 280, 900, 480],
          150,
          "ink",
          { animation: "rise" },
        ),
        {
          ...rest,
          type: "poll",
          options: m.options.filter(Boolean).map((text, i) => ({
            id: "option-" + (i + 1),
            label: text,
          })),
          ...box([90, 830, 900, 740]),
        },
      ]);
    }
  }

  page(
    "closing",
    theme.covers[0],
    [
      words(theme.closingTitle, "display", [90, 480, 900, 260], 220, theme.covers[1], {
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

  return slides;
}

/** Turn a gistboard into a story. The same board gives the same story. */
export function generateStory(input: {
  id: string;
  title: string;
  brief: SpillBoard | SpillBrief;
}): StoryDocument {
  const slides = boardSlides(input.title, input.brief);
  return readStory({
    id: input.id,
    schemaVersion: storyVersion,
    title: input.title,
    template: input.brief.template,
    cover: { slideId: slides[0].id },
    settings: { motion: "full" },
    slides,
  });
}

/** A cover and one empty slide, for starting without the gistboard. */
export function blankStory(input: {
  id: string;
  title: string;
  template: SpillBoard["template"];
}): StoryDocument {
  const story = generateStory({
    ...input,
    brief: { template: input.template, moments: [] },
  });
  return {
    ...story,
    slides: [
      story.slides[0],
      {
        id: "slide-2",
        type: "context",
        background: themes[input.template].pages[0],
        elements: [],
        transition: "slide",
        duration: 6000,
        advance: "tap",
      },
    ],
  };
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
