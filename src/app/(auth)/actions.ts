"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { saveSession } from "@workos-inc/authkit-nextjs";
import { z } from "zod";
import {
  accounts,
  appUrl,
  clearVerification,
  clientId,
  heldVerification,
  holdForVerification,
  readFailure,
  sendCode,
  visitor,
} from "@/lib/auth-flow";
import { changedEmail, resetEmail, sendEmail } from "@/lib/email";

export type AuthState = { error?: string; notice?: string; email?: string };

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const newPassword = z.string().min(10).max(128);
// One reset email a minute per address, on each server instance.
const recentResets = new Map<string, number>();
const taken = "That email already has an account. Sign in instead.";
const shortPassword = "Use a password with at least 10 characters.";

function explain(error: unknown) {
  const { status, codes } = readFailure(error);
  const has = (part: string) => codes.some((code) => code.includes(part));
  if (status === 429 || has("rate_limit"))
    return "Too many attempts. Wait a minute, then try again.";
  if (has("email_not_available") || has("already_exists")) return taken;
  if (has("password_reset"))
    return "That reset link has expired or was already used. Ask for a new one.";
  if (has("password_strength") || has("password_too") || has("pwned"))
    return "That password is too easy to guess. Try a longer, more unusual one.";
  if (has("mfa_") || has("radar_") || has("sso_") || has("organization_"))
    return "This account needs an extra security step that isn’t supported here yet.";
  if (has("email_verification") || has("one_time_code") || has("code_"))
    return "That code didn’t work. Check it or ask for a new one.";
  if (
    has("invalid_credentials") ||
    has("user_not_found") ||
    has("invalid_grant")
  )
    return "That email and password don’t match.";
  console.error("Account request failed", { status, codes });
  return "Something isn’t adding up. Try again in a moment.";
}

async function authenticate(address: string, password: string) {
  let next = "/desk";
  try {
    const session = await accounts().authenticateWithPassword({
      clientId,
      email: address,
      password,
      ...(await visitor()),
    });
    await saveSession(session, appUrl);
  } catch (error) {
    if (!(await holdForVerification(error, address)))
      return { error: explain(error), email: address };
    next = "/verify";
  }
  redirect(next);
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const address = email.safeParse(form.get("email"));
  const password = z.string().min(1).max(128).safeParse(form.get("password"));
  if (!address.success || !password.success)
    return {
      error: "Enter your email and password.",
      email: address.data,
    };
  return authenticate(address.data, password.data);
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const address = email.safeParse(form.get("email"));
  if (!address.success) return { error: "Enter a valid email address." };
  const password = newPassword.safeParse(form.get("password"));
  if (!password.success) return { error: shortPassword, email: address.data };
  try {
    await accounts().createUser({
      email: address.data,
      password: password.data,
      ...(await visitor()),
    });
  } catch (error) {
    const message = explain(error);
    if (message !== taken) return { error: message, email: address.data };
    // Someone who never got their code signs up again. The right password
    // picks up where they stopped. Anything else gets the usual answer.
    await authenticate(address.data, password.data);
    return { error: taken, email: address.data };
  }
  return authenticate(address.data, password.data);
}

export async function verifyEmail(
  _: AuthState,
  form: FormData,
): Promise<AuthState> {
  const held = await heldVerification();
  if (!held) redirect("/sign-in?notice=expired");
  if (form.get("intent") === "resend") {
    return held.id && (await sendCode(held.id))
      ? { notice: "Sent. Check your inbox and spam folder." }
      : { error: "Couldn’t send the code. Try again in a minute." };
  }
  const code = z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6}$/))
    .safeParse(form.get("code"));
  if (!code.success) return { error: "Enter the 6-digit code." };
  try {
    const session = await accounts().authenticateWithEmailVerification({
      clientId,
      code: code.data,
      pendingAuthenticationToken: held.token,
      ...(await visitor()),
    });
    await saveSession(session, appUrl);
  } catch (error) {
    return { error: explain(error) };
  }
  await clearVerification();
  redirect("/desk");
}

export async function requestReset(
  _: AuthState,
  form: FormData,
): Promise<AuthState> {
  const address = email.safeParse(form.get("email"));
  if (!address.success) return { error: "Enter a valid email address." };
  // Runs after the reply, so neither its content nor its timing shows whether
  // the account exists.
  after(async () => {
    const now = Date.now();
    for (const [key, time] of recentResets)
      if (now - time > 60000) recentResets.delete(key);
    if (recentResets.has(address.data)) return;
    recentResets.set(address.data, now);
    try {
      const reset = await accounts().createPasswordReset({
        email: address.data,
      });
      const url = new URL("/reset-password", appUrl);
      url.searchParams.set("token", reset.passwordResetToken);
      await sendEmail(reset.email, resetEmail(url.href), {
        origin: appUrl,
        once: "reset/" + reset.id,
      });
    } catch (error) {
      const { status, codes } = readFailure(error);
      if (status !== 404)
        console.error("Password reset failed", { status, codes });
    }
  });
  return {
    notice:
      "If that email has an account, a reset link is on its way. Check your spam folder too.",
  };
}

export async function resetPassword(
  _: AuthState,
  form: FormData,
): Promise<AuthState> {
  const token = z.string().min(1).max(500).safeParse(form.get("token"));
  if (!token.success)
    return { error: "That reset link is incomplete. Ask for a new one." };
  const password = newPassword.safeParse(form.get("password"));
  if (!password.success) return { error: shortPassword };
  try {
    const { user } = await accounts().resetPassword({
      token: token.data,
      newPassword: password.data,
    });
    after(() =>
      sendEmail(
        user.email,
        changedEmail(new URL("/forgot-password", appUrl).href),
        { origin: appUrl, once: "changed/" + token.data },
      ),
    );
  } catch (error) {
    const known = readFailure(error).status === 404;
    return {
      error: known
        ? "That reset link has expired or was already used. Ask for a new one."
        : explain(error),
    };
  }
  redirect("/sign-in?notice=reset");
}
