import "server-only";
import { createHash } from "node:crypto";

// Email apps ignore web fonts and most CSS, so this uses tables, inline styles
// and system fonts. The artwork is one image and every email reads without it.
const ink = "#191719";
const body = `font-family:'DM Sans',Helvetica,Arial,sans-serif;color:${ink};`;
const headline = `font-family:Impact,'Arial Narrow Bold','Arial Black',sans-serif;color:${ink};`;
const mono = "font-family:'Courier New',Courier,monospace;";

type Email = {
  subject: string;
  /** Inbox preview line. Never put a code or link here. */
  preview: string;
  label: string;
  title: string;
  intro: string;
  code?: string;
  button?: { text: string; url: string };
  note: string;
};
const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

export function renderEmail(email: Email, image: string | null) {
  const { label, title, intro, code, button, note } = email;
  const row = (content: string, padding: string) =>
    `<tr><td style="padding:${padding};">${content}</td></tr>`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(email.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#faf6ed;">
<div style="display:none;max-height:0;overflow:hidden;">${escape(email.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#faf6ed">
<tr><td align="center" style="padding:20px 12px 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td>${
    image
      ? `<img src="${escape(image)}" width="560" alt="Allegedly." style="display:block;width:100%;height:auto;border:0;">`
      : `<p style="margin:0 0 14px;font:italic 900 52px/1 Georgia,'Times New Roman',serif;letter-spacing:-3px;color:#ff3e9f;">Allegedly.</p>`
  }</td></tr>
<tr><td bgcolor="#fff19c" style="background:#fff19c;border:2px solid ${ink};border-right-width:7px;border-bottom-width:8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row(`<p style="margin:0;${mono}font-size:12px;font-weight:bold;letter-spacing:1px;color:${ink};">${escape(label)}</p>`, "26px 28px 0")}
${row(`<h1 style="margin:0;${headline}font-size:42px;line-height:1.05;font-weight:900;font-style:italic;text-transform:uppercase;">${escape(title)}</h1>`, "10px 28px 0")}
${row(`<p style="margin:0;${body}font-size:17px;line-height:1.5;">${escape(intro)}</p>`, "14px 28px 0")}
${
  code
    ? row(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#ffffff" style="background:#ffffff;border:3px dashed ${ink};padding:20px 8px;"><span style="${mono}font-size:40px;line-height:1;font-weight:bold;letter-spacing:8px;color:#a3123c;">${escape(code)}</span></td></tr></table>`,
        "22px 28px 0",
      )
    : ""
}
${
  button
    ? row(
        `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#ff3e9f" style="background:#ff3e9f;border:2px solid ${ink};border-right-width:6px;border-bottom-width:6px;"><a href="${escape(button.url)}" style="display:inline-block;padding:15px 26px;${body}font-size:17px;font-weight:bold;text-decoration:none;">${escape(button.text)} &#8599;&#65038;</a></td></tr></table>`,
        "24px 28px 0",
      ) +
      row(
        `<p style="margin:0;${body}font-size:13px;line-height:1.5;">Button not working? Copy this link:<br><a href="${escape(button.url)}" style="color:${ink};word-break:break-all;">${escape(button.url)}</a></p>`,
        "16px 28px 0",
      )
    : ""
}
${row(`<p style="margin:0;border-top:2px dashed ${ink};padding-top:16px;${body}font-size:14px;line-height:1.5;">${escape(note)}</p>`, "24px 28px 26px")}
</table>
</td></tr>
<tr><td align="center" style="padding:22px 12px 0;"><p style="margin:0;${body}font-size:13px;line-height:1.5;">Allegedly. For legal reasons, it’s all alleged.</p></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  const text = [
    "ALLEGEDLY.",
    title,
    intro,
    code,
    button && button.text + ":\n" + button.url,
    note,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { html, text };
}

export const verificationEmail = (code: string): Email => ({
  subject: "Your Allegedly code",
  preview: "One quick identity check, then you’re in.",
  label: "IDENTITY CHECK",
  title: "Prove it’s you.",
  intro: "Pop this code into Allegedly to confirm your email.",
  code,
  note: "It works for 10 minutes. We’ll never ask you to share it, not even with the group chat. If this wasn’t you, ignore this email.",
});
export const resetEmail = (url: string): Email => ({
  subject: "Reset your Allegedly password",
  preview: "Forgot it? Happens. Here’s a way back in.",
  label: "LOST PROPERTY",
  title: "Let’s get you back in.",
  intro: "Someone asked to reset your password. If that was you, go ahead.",
  button: { text: "Choose a new password", url },
  note: "This link expires soon and works once. If you didn’t ask for it, ignore this email and your password stays the same.",
});
export const changedEmail = (url: string): Email => ({
  subject: "Your Allegedly password was changed",
  preview: "Just confirming it was you.",
  label: "FOR YOUR RECORDS",
  title: "New password, filed.",
  intro:
    "Your password was just changed and your other sessions were signed out. If that was you, nothing else to do.",
  button: { text: "It wasn’t me", url },
  note: "The button lets you set a new password straight away.",
});

/** Where an admin opens a report. Nothing without ADMIN_URL. */
export function reportUrl(id: string) {
  const panel = process.env.ADMIN_URL;
  return panel && URL.canParse(panel)
    ? new URL("/reports/" + id, panel).href
    : undefined;
}
/** For whoever runs the site. Says why, and nothing the story contains. */
export const reportEmail = (reason: string, url?: string): Email => ({
  subject: "A story was reported on Allegedly",
  preview: "Someone wants you to take a look.",
  label: "NEW REPORT",
  title: "Something needs a look.",
  intro: "The reason they gave: " + reason + ".",
  ...(url && { button: { text: "Open the report", url } }),
  note: "The story and what they wrote are only in the admin panel. Don’t forward this email.",
});

let artwork: Promise<string | null> | undefined;
/** Embedded in each email, so it also works from a local server. */
function header(origin: string) {
  artwork ??= fetch(new URL("/assets/email/header.jpg", origin), {
    signal: AbortSignal.timeout(5000),
  })
    .then(async (r) =>
      r.ok && r.headers.get("content-type")?.startsWith("image/")
        ? Buffer.from(await r.arrayBuffer()).toString("base64")
        : null,
    )
    .catch(() => null)
    .then((image) => {
      if (!image) artwork = undefined;
      return image;
    });
  return artwork;
}

/**
 * Send through Resend. The same key and content is delivered only once.
 * Returns false on failure. Logs never include the address, code or link.
 */
export async function sendEmail(
  to: string,
  email: Email,
  { origin, once }: { origin: string; once: string },
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.error("Email not sent. Set RESEND_API_KEY and EMAIL_FROM.");
    return false;
  }
  try {
    const image = await header(origin);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": createHash("sha256").update(once).digest("hex"),
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: email.subject,
        ...renderEmail(email, image && "cid:header"),
        ...(image && {
          attachments: [
            {
              filename: "allegedly.jpg",
              content: image,
              content_type: "image/jpeg",
              content_id: "header",
            },
          ],
        }),
      }),
    });
    if (response.ok) return true;
    const { name } = await response.json().catch(() => ({ name: "unknown" }));
    console.error("Email not sent", { status: response.status, name });
  } catch (error) {
    console.error("Email not sent", {
      reason: error instanceof Error ? error.name : "unknown",
    });
  }
  return false;
}
