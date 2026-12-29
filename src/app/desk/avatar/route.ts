import { friendToken } from "@/lib/guest";
import { noMedia, passMedia } from "@/lib/media";
import { workspace, WorkspaceError } from "@/lib/workspace";

/** Your own profile picture. */
export async function GET() {
  if (!(await friendToken())) return noMedia(404);
  try {
    return passMedia(await workspace("me/avatar"));
  } catch (error) {
    return noMedia(error instanceof WorkspaceError ? error.status : 502);
  }
}
