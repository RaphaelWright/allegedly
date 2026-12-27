"use server";
import {
  guestTicket,
  readStory,
  type StoryDocument,
} from "@allegedly/contracts";
import { z } from "zod";
import { guestApi, keepGuestSession } from "@/lib/guest";

export type Opened =
  { story: StoryDocument } | { error: "pin" | "locked" | "gone" | "failed" };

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
    return { story: readStory(await response.json()) };
  } catch (error) {
    // Names only. Messages could quote the story or the link.
    console.error("Invitation could not be opened", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return { error: "failed" };
  }
}
