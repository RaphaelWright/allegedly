"use server";
import { revalidatePath } from "next/cache";
import { seenInput } from "@allegedly/contracts";
import { workspace } from "@/lib/workspace";

export async function markSeen(gist: string, asOf: string) {
  await workspace("inbox/seen", "PUT", seenInput.parse({ gist, asOf }));
}
export async function markAllSeen(asOf: string) {
  await workspace("inbox/seen", "PUT", seenInput.parse({ gist: null, asOf }));
  revalidatePath("/desk", "layout");
}
