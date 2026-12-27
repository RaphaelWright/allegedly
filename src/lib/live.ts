import "server-only";

const headers = { "Cache-Control": "private, no-store" };
export const empty = (status: number) =>
  new Response(null, { status, headers });

/** Pass the API's JSON to the browser, or only the reason it said no. */
export async function relay(response: Response, add = {}) {
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && body && typeof body === "object")
    return Response.json({ ...body, ...add }, { headers });
  return empty(response.status < 500 ? response.status : 502);
}
/** The browser connects to the API itself, since Workers would hold it open. */
export function relayTicket(response: Response) {
  const url = new URL("/v1/live", process.env.API_BASE_URL);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return relay(response, { url: url.href });
}
