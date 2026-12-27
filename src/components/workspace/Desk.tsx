import Link from "next/link";
import type { z } from "zod";
import type {
  draft,
  profile,
  receipt,
  SharedGist,
} from "@allegedly/contracts";
import { Icon } from "@/components/Icon";
import { Arrow, Kiss } from "../Brand";
import { GistCard } from "./GistCard";

export function Desk({
  user,
  gists,
  receipts,
  shared,
}: {
  user: z.infer<typeof profile>;
  gists: z.infer<typeof draft>[];
  receipts: z.infer<typeof receipt>[];
  shared: SharedGist[] | null;
}) {
  const drafts = gists.filter((gist) => !gist.published);
  const folders = [
    ["gists", "My Gists", gists.length - drafts.length],
    ["drafts", "Drafts", drafts.length],
    // No count when empty, or when it could not load.
    ["shared", "Shared With Me", shared?.length || null],
    ["receipts", "Receipts", receipts.length],
  ] as const;
  return (
    <>
      <section className="greeting">
        <Kiss />
        <h1>Hey, {user.displayName?.split(/\s+/)[0]}.</h1>
        <p>Anything we should know?</p>
        <Arrow />
      </section>
      <div className="file-grid">
        {folders.map(([key, label, count]) => (
          <Link
            key={key}
            className={"file-item file-" + key}
            href={"/desk/" + key}
          >
            <span className="back-panel" />
            <span className="folder-insert" />
            <span className="file-print" aria-hidden="true" />
            <span className="front-panel" />
            <span className="fastener" aria-hidden="true" />
            <strong>{label}</strong>
            {count !== null && <small>{count}</small>}
          </Link>
        ))}
      </div>
      <section className="file-content">
        <h2>Pick up where you left off.</h2>
        {drafts.slice(0, 3).map((gist) => (
          <GistCard key={gist.id} gist={gist} />
        ))}
        {!drafts.length && (
          <p>
            Life’s been peaceful lately?{" "}
            <Link className="text-link" href="/desk/spill">
              Start your first draft
              <Icon name="out" />
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
