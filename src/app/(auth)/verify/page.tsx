import { redirect } from "next/navigation";
import { AuthForm } from "@/components/workspace/AuthForm";
import { AuthPage } from "@/components/workspace/AuthPage";
import { heldVerification } from "@/lib/auth-flow";
import { verifyEmail } from "../actions";
export const metadata = { title: "Check your email · Allegedly." };
export default async function Page() {
  const held = await heldVerification();
  if (!held) redirect("/sign-in");
  return (
    <AuthPage
      label="IDENTITY CHECK"
      title="Prove it’s you."
      note={
        held.sent
          ? "We sent a 6-digit code to " + (held.email || "your email") + "."
          : "We couldn’t send your code just now. Use the link below to try again."
      }
      footer={
        <a className="text-link" href="/sign-in">
          Use a different account
        </a>
      }
    >
      <AuthForm
        action={verifyEmail}
        submit="Confirm it’s me ↗"
        fields={["code"]}
        resend
      />
    </AuthPage>
  );
}
