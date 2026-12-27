import { z } from "zod";
import { readBoard, spillBoard, spillBrief } from "./spill.js";
import { aesthetics } from "./story.js";

export * from "./story.js";
export * from "./spill.js";
export * from "./edit.js";

export const profileInput = z.strictObject({
  displayName: z.string().trim().min(1).max(60),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/),
  aesthetic: z.enum(aesthetics),
});
export const profile = z.object({
  displayName: z.string().nullable(),
  username: z.string().nullable(),
  aesthetic: z.string().nullable(),
});
export const draftInput = z.strictObject({
  title: z.string().trim().min(1).max(120),
});
export const draft = z.object({
  id: z.uuid(),
  title: z.string(),
  slideCount: z.number().int(),
  updatedAt: z.iso.datetime(),
  published: z.boolean(),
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
});
export const shareLink = z.object({
  id: z.uuid(),
  label: z.string(),
  hasPin: z.boolean(),
  status: z.enum(["on", "off", "expired"]),
  expiresAt: z.iso.datetime().nullable(),
});
export const sharing = z.object({
  title: z.string(),
  revision,
  built: z.boolean(),
  publishedAt: z.iso.datetime().nullable(),
  // The draft's slides differ from the published ones.
  changed: z.boolean(),
  links: z.array(shareLink),
});
// Link and guest tokens are 32 random bytes in base64url.
export const secretToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const newLink = z.object({ id: z.uuid(), token: secretToken });
export const guestInvitation = z.object({ needsPin: z.boolean() });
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
export const commentInput = z.strictObject({
  name: z.string().trim().min(1).max(30),
  text: z.string().trim().min(1).max(300),
});
const tally = z.record(z.string(), z.number().int());
export const social = z.object({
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
    }),
  ),
});
export type Social = z.infer<typeof social>;
export const guestStory = z.object({
  version,
  document: z.unknown(),
  social,
});
export const responses = z.object({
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
      createdAt: z.iso.datetime(),
    }),
  ),
});
