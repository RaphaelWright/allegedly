import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { openInvitation } from "@/app/g/[token]/actions";
import { Wordmark } from "@/components/Brand";
import { GuestStory } from "@/features/guest/GuestStory";
import { friendToken } from "@/lib/guest";
import "../../../g/guest.css";

// The title stays generic, like the link it came from.
export const metadata = {
  title: "Shared with me",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  if (!(await friendToken())) redirect("/sign-in");
  const result = await openInvitation(id, null, null);
  if ("error" in result && result.error === "failed")
    throw new Error("Shared story unavailable");
  return (
    <main className={"guest" + ("error" in result ? " guest-gone" : "")}>
      <Link href="/desk/shared" aria-label="Back to my Desk">
        <Wordmark />
      </Link>
      {"error" in result ? (
        <>
          <h1>This one’s been taken back.</h1>
          <p>
            The link has expired or been turned off, or you’re no longer on its
            list.
          </p>
          <Link className="button" href="/desk/shared">
            Back to my Desk
          </Link>
        </>
      ) : (
        <>
          <GuestStory token={id} spill="/desk/spill" {...result} />
          <footer className="guest-print">
            <a href={"/g/" + id + "/report"} target="_blank">
              Report this story
            </a>
          </footer>
        </>
      )}
    </main>
  );
}
