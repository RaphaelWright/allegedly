"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useKeyboard } from "./keyboard";
import { StationIcon } from "./StationIcon";

const tabs = [
  { href: "/desk", label: "Desk", icon: "desk" },
  { href: "/desk/gists", label: "Gists", icon: "gists" },
  { href: "/desk/spill", label: "+ Spill", icon: null },
  { href: "/desk/inbox", label: "Inbox", icon: "inbox" },
  { href: "/desk/profile", label: "Profile", icon: "profile" },
] as const;

function TabLabel({ label, icon }: Pick<(typeof tabs)[number], "icon" | "label">) {
  const { pending } = useLinkStatus();
  return (
    <>
      {pending ? <span className="loading-mark" aria-hidden="true" /> : icon && <StationIcon name={icon} />}
      {" "}{label}
      {pending && <span className="sr-only" role="status">Opening {label}</span>}
    </>
  );
}

/** The bottom tabs. `news` is the Inbox count, or null when there is none. */
export function StationNav({ news }: { news: string | null }) {
  const path = usePathname();
  const typing = useKeyboard();
  return (
    <nav className="station-nav" aria-label="Workspace" hidden={typing}>
      {tabs.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? "page" : undefined}
        >
          <TabLabel label={label} icon={icon} />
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
