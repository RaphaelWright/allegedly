import { z } from "zod";
import { spillBrief } from "./spill.js";
import { aesthetics } from "./story.js";

export * from "./story.js";
export * from "./spill.js";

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
export const briefInput = z.strictObject({ revision, brief: spillBrief });
export const generateInput = z.strictObject({ revision });
export const savedDraft = z.object({ revision });
// The document is validated by readStory, which upgrades older versions first.
export const draftDetail = z.object({
  id: z.uuid(),
  title: z.string(),
  revision,
  brief: spillBrief.nullable(),
  document: z.unknown(),
});

export const imageMime = z.enum(["image/jpeg", "image/png", "image/webp"]);
export const receiptInput = z.strictObject({
  label: z.string().trim().min(1).max(100),
  mime: imageMime,
  bytes: z
    .number()
    .int()
    .min(1)
    .max(8 * 1024 * 1024),
});
export const receipt = z.object({
  id: z.uuid(),
  label: z.string(),
  bytes: z.number().int(),
  createdAt: z.iso.datetime(),
});
export const uploadTicket = z.object({ id: z.uuid(), url: z.url() });
export const readTicket = z.object({ url: z.url() });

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
