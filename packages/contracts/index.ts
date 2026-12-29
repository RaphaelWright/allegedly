import { z } from "zod";
import { readBoard, spillBoard, spillBrief } from "./spill.js";
import { aesthetics } from "./story.js";

export * from "./story.js";
export * from "./spill.js";
export * from "./templates.js";
export * from "./edit.js";
export * from "./draw.js";
export * from "./cases.js";
export * from "./moderation.js";

export const profileInput = z.strictObject({
  displayName: z.string().trim().min(1).max(60),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/),
  aesthetic: z.enum(aesthetics),
  /** Aged 18 or over, and accepts the terms. */
  agreed: z.literal(true),
});
export const profile = z.object({
  displayName: z.string().nullable(),
  username: z.string().nullable(),
  aesthetic: z.string().nullable(),
  /** Changes with the picture. Null without one. */
  avatar: z.string().nullable().default(null),
});
/** Cropped small on the device, then checked again by the API. */
export const avatarInput = z.strictObject({
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  image: z.base64().min(1).max(700_000),
});
export type AvatarInput = z.infer<typeof avatarInput>;
/** Typed out by hand before an account is deleted. */
export const closeAccountInput = z.strictObject({
  username: z.string().trim().toLowerCase().max(60),
});
export const draftInput = z.strictObject({
  title: z.string().trim().min(1).max(120),
});
/** With a template, the draft skips the gistboard and starts with blank slides. */
export const newDraftInput = draftInput.extend({
  template: z.enum(aesthetics).optional(),
  outline: z.enum(aesthetics).optional(),
}).refine((draft) => !(draft.template && draft.outline), "Choose one starting format.");
export const draft = z.object({
  id: z.uuid(),
  title: z.string(),
  slideCount: z.number().int(),
  updatedAt: z.iso.datetime(),
  published: z.boolean(),
  /** Guests waiting to be let in, across its working links. */
  waiting: z.number().int().default(0),
  /** Removed by Allegedly. Its links are dead and it cannot be published. */
  takenDown: z.boolean().default(false),
});
// Writes name the revision they were based on, so a stale tab cannot overwrite
// newer work.
const revision = z.number().int().min(1);
export const briefInput = z.strictObject({
  revision,
  brief: z.union([spillBoard, spillBrief]).transform(readBoard),
});
export const generateInput = z.strictObject({ revision });
export const documentInput = z.strictObject({
  revision,
  document: z.unknown(),
});
export const savedDraft = z.object({ revision });
// The document is validated by readStory, which upgrades older versions first.
export const draftDetail = z.object({
  id: z.uuid(),
  title: z.string(),
  revision,
  brief: z.unknown().transform((saved) => (saved ? readBoard(saved) : null)),
  // Slides were changed by hand, so rebuilding them would lose work.
  edited: z.boolean(),
  document: z.unknown(),
});

export const imageMime = z.enum(["image/jpeg", "image/png", "image/webp"]);
/** Browsers convert recordings to this before uploading. Times are seconds. */
export const voice = {
  mime: "audio/wav",
  rate: 16000,
  shortest: 0.5,
  longest: 120,
} as const;
export const receiptInput = z.strictObject({
  label: z.string().trim().min(1).max(100),
  mime: z.enum([...imageMime.options, voice.mime]),
  bytes: z
    .number()
    .int()
    .min(1)
    .max(8 * 1024 * 1024),
});
export const receipt = z.object({
  id: z.uuid(),
  label: z.string(),
  kind: z.enum(["image", "voice"]),
  bytes: z.number().int(),
  createdAt: z.iso.datetime(),
});
export const uploadTicket = z.object({ id: z.uuid(), url: z.url() });
/** version names the exact file, so marks never land on a different one. */
export const readTicket = z.object({ url: z.url(), version: z.string() });

const share = z.number().min(0).max(1);
/** A rectangle as fractions of the image, so it fits any display size. */
export const area = z
  .strictObject({ x: share, y: share, width: share, height: share })
  .refine(
    (a) => a.x + a.width < 1.000001 && a.y + a.height < 1.000001,
    "Keep the area inside the image.",
  );
export type Area = z.infer<typeof area>;
export const maxCovers = 60;
/** Permanent changes to a receipt. Covers are placed before cropping. */
export const receiptEdit = z
  .strictObject({
    version: z.string().min(1).max(100),
    covers: z.array(area).max(maxCovers),
    crop: area.nullable(),
  })
  .refine((e) => e.crop || e.covers.length, "Mark something first.");
