import { redirect } from "next/navigation";
import { Desk } from "@/components/workspace/Desk";
import { heldInvite } from "@/lib/case-invite";
import {
  getCases,
  getDrafts,
  getProfile,
  getReceipts,
  getShared,
} from "@/lib/workspace";

// Each of these was once a panel on this page, at /desk?folder=name.
const moved = [
  "gists",
  "drafts",
  "shared",
  "receipts",
  "spill",
  "inbox",
  "profile",
];
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ folder?: string }>;
}) {
  const { folder } = await searchParams;
  if (folder && moved.includes(folder)) redirect("/desk/" + folder);
  // They came to join a case and had to sign in first.
  const invite = await heldInvite();
  if (invite) redirect("/desk/join/" + invite);
  const [user, gists, receipts, shared, cases] = await Promise.all([
    getProfile(),
    getDrafts(),
    getReceipts(),
    getShared(),
    getCases(),
  ]);
  return (
    <Desk
      user={user}
      gists={gists}
      receipts={receipts}
      shared={shared}
      cases={cases}
    />
  );
}
