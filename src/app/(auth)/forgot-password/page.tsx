import { AuthForm } from "@/components/workspace/AuthForm";
import { AuthPage } from "@/components/workspace/AuthPage";
import { requestReset } from "../actions";
export const metadata = { title: "Forgot password · Allegedly." };
export default function Page() {
  return (
    <AuthPage
      label="LOST PROPERTY"
      title="Forgot it? Happens."
      note="Tell us your email and we’ll send a reset link."
      footer={
        <a className="text-link" href="/sign-in">
          Back to sign in
        </a>
      }
    >
      <AuthForm
        action={requestReset}
        submit="Send the link ↗"
        fields={["email"]}
      />
    </AuthPage>
  );
}
