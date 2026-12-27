import { redirect } from "next/navigation";
import { Desk } from "@/components/workspace/Desk";
import {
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
  const [user, gists, receipts, shared] = await Promise.all([
    getProfile(),
    getDrafts(),
    getReceipts(),
    getShared(),
  ]);
  return <Desk user={user} gists={gists} receipts={receipts} shared={shared} />;
}
