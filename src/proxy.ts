import { authkitProxy } from "@workos-inc/authkit-nextjs";
import {
  NextResponse,
  type NextRequest,
  type NextFetchEvent,
} from "next/server";
import { authConfigured } from "./lib/auth-config";

/** Guests open links without an account, so sign-in must never stand in the way. */
const guestOnly = (req: NextRequest) =>
  req.nextUrl.pathname.startsWith("/g/") &&
  (!authConfigured() || !req.cookies.has("wos-session"));

const authenticate = authkitProxy();
export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (guestOnly(req)) return NextResponse.next();
  if (!authConfigured())
    return new NextResponse(
      "The private workspace is awaiting configuration.",
      {
        status: 503,
        headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
      },
    );
  return authenticate(req, event);
}
export const config = {
  matcher: [
    "/desk/:path*",
    "/g/:token",
    "/g/:token/report",
    "/onboarding",
    "/auth/:path*",
    "/callback",
    "/sign-in",
    "/sign-up",
    "/verify",
    "/suspended",
    "/forgot-password",
    "/reset-password",
  ],
};
