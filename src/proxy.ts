import { authkitProxy } from "@workos-inc/authkit-nextjs";
import {
  NextResponse,
  type NextRequest,
  type NextFetchEvent,
} from "next/server";
import { authConfigured } from "./lib/auth-config";

const authenticate = authkitProxy();
export default function proxy(req: NextRequest, event: NextFetchEvent) {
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
    "/onboarding",
    "/auth/:path*",
    "/callback",
    "/sign-in",
    "/sign-up",
    "/verify",
    "/forgot-password",
    "/reset-password",
  ],
};
