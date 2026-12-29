import { z } from "zod";
import {
  maxMoments,
  momentReady,
  type Moment,
  type SpillBoard,
} from "./spill.js";
import { aesthetics } from "./story.js";

/** The corkboard, in its own units. It grows downwards as clues are added. */
export const corkboard = {
  width: 1080,
  height: 4000,
  card: { width: 164, height: 176 },
} as const;
export const caseLimits = {
  cases: 50,
  members: 12,
  clues: 100,
  strings: 200,
  /** Older chat messages are deleted. */
  messages: 300,
  inviteDays: 7,
} as const;

export const clueKinds = ["note", "image", "voice", "person"] as const;
/** How far to trust a clue. A hunch never passes for a fact. */
export const sureness = ["seen", "heard", "hunch"] as const;
export const sureLabels: Record<(typeof sureness)[number], string> = {
  seen: "Saw it myself",
  heard: "Heard it",
  hunch: "Just a hunch",
};

/** A day, or a day and time, as the person wrote it. It has no time zone. */
export const happened = z.union([
  z.iso.date(),
  z.iso.datetime({ local: true, precision: -1 }).length(16),
]);
const place = {
  x: z
    .number()
    .int()
    .min(0)
    .max(corkboard.width - corkboard.card.width),
  y: z
    .number()
    .int()
    .min(0)
    .max(corkboard.height - corkboard.card.height),
};
export const placeInput = z.strictObject(place);
const about = {
  sure: z.enum(sureness).default("seen"),
  happened: happened.nullable().default(null),
};
/** What a clue says. Limits match the gistboard, so every clue fits a slide. */
export const clueContent = z.discriminatedUnion("kind", [
  z.strictObject({
    ...about,
    kind: z.literal("note"),
    text: z.string().trim().min(1).max(500),
  }),
  z.strictObject({
    ...about,
    kind: z.literal("image"),
    assetId: z.uuid(),
    text: z.string().trim().max(120).default(""),
  }),
  z.strictObject({
    ...about,
    kind: z.literal("voice"),
    assetId: z.uuid(),
    text: z.string().trim().max(60).default(""),
  }),
  z.strictObject({
    ...about,
    kind: z.literal("person"),
    name: z.string().trim().min(1).max(40),
    text: z.string().trim().max(60).default(""),
  }),
]);
export type ClueContent = z.infer<typeof clueContent>;
export const clueInput = z.strictObject({ clue: clueContent, ...place });
/** The kind and file of a clue never change. */
export const clueEdit = z
  .strictObject({
    name: z.string(),
    text: z.string(),
    sure: z.enum(sureness),
    happened: happened.nullable(),
  })
  .partial();
export const stringInput = z
  .strictObject({
    from: z.uuid(),
    to: z.uuid(),
    label: z.string().trim().max(80).default(""),
  })
  .refine((s) => s.from !== s.to, "A clue cannot connect to itself.");
export const messageInput = z.strictObject({
  text: z.string().trim().min(1).max(500),
});
export const caseInput = z.strictObject({
  title: z.string().trim().min(1).max(120),
});