export type ReceiptEdit = z.infer<typeof receiptEdit>;
export const editedReceipt = z.object({
  width: z.number().int(),
  height: z.number().int(),
  /** False while storage still has to confirm deleting the old file. */
  originalDeleted: z.boolean(),
});

export const publishInput = z.strictObject({ revision });
export const pin = z.string().regex(/^[0-9]{4,8}$/);
export const linkInput = z.strictObject({
  label: z.string().trim().min(1).max(60),
  pin: pin.nullable(),
  days: z.union([z.literal(1), z.literal(7), z.literal(30)]).nullable(),
  /** New guests give a name and wait for the creator. */
  approval: z.boolean().default(false),
  reactions: z.boolean().default(true),
  comments: z.boolean().default(true),
  /** Marks each guest's copy with their name and code. */
  watermark: z.boolean().default(true),
});
/** What can still change after a link is sent. */
export const linkSettings = z
  .strictObject({
    approval: z.boolean(),
    reactions: z.boolean(),
    comments: z.boolean(),
    watermark: z.boolean(),
  })
  .partial();
export const guestInput = z.strictObject({ status: z.enum(["in", "removed"]) });
export const linkGuest = z.object({
  id: z.uuid(),
  /** Chosen by the guest and never checked. */
  name: z.string().nullable(),
  status: z.enum(["in", "waiting", "removed"]),
  comments: z.number().int(),
  joinedAt: z.iso.datetime(),
});
export const shareLink = z.object({
  id: z.uuid(),
  label: z.string(),
  hasPin: z.boolean(),
  status: z.enum(["on", "off", "expired"]),
  expiresAt: z.iso.datetime().nullable(),
  approval: z.boolean().default(false),
  reactions: z.boolean().default(true),
  comments: z.boolean().default(true),
  watermark: z.boolean().default(false),
  /** The newest guests. guestCount includes any left out. */
  guests: z.array(linkGuest).default([]),
  guestCount: z.number().int().default(0),
});
export const sharing = z.object({
  title: z.string(),
  revision,
  built: z.boolean(),
  publishedAt: z.iso.datetime().nullable(),
  // The draft's slides differ from the published ones.
  changed: z.boolean(),
  /** What the creator is told when Allegedly takes the story down. */
  takenDown: z.object({ message: z.string() }).nullable().default(null),
  links: z.array(shareLink),
});
// Link and guest tokens are 32 random bytes in base64url.
export const secretToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const newLink = z.object({ id: z.uuid(), token: secretToken });
export const guestInvitation = z.object({
  needsPin: z.boolean(),
  needsName: z.boolean().default(false),
  /** Said before the story opens, so nobody is marked without knowing. */
  watermark: z.boolean().default(false),
  state: z.enum(["new", "in", "waiting", "removed"]).default("new"),
});
const guestName = z.string().trim().min(1).max(30);
export const guestEntry = z.strictObject({
  pin: pin.nullable(),
  name: guestName.nullable().default(null),
});
/** Why a known guest is refused. Sent with a 403. */
export const guestRefusal = z.object({
  reason: z.enum(["waiting", "removed", "closed"]),
});
/** Sent with a 429 for going too fast. A locked PIN is a 429 without it. */
export const slowRefusal = z.object({ reason: z.literal("slow") });
export const guestTicket = z.object({
  session: secretToken,
  expiresAt: z.iso.datetime(),
});

