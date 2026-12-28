"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { withAuth } from "@workos-inc/authkit-nextjs";
import {
  closeAccountInput,
  draft,
  newDraftInput,
  profileInput,
} from "@allegedly/contracts";
import { accounts, endSignIn, goodbye } from "@/lib/auth-flow";
import { workspace, WorkspaceError } from "@/lib/workspace";
import { z } from "zod";

export async function completeProfile(_: string, form: FormData) {
  if (!form.has("agreed"))
    return "Allegedly is for people aged 18 and over who accept the terms.";
  const result = profileInput.safeParse({
    ...Object.fromEntries(
      ["displayName", "username", "aesthetic"].map((key) => [
        key,
        form.get(key),
      ]),
    ),
    agreed: true,
  });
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
    ...(!id && form.get("start") === "outline" && { outline: form.get("template") }),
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
export async function closeAccount(_: string, form: FormData) {
  const parsed = closeAccountInput.safeParse({
    username: form.get("username"),
  });
  if (!parsed.success) return "Type your username first.";
  const { user } = await withAuth();
  if (!user) redirect("/sign-in");
  try {
    await workspace("me/close", "POST", parsed.data);
  } catch (error) {
    if (!(error instanceof WorkspaceError))
      return "That didn’t go through. Check your connection and try again.";
    if (error.status === 400) return "That’s not your username.";
    // Already deleted, perhaps in another tab. Finish the sign-in too.
    if (error.status !== 410)
      return "Something isn’t adding up. Try again in a minute.";
  }
  redirect(goodbye(await endSignIn(user.id)));
}
