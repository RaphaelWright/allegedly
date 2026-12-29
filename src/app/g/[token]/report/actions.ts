"use server";
import { filedReport, reportInput, reportReasons } from "@allegedly/contracts";
import { legal } from "@/app/(legal)/legal";
import { reportEmail, sendEmail } from "@/lib/email";
import { guestApi } from "@/lib/guest";

export type Reported = { done?: boolean; error?: string };
const errors: Record<number, string> = {
  404: "This link has stopped working, so nobody can open the story from it. If you’re still worried, email us.",
  429: "We already have reports about this story today and we’re on it. If yours is different, email us.",
};

export async function reportStory(
  token: string,
  _: Reported,
  form: FormData,
): Promise<Reported> {
  const email = String(form.get("email") ?? "").trim();
  const parsed = reportInput.safeParse({
    reason: form.get("reason"),
    details: String(form.get("details") ?? ""),
    aboutMe: form.has("aboutMe"),
    email: email || null,
  });
  if (!parsed.success)
    return {
      error: parsed.error.issues.some((i) => i.path[0] === "email")
        ? "Check the email address, or leave it empty."
        : "Pick what’s wrong first.",
    };
  try {
    const response = await guestApi(token, "report", parsed.data);
    if (!response.ok)
      return {
        error: errors[response.status] ?? "That didn’t send. Try again.",
      };
    const { id, email: worthAnEmail } = filedReport.parse(
      await response.json(),
    );
    if (!worthAnEmail) return { done: true };
    // The report is already saved, so a lost email must not worry anyone.
    const panel = process.env.ADMIN_URL;
    const url =
      panel && URL.canParse(panel)
        ? new URL("/reports/" + id, panel).href
        : undefined;
    await sendEmail(
      legal.contact,
      reportEmail(reportReasons[parsed.data.reason], url),
      {
        origin: process.env.SITE_URL || "http://localhost:3000",
        once: "report/" + id,
      },
    );
    return { done: true };
  } catch (error) {
    console.error("Report was not sent", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return { error: "That didn’t send. Check your connection and try again." };
  }
}
