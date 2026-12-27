import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { guestInvitation } from "@allegedly/contracts";
import { Invitation } from "@/features/guest/Invitation";
import { friendToken, guestApi } from "@/lib/guest";
import "../guest.css";

// The same words for every link. Nothing here may describe the story.
const title = "You’ve been summoned.";
// Set here because a page's own openGraph drops the inherited image.
const images = ["/opengraph-image.jpg"];
const description = "Someone sent you a private gist on Allegedly.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", images },
  twitter: { card: "summary_large_image", title, description, images },
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const response = await guestApi(token, "invitation");
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Invitation service unavailable");
  const invitation = guestInvitation.parse(await response.json());
  const friend = Boolean(await friendToken());
  const signUp = process.env.NEXT_PUBLIC_WORKSPACE_ENABLED === "true";
  return (
    <main className="guest">
      <Invitation
        token={token}
        {...invitation}
        friend={friend}
        spill={friend ? "/desk/spill" : signUp ? "/sign-up" : "/"}
      />
      {/* New tabs, so nobody loses their place in the story. */}
      <footer className="guest-print">
        <span>For people aged 18 and over.</span>{" "}
        <a href="/privacy" target="_blank">
          Privacy
        </a>
        <a href="/terms" target="_blank">
          Terms
        </a>
        <a href={"/g/" + token + "/report"} target="_blank">
          Report this story
        </a>
      </footer>
    </main>
  );
}
