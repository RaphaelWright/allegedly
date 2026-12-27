import { redirect } from "next/navigation";
import { legal } from "@/app/(legal)/legal";
import { logout } from "@/app/desk/actions";
import { AuthPage } from "@/components/workspace/AuthPage";
import { DeleteAccount } from "@/components/workspace/DeleteAccount";
import { getStanding } from "@/lib/workspace";

export const metadata = { title: "Account suspended · Allegedly." };
export default async function Page() {
  const { suspended, message, username } = await getStanding();
  if (!suspended) redirect("/desk");
  return (
    <AuthPage
      label="ACCESS WITHDRAWN"
      title="Your account is suspended."
      note="Someone at Allegedly closed your Desk because of the house rules. Your links have stopped working. Nothing has been deleted."
      footer={
        <form action={logout}>
          <button className="text-link">Sign out</button>
        </form>
      }
    >
      <blockquote>{message}</blockquote>
      <p>
        Think we got it wrong? Email{" "}
        <a href={"mailto:" + legal.contact}>{legal.contact}</a>.
      </p>
      <DeleteAccount username={username ?? ""} />
    </AuthPage>
  );
}
