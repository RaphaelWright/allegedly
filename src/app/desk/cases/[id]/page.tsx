import { aesthetics } from "@allegedly/contracts";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/Brand";
import { CaseRoom } from "@/features/cases/CaseRoom";
import { getCase, getProfile, getReceipts } from "@/lib/workspace";
import "../../workspace.css";
import "@/features/cases/cases.css";

export const metadata = {
  title: "Case board",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [board, user, receipts] = await Promise.all([
    getCase(id),
    getProfile(),
    getReceipts(),
  ]);
  if (!user.username) redirect("/onboarding");
  return (
    <main className="workstation case-room">
      <header className="station-head">
        <a href="/desk" aria-label="Back to my Desk">
          <Wordmark />
        </a>
        <Link className="text-link" href="/desk/cases">
          All cases
        </Link>
      </header>
      <CaseRoom
        initial={board}
        files={receipts.map(({ id, label, kind }) => ({ id, label, kind }))}
        look={
          aesthetics.find((name) => name === user.aesthetic) ?? aesthetics[0]
        }
      />
    </main>
  );
}
