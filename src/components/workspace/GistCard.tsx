import { SubmitButton } from "@/components/workspace/SubmitButton";
import type { z } from "zod";
import type { draft } from "@allegedly/contracts";
import { deleteDraft, saveDraft } from "@/app/desk/actions";
import { Icon } from "@/components/Icon";

export function GistCard({ gist }: { gist: z.infer<typeof draft> }) {
  return (
    <article className="draft-card">
      <a href={"/desk/gists/" + gist.id + (gist.slideCount ? "" : "/spill")}>
        <strong>{gist.title}</strong>
        <small>
          {gist.takenDown
            ? "TAKEN DOWN"
            : gist.published
              ? "PUBLISHED"
              : "DRAFT"}{" "}
          · {gist.slideCount ? gist.slideCount + " SLIDES" : "NOT BUILT YET"}
        </small>
        <span aria-hidden="true">
          <Icon name="right" alone />
        </span>
      </a>
      {(gist.published || gist.takenDown) && (
        <a className="button" href={"/desk/gists/" + gist.id + "/share"}>
          {gist.takenDown ? "See why" : "Links and sharing"}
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
          <SubmitButton className="text-link" pendingLabel="Saving title…">Save title</SubmitButton>
        </form>
        <details>
          <summary>Delete gist</summary>
          {gist.published && <p>Its links stop working too.</p>}
          <form action={deleteDraft}>
            <input type="hidden" name="id" value={gist.id} />
            <SubmitButton pendingLabel="Deleting gist…">Confirm deletion</SubmitButton>
          </form>
        </details>
      </details>
    </article>
  );
}
