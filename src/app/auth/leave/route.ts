import { NextResponse, type NextRequest } from "next/server";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { endSignIn, goodbye } from "@/lib/auth-flow";
import { workspace, WorkspaceError } from "@/lib/workspace";

/**
 * Finishes a deletion whose sign-in is still there. The API must first say the
 * account is gone, so opening this address can never delete a live one.
 */
export async function GET(request: NextRequest) {
  const to = (path: string) =>
    NextResponse.redirect(new URL(path, request.nextUrl.origin));
  const { user } = await withAuth();
  if (!user) return to("/goodbye");
  try {
    await workspace("me");
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 410)
      return to(goodbye(await endSignIn(user.id)));
    throw error;
  }
  return to("/desk/profile");
}
