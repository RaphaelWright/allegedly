import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/Brand";
import { Avatar } from "@/components/workspace/Avatar";
import { Live } from "@/components/workspace/Live";
import { Pwa } from "@/components/workspace/Pwa";
import { StationIcon } from "@/components/workspace/StationIcon";
import { StationNav } from "@/components/workspace/StationNav";
import { getInbox, getProfile } from "@/lib/workspace";
import "../workspace.css";

export const metadata = { robots: { index: false, follow: false } };

/** The header and bottom tabs stay put while the page between them changes. */
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, inbox] = await Promise.all([getProfile(), getInbox()]);
  if (!user.username) redirect("/onboarding");
  const total = (inbox?.items ?? []).reduce(
    (sum, item) =>
      sum + item.comments + item.votes + item.reactions + item.waiting,
    0,
  );
  const news = total ? (total > 99 ? "99+" : String(total)) : null;
  return (
    <main className="workstation">
      <Live />
      <Pwa />
      <header className="station-head">
        <Link href="/desk" aria-label="My Desk">
          <Wordmark />
        </Link>
        <Link
          className="station-bell"
          aria-label={news ? "Notifications, " + news + " new" : "Notifications"}
          href="/desk/inbox"
        >
          <StationIcon name="bell" />
          {news && <b className="news">{news}</b>}
        </Link>
        <Link href="/desk/profile" aria-label="My profile" className="monogram">
          <Avatar name={user.displayName} version={user.avatar} />
        </Link>
      </header>
      {children}
      <StationNav news={news} />
    </main>
  );
}
