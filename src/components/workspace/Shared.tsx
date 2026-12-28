import { SubmitButton } from "@/components/workspace/SubmitButton";
import type { SharedGist } from "@allegedly/contracts";
import { dropShared } from "@/app/desk/shared-actions";
import { Icon } from "@/components/Icon";

export function Shared({ items }: { items: SharedGist[] | null }) {
  if (!items)
    return (
      <p role="alert">
        Something isn’t adding up. These didn’t load, so try again in a minute.
      </p>
    );
  if (!items.length)
    return (
      <p>
        Nobody’s told you anything yet. When a friend sends a link, open it
        while you’re signed in and tap “Keep it on my Desk” at the end.
      </p>
    );
  return (
    <>
      {items.map((gist) => (
        <article className="draft-card" key={gist.id}>
          <a href={"/desk/shared/" + gist.id}>
            <strong>{gist.title}</strong>
            <small>
              {gist.step
                ? "SLIDE " + gist.step + " OF " + gist.slides
                : gist.finished
                  ? "WATCHED"
                  : gist.slides + " SLIDES"}
            </small>
            <span aria-hidden="true">
              <Icon name="right" alone />
            </span>
          </a>
          <details>
            <summary>Take it off my Desk</summary>
            <p>You can still open it from your friend’s link.</p>
            <form action={dropShared}>
              <input type="hidden" name="id" value={gist.id} />
              <SubmitButton pendingLabel="Removing gist…"
                className="text-link"
                aria-label={"Take " + gist.title + " off my Desk"}
              >
                Yes, take it off
              </SubmitButton>
            </form>
          </details>
        </article>
      ))}
      <p>Gists leave this folder when their link expires or is turned off.</p>
    </>
  );
}
