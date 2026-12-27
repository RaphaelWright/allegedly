import { deleteComment } from "@/app/desk/share-actions";
import { Wordmark } from "@/components/Brand";
import { getResponses } from "@/lib/workspace";
import "../../../workspace.css";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { title, published, polls, reactions, comments } =
    await getResponses(id);
  return (
    <main className="workstation intake">
      <header className="station-head">
        <a href="/desk" aria-label="Back to my Desk">
          <Wordmark />
        </a>
        <a className="text-link" href={"/desk/gists/" + id + "/share"}>
          Links
        </a>
      </header>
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
                  <details>
                    <summary>Delete</summary>
                    <form action={deleteComment}>
                      <input type="hidden" name="gist" value={id} />
                      <input type="hidden" name="comment" value={comment.id} />
                      <button
                        className="text-link"
                        aria-label={"Delete the comment from " + comment.name}
                      >
                        Yes, delete it
                      </button>
                    </form>
                  </details>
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
