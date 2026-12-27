import { getSignInUrl } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
/** Go straight to Google, keeping AuthKit's state and PKCE checks. */
export async function GET() {
  const url = new URL(await getSignInUrl({ returnTo: "/desk" }));
  url.searchParams.set("provider", "GoogleOAuth");
  url.searchParams.delete("screen_hint");
  return NextResponse.redirect(url);
}
