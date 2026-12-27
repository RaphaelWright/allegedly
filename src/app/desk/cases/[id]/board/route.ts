import { z } from "zod";
import { friendToken } from "@/lib/guest";
import { empty, relay } from "@/lib/live";
import { workspace, WorkspaceError } from "@/lib/workspace";

/** The board as it is now, for a page that heard something changed. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return empty(404);
  if (!(await friendToken())) return empty(401);
  try {
    return await relay(await workspace("cases/" + id));
  } catch (error) {
    return empty(error instanceof WorkspaceError ? error.status : 502);
  }
}
