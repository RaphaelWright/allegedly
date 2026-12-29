import { z } from "zod";

/** Why a story is reported. The labels follow the list in /terms. */
export const reportReasons = {
  harassment: "It harasses, threatens or stalks someone",
  intimate: "It shares intimate pictures or recordings without consent",
  minor: "It sexualises someone under 18",
  private: "It shares private details, such as an address or phone number",
  false: "It states something false as fact",
  hate: "It attacks people for who they are",
  impersonation: "It pretends to be someone else",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof reportReasons;
/** These jump the queue. */
export const urgentReasons: ReportReason[] = ["minor", "intimate"];
const reasons = Object.keys(reportReasons) as [ReportReason, ...ReportReason[]];

export const reportInput = z.strictObject({
  reason: z.enum(reasons),
  details: z.string().trim().max(2000).default(""),
  aboutMe: z.boolean().default(false),
  /** Only for a reply. Erased when the report is closed. */
  email: z.email().max(254).nullable().default(null),
});
export const filedReport = z.object({
  id: z.uuid(),
  /** False once a story has so many that another email says nothing new. */
  email: z.boolean().default(true),
});

/**
 * The code marked across a guest's copy of a story. It is the start of their
 * session ID, which opens nothing by itself.
 */
export const guestCode = (session: string) =>
  (session.slice(0, 4) + "-" + session.slice(4, 8)).toUpperCase();
/** The reason stored for a leak. Guests cannot pick it when they report. */
export const leakReason = "leak";
/** A creator says a guest passed on a copy of their story. */
export const leakInput = z.strictObject({
  /** A link, or where they saw it in their own words. */
  place: z.string().trim().min(1).max(500),
  /** Read off the copy. Spaces, dashes and small letters are fine. */
  code: z
    .string()
    .max(40)
    .transform((typed) => typed.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase())
    .pipe(z.string().regex(/^[0-9A-F]{8}$/))
    .nullable()
    .default(null),
  details: z.string().trim().max(2000).default(""),
  /** Only for a reply. Erased when the report is closed. */
  email: z.email().max(254).nullable().default(null),
});
export const filedLeak = z.object({
  id: z.uuid(),
  /** Whose copy the code belongs to. Null when it matches nobody. */
  guest: z.object({ name: z.string().nullable() }).nullable(),
});

/** Sent with a 403 on every signed-in route while an account is suspended. */
export const suspendedRefusal = z.object({ reason: z.literal("suspended") });
export const standing = z.object({
  suspended: z.boolean(),
  /** What the person is told. */
  message: z.string().nullable(),
  /** Typed out to delete the account, which stays possible. */
  username: z.string().nullable(),
});

const report = z.uuid().nullable().default(null);
/** The message is shown to the person whose story or account this is. */
export const noticeInput = z.strictObject({
  message: z.string().trim().min(1).max(500),
  report,
});
/** Undoing something. The note stays in the admin log. */
export const noteInput = z.strictObject({
  note: z.string().trim().min(1).max(500),
});
/** The only reasons /privacy allows for opening someone's story. */
export const openStoryInput = z.strictObject({
  why: z.enum(["report", "support", "legal"]),
  note: z.string().trim().min(1).max(500),
  report,
});
/** The token from a private link, or a story ID. */
export const findStoryInput = z.strictObject({
  story: z.union([z.uuid(), z.string().regex(/^[A-Za-z0-9_-]{43}$/)]),
});
export const closeReportInput = z.strictObject({
  outcome: z.enum(["acted", "dismissed"]),
  note: z.string().trim().min(1).max(500),
});
