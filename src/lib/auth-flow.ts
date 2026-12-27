import "server-only";
import { cookies, headers } from "next/headers";
import { getWorkOS } from "@workos-inc/authkit-nextjs";
import { z } from "zod";
import { sendEmail, verificationEmail } from "./email";

export const clientId = process.env.WORKOS_CLIENT_ID ?? "";
/** Our browser-facing origin. AuthKit uses it to mark the cookie Secure. */
export const appUrl = process.env.NEXT_PUBLIC_WORKOS_REDIRECT_URI ?? "";
export const accounts = () => getWorkOS().userManagement;

/** Lets WorkOS rate-limit and flag suspicious attempts by visitor. */
export async function visitor() {
  const list = await headers();
  return {
    ipAddress: list.get("x-forwarded-for")?.split(",")[0].trim() || undefined,
    userAgent: list.get("user-agent") ?? undefined,
  };
}

// The SDK throws several classes. Only these fields matter here, and none of
// them should be logged because they can hold tokens and email addresses.
const failure = z.object({
  status: z.number().optional().catch(undefined),
  code: z.string().optional().catch(undefined),
  error: z.string().optional().catch(undefined),
  errors: z.array(z.object({ code: z.string() }).catch({ code: "" })).catch([]),
  rawData: z
    .object({
      code: z.string().optional(),
      email: z.string().optional(),
      pending_authentication_token: z.string().optional(),
      email_verification_id: z.string().optional(),
    })
    .catch({}),
});
export function readFailure(error: unknown) {
  const parsed = failure.safeParse(error);
  if (!parsed.success) return { status: undefined, codes: [], raw: {} };
  const { status, code, error: name, errors, rawData } = parsed.data;
  return {
    status,
    raw: rawData,
    codes: [code, name, rawData.code, ...errors.map((e) => e.code)].filter(
      (c): c is string => Boolean(c),
    ),
  };
}

const cookieName = "allegedly-verify";
const pending = z.object({
  token: z.string(),
  id: z.string().optional(),
  email: z.string(),
  sent: z.boolean(),
});
/** Email the current code. Repeats within the same minute send nothing new. */
export async function sendCode(id: string) {
  try {
    const { code, email } = await accounts().getEmailVerification(id);
    return await sendEmail(email, verificationEmail(code), {
      origin: appUrl,
      once: "verify/" + id + "/" + Math.floor(Date.now() / 60000),
    });
  } catch (error) {
    const { status, codes } = readFailure(error);
    console.error("Verification code unavailable", { status, codes });
    return false;
  }
}
/** Remember an unverified sign-in, out of reach of page scripts. */
export async function holdForVerification(error: unknown, email = "") {
  const { codes, raw } = readFailure(error);
  if (
    !codes.includes("email_verification_required") ||
    !raw.pending_authentication_token
  )
    return false;
  const id = raw.email_verification_id;
  const sent = id ? await sendCode(id) : false;
  (await cookies()).set(
    cookieName,
    JSON.stringify({
      token: raw.pending_authentication_token,
      id,
      email: raw.email ?? email,
      sent,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: appUrl.startsWith("https:"),
      maxAge: 600,
      path: "/",
    },
  );
  return true;
}
export async function heldVerification() {
  const value = (await cookies()).get(cookieName)?.value;
  if (!value) return null;
  try {
    return pending.parse(JSON.parse(value));
  } catch {
    return null;
  }
}
export async function clearVerification() {
  (await cookies()).delete(cookieName);
}

/**
 * Delete someone's WorkOS identity and clear their cookie. False if WorkOS
 * refused, in which case signing in again brings them back to finish.
 */
export async function endSignIn(userId: string) {
  let gone = false;
  for (let attempt = 0; attempt < 3 && !gone; attempt++)
    try {
      await accounts().deleteUser(userId);
      gone = true;
    } catch (error) {
      const { status, codes } = readFailure(error);
      gone = status === 404;
      if (!gone) console.error("Sign-in removal failed", { status, codes });
    }
  (await cookies()).delete(process.env.WORKOS_COOKIE_NAME || "wos-session");
  return gone;
}
export const goodbye = (finished: boolean) =>
  "/goodbye" + (finished ? "" : "?left=sign-in");
