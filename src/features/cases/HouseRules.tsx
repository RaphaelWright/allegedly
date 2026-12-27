import Link from "next/link";

/** Shown wherever someone starts or joins a case. */
export function HouseRules() {
  return (
    <aside className="case-rules">
      <strong>Good detectives play fair.</strong>
      <p>
        Pin what you saw, what you were sent and what you were told. Don’t
        follow anyone, get into their phone or accounts, or post their address
        or number. Nicknames work best. <Link href="/terms">House rules</Link>
      </p>
    </aside>
  );
}
