"use server";
import {
  commentInput,
  guestInvitation,
  guestRefusal,
  guestStory,
  guestTicket,
  progressInput,
  reactionInput,
  readStory,
  slowRefusal,
  social,
  voteInput,
  type Social,
  type StoryDocument,
} from "@allegedly/contracts";
import { z } from "zod";
import { guestApi, keepGuestSession } from "@/lib/guest";

type Refusal = z.infer<typeof guestRefusal>["reason"];
/** The reason inside a 403 or 429, when there is one. */
async function refusal(
  response: Response,
): Promise<Refusal | "slow" | undefined> {
  if (response.status === 429)
    return slowRefusal.safeParse(await response.json().catch(() => null)).data
      ?.reason;
  if (response.status !== 403) return;
  return guestRefusal.safeParse(await response.json().catch(() => null)).data
    ?.reason;
}

export type Opened =
  | ({ story: StoryDocument } & Omit<z.infer<typeof guestStory>, "document">)
  | {
      error: "pin" | "name" | "locked" | "slow" | "gone" | "failed" | Refusal;
    };

const errors: Record<number, "pin" | "name" | "locked" | "gone"> = {
  400: "name",
  401: "pin",
  429: "locked",
  404: "gone",
};
/** Break the seal: start or reuse a guest session, then fetch the story. */
export async function openInvitation(
  token: string,
  pin: string | null,
  name: string | null,
): Promise<Opened> {
  const input = z
    .tuple([
      z.string().max(64),
      z.string().max(8).nullable(),
      z.string().max(30).nullable(),
    ])
    .safeParse([token, pin, name]);
  if (!input.success) return { error: "gone" };
  try {
    let response = await guestApi(token, "story");
    if (response.status === 401) {
      const opened = await guestApi(token, "session", {
        pin,
        ...(name && { name }),
      });
      if (!opened.ok)
        return {
          error: (await refusal(opened)) ?? errors[opened.status] ?? "failed",
        };
      const ticket = guestTicket.parse(await opened.json());
      await keepGuestSession(token, ticket.session, ticket.expiresAt);
      response = await guestApi(token, "story");
    }
    if (!response.ok)
      return {
        error: (await refusal(response)) ?? errors[response.status] ?? "failed",
      };
    const { document, ...rest } = guestStory.parse(await response.json());
    return { story: readStory(document), ...rest };
  } catch (error) {
    // Names only. Messages could quote the story or the link.
    console.error("Invitation could not be opened", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return { error: "failed" };
  }
}

/** Has the creator let this guest in yet? */
export async function checkInvitation(token: string) {
  const response = await guestApi(token, "invitation");
  if (response.status === 404) return "gone";
  if (!response.ok) throw new Error("Invitation service unavailable");
  return guestInvitation.parse(await response.json()).state;
}

export type Answered =
  | { social: Social }
  | { error: "gone" | "deleted" | "updated" | "slow" | "failed" | Refusal };

const refusals: Record<number, "gone" | "deleted" | "updated" | "slow"> = {
  410: "deleted",
  401: "gone",
  404: "gone",
  409: "updated",
  429: "slow",
};
/** Save one answer and return the refreshed totals. */
async function answer(
  token: string,
  method: "PUT" | "POST" | "DELETE",
  path: string,
  body?: unknown,
): Promise<Answered> {
  try {
    const response = await guestApi(token, path, body, method);
    if (!response.ok)
      return {
        error:
          (await refusal(response)) ?? refusals[response.status] ?? "failed",
      };
    return { social: social.parse(await response.json()) };
  } catch (error) {
    console.error("Guest answer was not saved", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return { error: "failed" };
  }
}
export async function vote(
  token: string,
  input: z.infer<typeof voteInput>,
): Promise<Answered> {
  const parsed = voteInput.safeParse(input);
  if (!parsed.success) return { error: "failed" };
  return answer(token, "PUT", "vote", parsed.data);
}
export async function react(
  token: string,
  input: z.infer<typeof reactionInput>,
): Promise<Answered> {
  const parsed = reactionInput.safeParse(input);
  if (!parsed.success) return { error: "failed" };
  return answer(token, "PUT", "reaction", parsed.data);
}
export async function comment(
  token: string,
  input: z.input<typeof commentInput>,
): Promise<Answered> {
  const parsed = commentInput.safeParse(input);
  if (!parsed.success) return { error: "failed" };
  const { replyTo, ...body } = parsed.data;
  return answer(token, "POST", "comments", {
    ...body,
    ...(replyTo && { replyTo }),
  });
}
export async function removeComment(
  token: string,
  id: string,
): Promise<Answered> {
  if (!z.uuid().safeParse(id).success) return { error: "failed" };
  return answer(token, "DELETE", "comments/" + id);
}
/** Save the guest's place. Losing one is not worth an error message. */
export async function saveProgress(
  token: string,
  input: z.infer<typeof progressInput>,
) {
  const parsed = progressInput.safeParse(input);
  if (parsed.success)
    await guestApi(token, "progress", parsed.data, "PUT").catch(() => {});
}
export async function keepStory(token: string): Promise<boolean> {
  try {
    return (await guestApi(token, "keep", {})).ok;
  } catch {
    return false;
  }
}
