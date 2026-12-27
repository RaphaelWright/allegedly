import { AuthForm } from "@/components/workspace/AuthForm";
import { AuthPage } from "@/components/workspace/AuthPage";
import { resetPassword } from "../actions";
export const metadata = { title: "New password · Allegedly." };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthPage
      label="CHANGE OF IDENTITY"
      title="New password, who dis?"
      note={
        token
          ? "Pick something nobody in the group chat could guess."
          : "This link is missing its reset code."
      }
      footer={
        <a className="text-link" href="/forgot-password">
          Send me a new link
        </a>
      }
    >
      {typeof token === "string" && token && (
        <AuthForm
          action={resetPassword}
          submit="Change my password ↗"
          fields={["new-password"]}
          token={token}
        />
      )}
    </AuthPage>
  );
}
