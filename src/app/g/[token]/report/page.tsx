import type { Metadata } from "next";
import { Wordmark } from "@/components/Brand";
import { ReportForm } from "@/features/guest/ReportForm";
import "../../guest.css";

export const metadata: Metadata = {
  title: "Report a story · Allegedly.",
  description: "Tell us if a private story breaks the rules.",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <main className="guest">
      <Wordmark />
      <ReportForm token={token} />
    </main>
  );
}