export const stickers = [
  "GIRL???",
  "THE AUDACITY",
  "STAND UP!",
  "I KNEW IT",
  "FREE MY GIRL",
  "HERH!",
  "EI???",
  "CONTINUE PLEASE",
  "WE NEED A MEETING",
] as const;
const sticker = z.enum(stickers);
// Guests answer the version they are looking at. Slide IDs can mean something
// else after a republish.
const version = z.number().int().min(1);
export const voteInput = z.strictObject({
  version,
  poll: z.string().max(64),
  option: z.string().max(64),
});
export const reactionInput = z.strictObject({
  version,
  slide: z.string().max(64),
  sticker,
  on: z.boolean(),
});
const commentText = z.string().trim().min(1).max(300);
export const commentInput = z.strictObject({
  name: guestName,
  text: commentText,
  /** The comment being answered. Replies cannot be answered themselves. */
  replyTo: z.uuid().nullish(),
});
export const replyInput = z.strictObject({ text: commentText });
const tally = z.record(z.string(), z.number().int());
export const social = z.object({
  /** What the creator allows on this link. */
  can: z
    .object({ react: z.boolean(), comment: z.boolean() })
    .default({ react: true, comment: true }),
  name: z.string().nullable(),
  /** By poll element ID. Counts stay hidden until this guest has voted. */
  polls: z.record(z.string(), z.object({ choice: z.string(), counts: tally })),
  /** By slide ID. */
  reactions: z.record(
    z.string(),
    z.object({ mine: z.array(sticker), counts: tally }),
  ),
  comments: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      text: z.string(),
      mine: z.boolean(),
      replies: z
        .array(
          z.object({
            id: z.uuid(),
            name: z.string(),
            text: z.string(),
            mine: z.boolean(),
            /** Written by whoever made the story. Guests cannot set this. */
            creator: z.boolean(),
          }),
        )
        .default([]),
    }),
  ),
});
export type Social = z.infer<typeof social>;
/** What is written across this guest's copy. Null when the link has it off. */
const watermark = z
  .object({ name: z.string().nullable(), code: z.string() })
  .nullable()
  .default(null);
export type Watermark = z.infer<typeof watermark>;
export const guestStory = z.object({
  version,
  document: z.unknown(),
  social,
  watermark,
  /** The slide to pick up from, or null for the beginning. */
  resume: z.string().nullable().default(null),
  /** On a signed-in friend's Desk. */
  kept: z.boolean().default(false),
});
/** What a ping tells an open story to fetch again. */
export const guestSocial = z.object({ version, social, watermark });
/** A pass for one live connection. */
export const liveTicket = z.object({ url: z.url(), ticket: secretToken });
/** The slide on screen, or null at the end. */
export const progressInput = z.strictObject({
  version,
  slide: z.string().max(64).nullable(),
});
export const sharedGist = z.object({
  id: z.uuid(),
  title: z.string(),
  slides: z.number().int(),
  /** Where they stopped, counted from 1. */
  step: z.number().int().nullable(),
  finished: z.boolean(),
});
export type SharedGist = z.infer<typeof sharedGist>;
/** What is new on a creator's gists, one entry each. */
export const inbox = z.object({
  /** Sent back when marking as read, so later answers stay unread. */
  asOf: z.iso.datetime(),
  items: z.array(
    z.object({
      gist: z.uuid(),
      title: z.string(),
      /** New since the creator last looked. */
      comments: z.number().int(),
      votes: z.number().int(),
      reactions: z.number().int(),
      /** Guests to let in. Reading does not clear these. */
      waiting: z.number().int(),
      latest: z.object({ name: z.string(), text: z.string() }).nullable(),
      at: z.iso.datetime(),
    }),
  ),
});
export type Inbox = z.infer<typeof inbox>;
export const seenInput = z.strictObject({
  /** null means every gist. */
  gist: z.uuid().nullable(),
  asOf: z.iso.datetime(),
});
export const responses = z.object({
  asOf: z.iso.datetime().optional(),
  title: z.string(),
  published: z.boolean(),
  polls: z.array(
    z.object({
      question: z.string(),
      options: z.array(z.object({ label: z.string(), votes: z.number() })),
    }),
  ),
  reactions: z.array(z.object({ slide: z.number(), counts: tally })),
  comments: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      text: z.string(),
      link: z.string(),
      guest: z.uuid().optional(),
      createdAt: z.iso.datetime(),
      /** The link still works and allows comments, so a reply gets read. */
      canReply: z.boolean().default(false),
      replies: z
        .array(
          z.object({
            id: z.uuid(),
            name: z.string(),
            text: z.string(),
            /** Null for the creator's own. */
            guest: z.uuid().nullable(),
          }),
        )
        .default([]),
    }),
  ),
});
/** One browser's address for push notifications, as the browser hands it over. */
export const pushInput = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
    auth: z.string().regex(/^[\w-]{22}(==)?$/),
  }),
});
export const pushGone = z.object({ endpoint: z.string().max(2000) });
/** Null while the server has no keys, which hides notifications. */
export const pushKey = z.object({ key: z.string().nullable() });
