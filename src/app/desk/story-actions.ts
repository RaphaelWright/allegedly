"use server";
import { revalidatePath } from "next/cache";
import {
  draftDetail,
  savedDraft,
  type SpillBoard,
  type StoryDocument,
} from "@allegedly/contracts";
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
export async function saveBoard(
  id: string,
  revision: number,
  board: SpillBoard,
): Promise<{ revision: number } | Failure> {
  const path = "drafts/" + z.uuid().parse(id) + "/brief";
  try {
    const response = await workspace(path, "PUT", {
      revision,
      brief: board,
    });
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

/**
 * Save slides from the editor. Other pages load fresh, so nothing is
 * revalidated here. Doing so would reload the open editor on every save.
 */
export async function saveDocument(
  id: string,
  revision: number,
  document: StoryDocument,
): Promise<{ revision: number } | Failure> {
  const path = "drafts/" + z.uuid().parse(id) + "/document";
  try {
    const response = await workspace(path, "PUT", { revision, document });
    return savedDraft.parse(await response.json());
  } catch (error) {
    return explain(error);
  }
}
export async function latestDraft(id: string) {
  const response = await workspace("drafts/" + z.uuid().parse(id));
  const { revision, document, brief } = draftDetail.parse(
    await response.json(),
  );
  return { revision, document, board: brief };
}
