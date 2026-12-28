import { friendToken } from "@/lib/guest";
import { empty, relay } from "@/lib/live";
import { workspace, WorkspaceError } from "@/lib/workspace";

async function pass(method: "GET" | "POST" | "DELETE", request?: Request) {
  if (!(await friendToken())) return empty(401);
  const body: unknown = await request?.json().catch(() => null);
  try {
    const response = await workspace("push", method, body);
    return response.status === 204 ? empty(204) : await relay(response);
  } catch (error) {
    // Being suspended redirects, which is thrown too.
    if (error instanceof WorkspaceError && error.status < 500)
      return empty(error.status);
    return empty(502);
  }
}
// A route, not an action, because the service worker calls it as well.
export const GET = () => pass("GET");
export const POST = (request: Request) => pass("POST", request);
export const DELETE = (request: Request) => pass("DELETE", request);
