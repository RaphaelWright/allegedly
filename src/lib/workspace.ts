import "server-only";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { notFound, redirect } from "next/navigation";
import { draft, draftDetail, profile } from "@allegedly/contracts";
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
      redirect: "error",
      headers: {
        Authorization: "Bearer " + accessToken,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
  if (!response.ok) throw new WorkspaceError(response.status);
  return response;
}
/** Load an owned draft, or show the not-found page. */
export async function getDraft(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  try {
    return draftDetail.parse(await (await workspace("drafts/" + id)).json());
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 404) notFound();
    throw error;
  }
}
export async function getProfile() {
  return profile.parse(await (await workspace("me")).json());
}
export async function getDrafts() {
  return z.array(draft).parse(await (await workspace("drafts")).json());
}
