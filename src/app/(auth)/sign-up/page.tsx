import { redirect } from "next/navigation";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { AuthForm } from "@/components/workspace/AuthForm";
import { AuthPage } from "@/components/workspace/AuthPage";
import { signUp } from "../actions";
export const metadata = { title: "Create an account · Allegedly." };
export default async function Page() {
  if ((await withAuth()).user) redirect("/desk");
  return (
    <AuthPage
      label="NEW SOURCE · APPLICATION"
      title="Girl, get in."
      note="Make an account and start spilling."
      google
      footer={
        <a className="text-link" href="/sign-in">
          I already have an account
        </a>
      }
    >
      <AuthForm
        action={signUp}
        submit="Create my account ↗"
        fields={["email", "new-password"]}
      />
    </AuthPage>
  );
}
