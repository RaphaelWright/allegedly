"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { draft, newDraftInput, profileInput } from "@allegedly/contracts";
import { accounts } from "@/lib/auth-flow";
import { workspace, WorkspaceError } from "@/lib/workspace";
import { z } from "zod";

export async function completeProfile(_: string, form: FormData) {
  const result = profileInput.safeParse(
    Object.fromEntries(
      ["displayName", "username", "aesthetic"].map((key) => [
        key,
        form.get(key),
      ]),
    ),
  );
  if (!result.success) return "Check your name, username and template.";
  try {
    await workspace("me", "PATCH", result.data);
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 409)
      return "That username is taken. Try another.";
    throw error;
  }
  return "saved";
}
export async function saveDraft(form: FormData) {
  const id = form.get("id");
  const scratch = !id && form.get("start") === "scratch";
  const data = newDraftInput.parse({
    title: form.get("title"),
    ...(scratch && { template: form.get("template") }),
  });
  const response = await workspace(
    id ? "drafts/" + z.uuid().parse(id) : "drafts",
    id ? "PATCH" : "POST",
    data,
  );
  revalidatePath("/desk", "layout");
  const saved = draft.parse(await response.json());
  if (id) redirect("/desk/" + (saved.published ? "gists" : "drafts"));
  redirect("/desk/gists/" + saved.id + (scratch ? "/edit" : "/spill"));
}
export async function deleteDraft(form: FormData) {
  await workspace("drafts/" + z.uuid().parse(form.get("id")), "DELETE");
  revalidatePath("/desk", "layout");
}
export async function logout() {
  // End the session here so nobody is sent through a WorkOS page.
  const { sessionId } = await withAuth();
  (await cookies()).delete(process.env.WORKOS_COOKIE_NAME || "wos-session");
  if (sessionId)
    try {
      await accounts().revokeSession({ sessionId });
    } catch {
      console.error("Session revocation failed after sign-out");
    }
  redirect("/");
}
