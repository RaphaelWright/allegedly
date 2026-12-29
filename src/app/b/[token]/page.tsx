import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { viewedBoard } from "@allegedly/contracts";
import { legal } from "@/app/(legal)/legal";
import { Wordmark } from "@/components/Brand";
import { BoardView } from "@/features/cases/BoardView";
import { boardApi } from "@/lib/board";
import "../../desk/workspace.css";
import "@/features/cases/cases.css";

// The same words for every link. Nothing here may describe the case.
const title = "Something isn’t adding up.";
const description = "Someone wants you to see their board on Allegedly.";
// Set here because a page's own openGraph drops the inherited image.
const images = ["/opengraph-image.jpg"];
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
  const response = await boardApi(token);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Board service unavailable");
  const board = viewedBoard.parse(await response.json());
  return (
    <main className="workstation case-room case-look">
      <header className="station-head">
        {/* A new tab, so nobody loses the board. */}
        <a href="/" target="_blank" aria-label="Allegedly. home page">
          <Wordmark />
        </a>
      </header>
      <BoardView token={token} initial={board} />
      <footer className="case-print">
        <span>For people aged 18 and over.</span>
        <a href="/privacy" target="_blank">
          Privacy
        </a>
        <a href="/terms" target="_blank">
          Terms
        </a>
        <a
          href={
            "mailto:" +
            legal.contact +
            "?subject=" +
            encodeURIComponent("Reporting a case board") +
            "&body=" +
            encodeURIComponent("Paste the board’s link and say what’s wrong:\n")
          }
        >
          Report this board
        </a>
      </footer>
    </main>
  );
}
