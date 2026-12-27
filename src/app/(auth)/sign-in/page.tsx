import { redirect } from "next/navigation";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { AuthForm } from "@/components/workspace/AuthForm";
import { AuthPage } from "@/components/workspace/AuthPage";
import { signIn } from "../actions";
export const metadata = { title: "Sign in · Allegedly." };
const notices: Record<string, string> = {
  reset: "Password changed. Sign in with your new one.",
  expired: "That code timed out. Sign in to get a new one.",
  google: "Google sign-in didn’t go through. Try again or use your email.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  if ((await withAuth()).user) redirect("/desk");
  const { notice = "" } = await searchParams;
  return (
    <AuthPage
      label="STAFF ENTRANCE"
      title="Back with more?"
      note="Sign in. The girls are waiting."
      google
      footer={
        <>
          <a className="text-link" href="/forgot-password">
            Forgot password?
          </a>
          <a className="text-link" href="/sign-up">
            I’m new here
          </a>
        </>
      }
    >
      <AuthForm
        action={signIn}
        submit="Let me in ↗"
        fields={["email", "password"]}
        notice={Object.hasOwn(notices, notice) ? notices[notice] : undefined}
      />
    </AuthPage>
  );
}
