"use server";
import {
  commentInput,
  guestStory,
  guestTicket,
  reactionInput,
  readStory,
  social,
  voteInput,
  type Social,
  type StoryDocument,
} from "@allegedly/contracts";
import { z } from "zod";
import { guestApi, keepGuestSession } from "@/lib/guest";

export type Opened =
  | { story: StoryDocument; version: number; social: Social }
  | { error: "pin" | "locked" | "gone" | "failed" };

const errors: Record<number, "pin" | "locked" | "gone"> = {
  401: "pin",
  429: "locked",
  404: "gone",
};
/** Break the seal: start or reuse a guest session, then fetch the story. */
export async function openInvitation(
  token: string,
  pin: string | null,
): Promise<Opened> {
  const input = z
    .tuple([z.string().max(64), z.string().max(8).nullable()])
    .safeParse([token, pin]);
  if (!input.success) return { error: "gone" };
  try {
    let response = await guestApi(token, "story");
    if (response.status === 401) {
      const opened = await guestApi(token, "session", { pin });
      if (!opened.ok) return { error: errors[opened.status] ?? "failed" };
      const ticket = guestTicket.parse(await opened.json());
      await keepGuestSession(token, ticket.session, ticket.expiresAt);
      response = await guestApi(token, "story");
    }
    if (!response.ok) return { error: errors[response.status] ?? "failed" };
    const { version, document, social } = guestStory.parse(
      await response.json(),
    );
    return { story: readStory(document), version, social };
  } catch (error) {
    // Names only. Messages could quote the story or the link.
    console.error("Invitation could not be opened", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return { error: "failed" };
  }
}

export type Answered =
  { social: Social } | { error: "gone" | "updated" | "slow" | "failed" };

const refusals: Record<number, "gone" | "updated" | "slow"> = {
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
    if (!response.ok) return { error: refusals[response.status] ?? "failed" };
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
  input: z.infer<typeof commentInput>,
): Promise<Answered> {
  const parsed = commentInput.safeParse(input);
  if (!parsed.success) return { error: "failed" };
  return answer(token, "POST", "comments", parsed.data);
}
export async function removeComment(
  token: string,
  id: string,
): Promise<Answered> {
  if (!z.uuid().safeParse(id).success) return { error: "failed" };
  return answer(token, "DELETE", "comments/" + id);
}
