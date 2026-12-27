import { Icon } from "@/components/Icon";
import type { z } from "zod";
import type {
  draft,
  Inbox as Contents,
  profile,
  receipt,
  SharedGist,
} from "@allegedly/contracts";
import { deleteDraft, logout, saveDraft } from "@/app/desk/actions";
import { Inbox } from "./Inbox";
import { Live } from "./Live";
import { Receipts } from "./Receipts";
import { Shared } from "./Shared";
import { StationIcon } from "./StationIcon";
import { Wordmark, Kiss, Arrow } from "../Brand";

const folders = [
  ["gists", "My Gists"],
  ["drafts", "Drafts"],
  ["shared", "Shared With Me"],
  ["receipts", "Receipts"],
] as const;
function GistCard({ gist }: { gist: z.infer<typeof draft> }) {
  return (
    <article className="draft-card">
      <a href={"/desk/gists/" + gist.id + (gist.slideCount ? "" : "/spill")}>
        <strong>{gist.title}</strong>
        <small>
          {gist.published ? "PUBLISHED" : "DRAFT"} ·{" "}
          {gist.slideCount ? gist.slideCount + " SLIDES" : "NOT BUILT YET"}
        </small>
        <span aria-hidden="true">
          <Icon name="right" alone />
        </span>
      </a>
      {gist.published && (
        <a className="button" href={"/desk/gists/" + gist.id + "/share"}>
          Links and sharing
          <Icon name="out" />
        </a>
      )}
      {gist.published && gist.waiting > 0 && (
        <p className="card-waiting">{gist.waiting} waiting to be let in</p>
      )}
      {gist.published && (
        <a
          className="text-link card-link"
          href={"/desk/gists/" + gist.id + "/responses"}
        >
          What the girls said
        </a>
      )}
      <details>
        <summary>Rename or delete</summary>
        <form action={saveDraft}>
          <input type="hidden" name="id" value={gist.id} />
          <label>
            Title
            <input
              name="title"
              defaultValue={gist.title}
              required
              maxLength={120}
            />
          </label>
          {gist.published && (
            <small>Friends see the new title when you republish.</small>
          )}
          <button className="text-link">Save title</button>
        </form>
        <details>
          <summary>Delete gist</summary>
          {gist.published && <p>Its links stop working too.</p>}
          <form action={deleteDraft}>
            <input type="hidden" name="id" value={gist.id} />
            <button>Confirm deletion</button>
          </form>
        </details>
      </details>
    </article>
  );
}

export function Desk({
  user,
  drafts: all,
  folder,
  receipts,
  inbox,
  shared,
}: {
  user: z.infer<typeof profile>;
  drafts: z.infer<typeof draft>[];
  folder: string;
  receipts: z.infer<typeof receipt>[];
  inbox: Contents | null;
  shared: SharedGist[] | null;
}) {
  const news = (inbox?.items ?? []).reduce(
    (sum, item) =>
      sum + item.comments + item.votes + item.reactions + item.waiting,
    0,
  );
  const count = news > 99 ? "99+" : String(news);
  const drafts = all.filter((gist) => !gist.published);
  const published = all.filter((gist) => gist.published);
  const selected = folders.find(([key]) => key === folder);
  return (
    <main className="workstation">
      <Live />
      <header className="station-head">
        <a href="/desk">
          <Wordmark />
        </a>
        <a
          className="station-bell"
          aria-label={
            news ? "Notifications, " + count + " new" : "Notifications"
          }
          href="?folder=inbox#file"
        >
          <StationIcon name="bell" />
          {news > 0 && <b className="news">{count}</b>}
        </a>
        <a
          href="?folder=profile#file"
          aria-label="My profile"
          className="monogram"
        >
          {user.displayName?.slice(0, 1)}
        </a>
      </header>
      <section className="greeting">
        <Kiss />
        <h1>Hey, {user.displayName?.split(/\s+/)[0]}.</h1>
        <p>Anything we should know?</p>
        <Arrow />
      </section>
      <div className="file-grid">
        {folders.map(([key, label]) => (
          <a
            key={key}
            className={"file-item file-" + key}
            href={"?folder=" + key + "#file"}
            aria-current={folder === key ? "page" : undefined}
          >
            <span className="back-panel" />
            <span className="folder-insert" />
            <span className="file-print" aria-hidden="true" />
            <span className="front-panel" />
            <span className="fastener" aria-hidden="true" />
            <strong>{label}</strong>
            {key === "receipts" && <small>{receipts.length}</small>}
            {key === "shared" && Boolean(shared?.length) && (
              <small>{shared?.length}</small>
            )}
            {key === "gists" && <small>{published.length}</small>}
            {key === "drafts" && <small>{drafts.length}</small>}
          </a>
        ))}
      </div>
      <section id="file" className="file-content">
        <h2>
          {folder === "spill"
            ? "What are we calling this situation?"
            : folder === "profile"
              ? "Personnel file"
              : folder === "inbox"
                ? "Inbox"
                : selected?.[1] || "Pick up where you left off."}
        </h2>
        {folder === "spill" ? (
          <form action={saveDraft}>
            <label>
              Gist title
              <input name="title" maxLength={120} required />
            </label>
            <button className="button">
              Start a draft
              <Icon name="out" />
            </button>
          </form>
        ) : folder === "profile" ? (
          <>
            <p>
              {user.displayName} · @{user.username}
            </p>
            <p>{user.aesthetic}</p>
            <form action={logout}>
              <button className="text-link">Sign out</button>
            </form>
          </>
        ) : folder === "receipts" ? (
          <Receipts items={receipts} />
        ) : folder === "gists" ? (
          <>
            {published.map((d) => (
              <GistCard key={d.id} gist={d} />
            ))}
            {!published.length && (
              <p>
                Nothing published yet. Open a draft and summon the girls when
                it’s ready.{" "}
                <a className="text-link" href="?folder=drafts#file">
                  See my drafts
                  <Icon name="out" />
                </a>
              </p>
            )}
          </>
        ) : folder === "inbox" ? (
          <Inbox inbox={inbox} />
        ) : folder === "shared" ? (
          <Shared items={shared} />
        ) : (
          <>
            {(folder === "drafts" ? drafts : drafts.slice(0, 3)).map((d) => (
              <GistCard key={d.id} gist={d} />
            ))}
            {!drafts.length && (
              <p>
                Life’s been peaceful lately?{" "}
                <a className="text-link" href="?folder=spill#file">
                  Start your first draft
                  <Icon name="out" />
                </a>
              </p>
            )}
          </>
        )}
      </section>
      <nav className="station-nav" aria-label="Workspace">
        {[
          ["", "Desk"],
          ["gists", "Gists"],
          ["spill", "+ Spill"],
          ["inbox", "Inbox"],
          ["profile", "Profile"],
        ].map(([key, label]) => (
          <a
            key={label}
            aria-current={folder === key ? "page" : undefined}
            href={key ? "?folder=" + key + "#file" : "/desk"}
          >
            {key !== "spill" && (
              <StationIcon
                name={(key || "desk") as "desk" | "gists" | "inbox" | "profile"}
              />
            )}{" "}
            {label}
            {key === "inbox" && news > 0 && (
              <b className="news">
                {count}
                <span className="sr-only"> new</span>
              </b>
            )}
          </a>
        ))}
      </nav>
    </main>
  );
}
