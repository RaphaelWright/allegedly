import "server-only";
import { secretToken } from "@allegedly/contracts";
import { visitorHeaders } from "./visitor";

/** Call the API with a view-only board link. Tokens go in headers, not paths. */
export async function boardApi(token: string, path = "", method = "GET") {
  if (!secretToken.safeParse(token).success)
    return new Response(null, { status: 404 });
  return fetch(new URL("/v1/boards" + path, process.env.API_BASE_URL), {
    method,
    cache: "no-store",
    // Never follow. Cloudflare Workers rejects "error".
    redirect: "manual",
    headers: { "X-Board": token, ...(await visitorHeaders()) },
  });
}
