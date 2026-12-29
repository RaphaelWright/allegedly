import { z } from "zod";
import { friendToken } from "@/lib/guest";
import { noMedia, passMedia } from "@/lib/media";
import { workspace, WorkspaceError } from "@/lib/workspace";

/** A small copy of one of your own pictures. The API checks who owns it. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success || !(await friendToken()))
    return noMedia(404);
  try {
    return passMedia(await workspace("receipts/" + id + "/small"));
  } catch (error) {
    return noMedia(error instanceof WorkspaceError ? error.status : 502);
  }
}
