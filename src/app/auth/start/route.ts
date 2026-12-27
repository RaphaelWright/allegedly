import { NextRequest, NextResponse } from "next/server";
/** Kept for links made before the app had its own sign-in pages. */
export function GET(request: NextRequest) {
  const signUp = request.nextUrl.searchParams.get("mode") === "signup";
  return NextResponse.redirect(
    new URL(signUp ? "/sign-up" : "/sign-in", request.url),
  );
}
