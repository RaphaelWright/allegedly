import "server-only";
import { cache } from "react";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { notFound, redirect } from "next/navigation";
import {
  caseBoard,
  caseInvite,
  caseListing,
  draft,
  draftDetail,
  inbox,
  profile,
  pushKey,
  receipt,
  responses,
  sharedGist,
  sharing,
  standing,
  suspendedRefusal,
} from "@allegedly/contracts";
import { z } from "zod";

export class WorkspaceError extends Error {
  constructor(readonly status: number) {
    super("Workspace request failed");
  }
}
export async function workspace(path: string, method = "GET", body?: unknown) {
  const { accessToken } = await withAuth();
  if (!accessToken) redirect("/sign-in");
  const response = await fetch(
    new URL("/v1/" + path, process.env.API_BASE_URL),
    {
      method,
      cache: "no-store",
      // Never follow. Cloudflare Workers rejects "error".
      redirect: "manual",
      headers: {
        Authorization: "Bearer " + accessToken,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
  if (response.status === 403) {
    const refusal = await response.json().catch(() => null);
    if (suspendedRefusal.safeParse(refusal).success) redirect("/suspended");
  }
  if (!response.ok) throw new WorkspaceError(response.status);
  return response;
}
async function owned(id: string, path = "", from = "drafts/") {
  if (!z.uuid().safeParse(id).success) notFound();
  try {
    return await (await workspace(from + id + path)).json();
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 404) notFound();
    throw error;
  }
}
/** Load an owned draft, or show the not-found page. */
export async function getDraft(id: string) {
  return draftDetail.parse(await owned(id));
}
export async function getSharing(id: string) {
  return sharing.parse(await owned(id, "/sharing"));
}
/** Cached for one request, because the Desk layout and its pages both ask. */
export const getProfile = cache(async () => {
  try {
    return profile.parse(await (await workspace("me")).json());
  } catch (error) {
    // Deleted, but this device is still signed in.
    if (error instanceof WorkspaceError && error.status === 410)
      redirect("/auth/leave");
    throw error;
  }
});
/** One of the few things a suspended person can still load. */
export async function getStanding() {
  return standing.parse(await (await workspace("me/standing")).json());
}
export async function getDrafts() {
  return z.array(draft).parse(await (await workspace("drafts")).json());
}
export async function getReceipts() {
  return z.array(receipt).parse(await (await workspace("receipts")).json());
}
/** Null when it cannot load, so the rest of the Desk still opens. */
async function optional<T>(path: string, schema: z.ZodType<T>) {
  try {
    return schema.parse(await (await workspace(path)).json());
  } catch (error) {
    if (error instanceof WorkspaceError) return null;
    throw error;
  }
}
export const getInbox = cache(() => optional("inbox", inbox));
/** What browsers need to subscribe. Null when notifications are not set up. */
export const getPushKey = async () =>
  (await optional("push", pushKey))?.key ?? null;
export const getShared = () => optional("shared", z.array(sharedGist));
export async function getResponses(id: string) {
  return responses.parse(await owned(id, "/responses"));
}
export const getCases = () => optional("cases", z.array(caseListing));
/** Load a detective board, or show the not-found page. */
export async function getCase(id: string) {
  return caseBoard.parse(await owned(id, "", "cases/"));
}
/** Null when the invite has expired, was replaced or never existed. */
export async function getInvite(token: string) {
  try {
    return caseInvite.parse(
      await (await workspace("cases/invite/peek", "POST", { token })).json(),
    );
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 404) return null;
    throw error;
  }
}
