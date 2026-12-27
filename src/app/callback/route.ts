import { handleAuth } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { appUrl, holdForVerification } from "@/lib/auth-flow";
export const GET = handleAuth({
  returnPathname: "/desk",
  onError: async ({ error }) =>
    NextResponse.redirect(
      new URL(
        (await holdForVerification(error))
          ? "/verify"
          : "/sign-in?notice=google",
        appUrl,
      ),
    ),
});
