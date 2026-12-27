import { redirect } from "next/navigation";
import { receipt } from "@allegedly/contracts";
import { workspace, getDrafts, getProfile } from "@/lib/workspace";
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
  const receipts = receipt
    .array()
    .parse(await (await workspace("receipts")).json());
  return (
    <Desk
      receipts={receipts}
      user={user}
      drafts={await getDrafts()}
      folder={(await searchParams).folder ?? ""}
    />
  );
}
