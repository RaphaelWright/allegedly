"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StationIcon } from "./StationIcon";

const tabs = [
  { href: "/desk", label: "Desk", icon: "desk" },
  { href: "/desk/gists", label: "Gists", icon: "gists" },
  { href: "/desk/spill", label: "+ Spill", icon: null },
  { href: "/desk/inbox", label: "Inbox", icon: "inbox" },
  { href: "/desk/profile", label: "Profile", icon: "profile" },
] as const;

/** The bottom tabs. `news` is the Inbox count, or null when there is none. */
export function StationNav({ news }: { news: string | null }) {
  const path = usePathname();
  return (
    <nav className="station-nav" aria-label="Workspace">
      {tabs.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? "page" : undefined}
        >
          {icon && <StationIcon name={icon} />} {label}
          {icon === "inbox" && news && (
            <b className="news">
              {news}
              <span className="sr-only"> new</span>
            </b>
          )}
        </Link>
      ))}
    </nav>
  );
}
