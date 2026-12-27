import { redirect } from "next/navigation";
import { Wordmark } from "@/components/Brand";
import { Live } from "@/components/workspace/Live";
import { Share } from "@/components/workspace/Share";
import { getSharing } from "@/lib/workspace";
import "../../../workspace.css";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sharing = await getSharing(id);
  if (!sharing.built) redirect("/desk/gists/" + id + "/spill");
  return (
    <main className="workstation intake">
      <Live />
      <header className="station-head">
        <a href="/desk" aria-label="Back to my Desk">
          <Wordmark />
        </a>
        <a className="text-link" href={"/desk/gists/" + id}>
          Preview my draft
        </a>
      </header>
      <Share id={id} sharing={sharing} />
    </main>
  );
}
