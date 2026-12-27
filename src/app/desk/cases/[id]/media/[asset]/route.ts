import { z } from "zod";
import { friendToken } from "@/lib/guest";
import { noMedia, passMedia } from "@/lib/media";
import { workspace, WorkspaceError } from "@/lib/workspace";

/** One pinned picture or voice note. The API checks the squad on every request. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; asset: string }> },
) {
  const { id, asset } = await params;
  const known = [id, asset].every((part) => z.uuid().safeParse(part).success);
  if (!known || !(await friendToken())) return noMedia(404);
  const small = new URL(request.url).searchParams.get("size") === "small";
  try {
    return passMedia(
      await workspace(
        "cases/" + id + "/media/" + asset + (small ? "?size=small" : ""),
      ),
    );
  } catch (error) {
    return noMedia(error instanceof WorkspaceError ? error.status : 502);
  }
}