export const clue = z.object({
  id: z.uuid(),
  kind: z.enum(clueKinds),
  name: z.string(),
  text: z.string(),
  assetId: z.uuid().nullable(),
  /** Changes when the picture is cropped or covered. */
  file: z.string().nullable(),
  sure: z.enum(sureness),
  happened: happened.nullable(),
  x: z.number().int(),
  y: z.number().int(),
  by: z.string(),
  mine: z.boolean(),
});
export type Clue = z.infer<typeof clue>;
/** A clue as someone with a view-only link gets it, without who pinned it. */
export const viewedClue = clue.omit({ by: true, mine: true });
export type ViewedClue = z.infer<typeof viewedClue>;
export const caseString = z.object({
  id: z.uuid(),
  from: z.uuid(),
  to: z.uuid(),
  label: z.string(),
});
export type CaseString = z.infer<typeof caseString>;
/** The board for anyone with a view-only link. No names and no chat. */
export const viewedBoard = z.object({
  title: z.string(),
  clues: z.array(viewedClue),
  strings: z.array(caseString),
});
export type ViewedBoard = z.infer<typeof viewedBoard>;
export const caseBoard = z.object({
  id: z.uuid(),
  title: z.string(),
  /** Opened the case. Runs the squad and turns it into a gist. */
  lead: z.boolean(),
  /** Until when the current invite works, for the lead only. */
  inviteUntil: z.iso.datetime().nullable(),
  /** A view-only link is on. The whole squad is told. */
  viewing: z.boolean().default(false),
  /** Times that link was opened, for the lead only. */
  views: z.number().int().nullable().default(null),
  members: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      lead: z.boolean(),
      me: z.boolean(),
    }),
  ),
  clues: z.array(clue),
  strings: z.array(caseString),
  messages: z.array(
    z.object({
      id: z.uuid(),
      by: z.string(),
      mine: z.boolean(),
      text: z.string(),
      at: z.iso.datetime(),
    }),
  ),
});
export type CaseBoard = z.infer<typeof caseBoard>;
export const caseListing = z.object({
  id: z.uuid(),
  title: z.string(),
  lead: z.boolean(),
  members: z.number().int(),
  clues: z.number().int(),
  /** Clues and messages from others since this person last looked. */
  news: z.number().int(),
});
export type CaseListing = z.infer<typeof caseListing>;
/** What a signed-in person sees before they join. */
export const caseInvite = z.object({
  id: z.uuid(),
  title: z.string(),
  lead: z.string(),
  joined: z.boolean(),
});
export const caseStoryInput = z.strictObject({
  template: z.enum(aesthetics),
  clues: z
    .array(z.uuid())
    .min(1)
    .max(caseLimits.clues)
    .refine((ids) => new Set(ids).size === ids.length, "Use each clue once."),
});

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** "12 Mar 2026, 21:40". The same on the server and on every phone. */
export function happenedLabel(when: string) {
  const [day, time] = when.split("T");
  const [year, month, date] = day.split("-").map(Number);
  return (
    date + " " + months[month - 1] + " " + year + (time ? ", " + time : "")
  );
}
export const clueTitle = (c: Pick<Clue, "kind" | "name" | "text">) =>
  c.kind === "person"
    ? c.name
    : c.text || (c.kind === "image" ? "Picture" : "Voice note");

/** Oldest first. Clues without a date keep their order at the end. */
export const byTime = <T extends Pick<Clue, "happened">>(clues: T[]) =>
  [...clues].sort((a, b) =>
    a.happened && b.happened
      ? a.happened.localeCompare(b.happened)
      : Number(!a.happened) - Number(!b.happened),
  );

const short = (text: string) =>
  text.length > 60 ? text.slice(0, 59).trimEnd() + "…" : text;

/**
 * Turn chosen clues into a gistboard: the people first, then everything in the
 * order it happened, each string after the later of its two clues, and a vote.
 */
export function caseMoments(
  clues: Clue[],
  strings: CaseString[],
): SpillBoard["moments"] {
  const moments: Moment[] = [];
  const people = clues.filter((c) => c.kind === "person");
  for (let i = 0; i < people.length; i += 6)
    moments.push({
      id: "cast-" + (i / 6 + 1),
      when: "",
      type: "cast",
      people: people
        .slice(i, i + 6)
        .map(({ name, text }) => ({ name, role: text })),
    });
  const order = [
    ...people,
    ...byTime(clues.filter((c) => c.kind !== "person")),
  ];
  const at = new Map(order.map((c, i) => [c.id, i]));
  order.forEach((c, i) => {
    const when = [
      c.happened && happenedLabel(c.happened),
      c.sure !== "seen" && sureLabels[c.sure],
    ]
      .filter(Boolean)
      .join(" · ");
    const point = { id: "clue-" + c.id, when };
    if (c.kind === "note")
      moments.push({ ...point, type: "text", text: c.text });
    if (c.kind === "image" && c.assetId)
      moments.push({
        ...point,
        type: "image",
        assetId: c.assetId,
        caption: c.text,
      });
    if (c.kind === "voice" && c.assetId)
      moments.push({
        ...point,
        type: "voice",
        assetId: c.assetId,
        title: c.text,
        transcript: "",
      });
    for (const s of strings) {
      const [from, to] = [at.get(s.from), at.get(s.to)];
      // Without a label there is nothing to say about it.
      if (!s.label || from === undefined || to === undefined) continue;
      if (Math.max(from, to) !== i) continue;
      const [first, second] = [order[Math.min(from, to)], c].map((end) =>
        short(clueTitle(end)),
      );
      moments.push({
        id: "string-" + s.id,
        when: "Connecting the dots",
        type: "text",
        text: "“" + first + "” and “" + second + "”: " + s.label,
      });
    }
  });
  moments.push({
    id: "verdict",
    when: "",
    type: "poll",
    question: "So, what do we think?",
    options: [
      "Something isn’t adding up.",
      "There’s an innocent explanation.",
      "We need more evidence.",
    ],
  });
  return moments.filter(momentReady);
}
export const tooLongForGist = (moments: SpillBoard["moments"]) =>
  moments.length > maxMoments;
