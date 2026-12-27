import Link from "next/link";
import type { z } from "zod";
import type {
  CaseListing,
  draft,
  profile,
  receipt,
  SharedGist,
} from "@allegedly/contracts";
import { Icon } from "@/components/Icon";
import { Arrow, Kiss } from "../Brand";
import { GistCard } from "./GistCard";
import "@/features/cases/cases.css";

export function Desk({
  user,
  gists,
  receipts,
  shared,
  cases,
}: {
  user: z.infer<typeof profile>;
  gists: z.infer<typeof draft>[];
  receipts: z.infer<typeof receipt>[];
  shared: SharedGist[] | null;
  cases: CaseListing[] | null;
}) {
  const news = cases?.reduce((sum, file) => sum + file.news, 0);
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
      <Link className="case-door" href="/desk/cases">
        <strong>Detective Mode</strong>
        <span>
          {cases?.length
            ? cases.length + (cases.length > 1 ? " open cases" : " open case")
            : "Pin the clues. Connect the dots. Bring the girls."}
        </span>
        {Boolean(news) && (
          <b className="news">
            {news}
            <span className="sr-only"> new</span>
          </b>
        )}
      </Link>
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
