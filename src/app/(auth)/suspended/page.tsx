import { redirect } from "next/navigation";
import { legal } from "@/app/(legal)/legal";
import { AuthPage } from "@/components/workspace/AuthPage";
import { DeleteAccount } from "@/components/workspace/DeleteAccount";
import { SignOut } from "@/components/workspace/SignOut";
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
      footer={<SignOut />}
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
