import Link from "next/link";
import { Kiss } from "../Brand";
import "./personnel-file.css";

/** The signed-in person's staff card, with links to what they have on file. */
export function PersonnelFile({
  displayName,
  username,
  aesthetic,
  published,
  drafts,
  receipts,
}: {
  displayName: string | null;
  username: string | null;
  aesthetic: string | null;
  published: number;
  drafts: number;
  receipts: number;
}) {
  const records = [
    ["gists", published === 1 ? "Gist" : "Gists", published],
    ["drafts", drafts === 1 ? "Draft" : "Drafts", drafts],
    ["receipts", receipts === 1 ? "Receipt" : "Receipts", receipts],
  ] as const;
  return (
    <>
      <article className="staff-card">
        <p className="staff-strip">The Department</p>
        <div className="staff-photo" aria-hidden="true">
          <span>{displayName?.slice(0, 1)}</span>
          <Kiss />
        </div>
        <div className="staff-details">
          <h2>{displayName}</h2>
          <p className="staff-handle">@{username}</p>
          {aesthetic && (
            <dl>
              <dt>Storytelling style</dt>
              <dd>{aesthetic}</dd>
            </dl>
          )}
        </div>
        <p className="staff-stamp">Cleared for gist</p>
      </article>
      <nav className="staff-records" aria-label="On file">
        {records.map(([key, label, count]) => (
          <Link key={key} href={"/desk/" + key} data-record={key}>
            <b>{count}</b> <span>{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
