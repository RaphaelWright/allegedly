"use server";
import { revalidatePath } from "next/cache";
import { avatarInput, type AvatarInput } from "@allegedly/contracts";
import { workspace, WorkspaceError } from "@/lib/workspace";

export async function saveAvatar(input: AvatarInput) {
  const picture = avatarInput.safeParse(input);
  if (!picture.success) return { error: "unreadable" as const };
  try {
    await workspace("me/avatar", "PUT", picture.data);
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 400)
      return { error: "unreadable" as const };
    throw error;
  }
  revalidatePath("/desk", "layout");
  return {};
}
export async function removeAvatar() {
  await workspace("me/avatar", "DELETE");
  revalidatePath("/desk", "layout");
}
