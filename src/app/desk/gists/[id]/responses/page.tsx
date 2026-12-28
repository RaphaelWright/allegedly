import { SubmitButton } from "@/components/workspace/SubmitButton";
import { deleteComment, removeCommenter } from "@/app/desk/share-actions";
import { Wordmark } from "@/components/Brand";
import { Live } from "@/components/workspace/Live";
import { Seen } from "@/components/workspace/Inbox";
import { Reply } from "@/components/workspace/Reply";
import { getResponses } from "@/lib/workspace";
import "../../../workspace.css";

/** Delete one comment or reply, or remove whoever wrote it. */
function Remove({
  gist,
  comment,
  guest,
  name,
  replies = 0,
}: {
  gist: string;
  comment: string;
  guest?: string | null;
  name: string;
  replies?: number;
}) {
  return (
    <details>
      <summary>{guest ? "Delete or remove" : "Delete"}</summary>
      <form action={deleteComment}>
        <input type="hidden" name="gist" value={gist} />
        <input type="hidden" name="comment" value={comment} />
        <SubmitButton pendingLabel="Deleting comment…"
          className="text-link"
          aria-label={"Delete the comment from " + name}
        >
          Delete this comment
        </SubmitButton>
        {replies > 0 && <small>The replies under it go too.</small>}
      </form>
      {guest && (
        <form action={removeCommenter}>
          <input type="hidden" name="gist" value={gist} />
          <input type="hidden" name="guest" value={guest} />
          <SubmitButton pendingLabel="Removing person…"
            className="text-link"
            aria-label={"Remove " + name + " from this link"}
          >
            Remove this person
          </SubmitButton>
          <small>
            Takes away their access, votes, stickers and comments, with any
            replies to them.
          </small>
        </form>
      )}
    </details>
  );
}

export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { asOf, title, published, polls, reactions, comments } =
    await getResponses(id);
  return (
    <main className="workstation intake">
      <Live />
      <header className="station-head">
        <a href="/desk" aria-label="Back to my Desk">
          <Wordmark />
        </a>
        <a className="text-link" href={"/desk/gists/" + id + "/share"}>
          Links
        </a>
      </header>
      {asOf && <Seen gist={id} asOf={asOf} />}
      <div className="share responses">
        <h1>The girls have spoken.</h1>
        <p className="share-title">{title}</p>
        {!published && (
          <p>This gist isn’t published, so nobody can answer right now.</p>
        )}
        {polls.map((poll, i) => {
          const total = poll.options.reduce((sum, o) => sum + o.votes, 0);
          return (
            <section className="paper-sheet" key={i}>
              <h2>{poll.question}</h2>
              <ul className="tally">
                {poll.options.map((option) => (
                  <li key={option.label}>
                    <span>{option.label}</span>
                    <b>{option.votes}</b>
                    <i
                      aria-hidden="true"
                      style={{
                        width: (total ? option.votes / total : 0) * 100 + "%",
                      }}
                    />
                  </li>
                ))}
              </ul>
              <small>
                {total} {total === 1 ? "VOTE" : "VOTES"}, NO NAMES
              </small>
            </section>
          );
        })}
        <section>
          <h2>Reactions</h2>
          {reactions.length ? (
            <ul className="share-links">
              {reactions.map((row) => (
                <li key={row.slide}>
                  <small>SLIDE {row.slide}</small>
                  <span className="reaction-row">
                    {Object.entries(row.counts).map(([sticker, count]) => (
                      <span key={sticker}>
                        {sticker} <b>{count}</b>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No stickers yet.</p>
          )}
        </section>
        <section>
          <h2>Comments</h2>
          {comments.length ? (
            <ul className="share-links">
              {comments.map((comment) => (
                <li key={comment.id}>
                  <strong>{comment.name}</strong>
                  <small>VIA {comment.link}</small>
                  <p>{comment.text}</p>
                  {comment.replies.length > 0 && (
                    <ul className="replies">
                      {comment.replies.map((reply) => (
                        <li key={reply.id}>
                          <strong>{reply.guest ? reply.name : "You"}</strong>
                          <p>{reply.text}</p>
                          <Remove
                            gist={id}
                            comment={reply.id}
                            guest={reply.guest}
                            name={reply.guest ? reply.name : "you"}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                  {comment.canReply && (
                    <Reply gist={id} comment={comment.id} name={comment.name} />
                  )}
                  <Remove
                    gist={id}
                    comment={comment.id}
                    guest={comment.guest}
                    name={comment.name}
                    replies={comment.replies.length}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p>Nobody’s said anything yet. Suspicious.</p>
          )}
        </section>
      </div>
    </main>
  );
}
