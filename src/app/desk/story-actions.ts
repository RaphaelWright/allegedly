"use server";
import { revalidatePath } from "next/cache";
import { savedDraft, type SpillBrief } from "@allegedly/contracts";
import { z } from "zod";
import { workspace, WorkspaceError } from "@/lib/workspace";

type Failure = { error: "conflict" | "invalid" };
function explain(error: unknown): Failure {
  if (error instanceof WorkspaceError && error.status === 409)
    return { error: "conflict" };
  if (error instanceof WorkspaceError && error.status === 400)
    return { error: "invalid" };
  throw error;
}
export async function saveBrief(
  id: string,
  revision: number,
  brief: SpillBrief,
): Promise<{ revision: number } | Failure> {
  const path = "drafts/" + z.uuid().parse(id) + "/brief";
  try {
    const response = await workspace(path, "PUT", { revision, brief });
    return savedDraft.parse(await response.json());
  } catch (error) {
    return explain(error);
  }
}
export async function generateGist(
  id: string,
  revision: number,
): Promise<Failure | undefined> {
  const path = "drafts/" + z.uuid().parse(id) + "/generate";
  try {
    await workspace(path, "POST", { revision });
  } catch (error) {
    return explain(error);
  }
  revalidatePath("/desk", "layout");
}
