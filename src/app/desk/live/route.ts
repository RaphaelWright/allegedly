import { friendToken } from "@/lib/guest";
import { empty, relayTicket } from "@/lib/live";
import { workspace, WorkspaceError } from "@/lib/workspace";

/** Would refreshing this page work right now? */
export async function GET() {
  if (!(await friendToken())) return empty(401);
  try {
    await workspace("health");
    return empty(204);
  } catch {
    return empty(502);
  }
}
export async function POST() {
  if (!(await friendToken())) return empty(401);
  try {
    return await relayTicket(await workspace("live", "POST"));
  } catch (error) {
    return empty(error instanceof WorkspaceError ? error.status : 502);
  }
}
