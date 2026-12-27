"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workspace, WorkspaceError } from "@/lib/workspace";

export async function dropShared(form: FormData) {
  try {
    await workspace("shared/" + z.uuid().parse(form.get("id")), "DELETE");
  } catch (error) {
    // Another tab may have done it first.
    if (!(error instanceof WorkspaceError && error.status === 404)) throw error;
  }
  revalidatePath("/desk", "layout");
}
