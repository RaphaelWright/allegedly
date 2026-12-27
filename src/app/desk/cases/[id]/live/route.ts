import { z } from "zod";
import { friendToken } from "@/lib/guest";
import { empty, relayTicket } from "@/lib/live";
import { workspace, WorkspaceError } from "@/lib/workspace";

export async function POST(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return empty(404);
  if (!(await friendToken())) return empty(401);
  try {
    return await relayTicket(await workspace("cases/" + id + "/live", "POST"));
  } catch (error) {
    return empty(error instanceof WorkspaceError ? error.status : 502);
  }
}
