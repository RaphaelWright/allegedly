import { redirect } from "next/navigation";
import { receipt } from "@allegedly/contracts";
import { workspace, getDrafts, getInbox, getProfile } from "@/lib/workspace";
import { Desk } from "@/components/workspace/Desk";
import "./workspace.css";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ folder?: string }>;
}) {
  const user = await getProfile();
  if (!user.username) redirect("/onboarding");
  const [receipts, drafts, inbox] = await Promise.all([
    workspace("receipts")
      .then((response) => response.json())
      .then((saved) => receipt.array().parse(saved)),
    getDrafts(),
    getInbox(),
  ]);
  return (
    <Desk
      receipts={receipts}
      user={user}
      drafts={drafts}
      inbox={inbox}
      folder={(await searchParams).folder ?? ""}
    />
  );
}
