import "server-only";
import { cookies } from "next/headers";
import { secretToken } from "@allegedly/contracts";

const name = "allegedly-guest";

/** Call the API as the guest of one link. Tokens go in headers, not paths. */
export async function guestApi(
  token: string,
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
) {
  if (!secretToken.safeParse(token).success)
    return new Response(null, { status: 404 });
  const session = (await cookies()).get(name)?.value;
  return fetch(new URL("/v1/guest/" + path, process.env.API_BASE_URL), {
    method,
    cache: "no-store",
    // Never follow. Cloudflare Workers rejects "error".
    redirect: "manual",
    headers: {
      "Content-Type": "application/json",
      "X-Invitation": token,
      ...(session &&
        secretToken.safeParse(session).success && {
          "X-Guest-Session": session,
        }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
/** The cookie is limited to this link's own path. */
export async function keepGuestSession(
  token: string,
  session: string,
  expiresAt: string,
) {
  (await cookies()).set(name, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/g/" + token,
    expires: new Date(expiresAt),
  });
}
