import "server-only";
import { cookies } from "next/headers";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { secretToken } from "@allegedly/contracts";
import { z } from "zod";
import { authConfigured } from "./auth-config";
import { noMedia, passMedia } from "./media";
import { visitorHeaders } from "./visitor";

const name = "allegedly-guest";

/** The signed-in person's access token, if there is one. Most guests have none. */
export async function friendToken() {
  if (!authConfigured() || !(await cookies()).has("wos-session")) return null;
  try {
    return (await withAuth()).accessToken ?? null;
  } catch {
    // A broken sign-in must not keep a guest from the story.
    return null;
  }
}
/**
 * Call the API as the guest of one link. Tokens go in headers, not paths. For
 * a story kept on the Desk, token is its ID and the account is the key.
 */
export async function guestApi(
  token: string,
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
) {
  const kept = z.uuid().safeParse(token).success;
  if (!kept && !secretToken.safeParse(token).success)
    return new Response(null, { status: 404 });
  const account = kept || path === "keep" ? await friendToken() : null;
  if (kept && !account) return new Response(null, { status: 404 });
  const session = (await cookies()).get(name)?.value;
  return fetch(new URL("/v1/guest/" + path, process.env.API_BASE_URL), {
    method,
    cache: "no-store",
    // Never follow. Cloudflare Workers rejects "error".
    redirect: "manual",
    headers: {
      "Content-Type": "application/json",
      "X-Invitation": token,
      ...(await visitorHeaders()),
      ...(account && { Authorization: "Bearer " + account }),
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
/** Pass one image or voice note through. The API checks the guest again on every request. */
export async function guestMedia(token: string, id: string) {
  if (!z.uuid().safeParse(id).success) return noMedia(404);
  try {
    const media = await guestApi(token, "media/" + id);
    if (!media.ok) {
      // Read the short error body. Cancelling it here never settles.
      await media.text();
      return noMedia(media.status);
    }
    return passMedia(media);
  } catch {
    return noMedia(502);
  }
}
