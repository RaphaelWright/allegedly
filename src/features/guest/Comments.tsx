"use client";
import { Icon } from "@/components/Icon";
import { useState } from "react";
import type { Social } from "@allegedly/contracts";
import { comment, removeComment, type Answered } from "@/app/g/[token]/actions";

type Save = (work: () => Promise<Answered>, done?: () => void) => void;

/** Shown after the last slide, so the thread cannot spoil the story. */
export function Comments({
  token,
  social,
  busy,
  save,
}: {
  token: string;
  social: Social;
  busy: boolean;
  save: Save;
}) {
  // Shared, so a name typed once is there for every reply.
  const [name, setName] = useState(social.name ?? "");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const remove = (item: { id: string; text: string }, replies = 0) => (
    <button
      className="text-link"
      disabled={busy}
      aria-label={
        "Delete your comment" +
        (replies ? " and its replies" : "") +
        ": " +
        item.text
      }
      onClick={() => save(() => removeComment(token, item.id))}
    >
      {replies ? "Delete with replies" : "Delete"}
    </button>
  );
  const write = { token, busy, save, name, setName };
  return (
    <section
      id="comments"
      className="comments"
      aria-labelledby="comments-heading"
      tabIndex={-1}
    >
      <h2 id="comments-heading">The girls have spoken.</h2>
      {social.comments.length ? (
        <ul>
          {social.comments.map((item) => (
            <li key={item.id} data-mine={item.mine || undefined}>
              <strong>{item.name}</strong>
              <p>{item.text}</p>
              {item.replies.length > 0 && (
                <ul className="replies" aria-label={"Replies to " + item.name}>
                  {item.replies.map((reply) => (
                    <li
                      key={reply.id}
                      data-mine={reply.mine || undefined}
                      data-creator={reply.creator || undefined}
                    >
                      <strong>
                        {reply.name}
                        {reply.creator && (
                          <span className="sr-only">, who made this</span>
                        )}
                      </strong>
                      <p>{reply.text}</p>
                      {reply.mine && remove(reply)}
                    </li>
                  ))}
                </ul>
              )}
              <div className="comment-actions">
                <button
                  className="text-link"
                  aria-expanded={replyTo === item.id}
                  aria-label={"Reply to " + item.name + ": " + item.text}
                  onClick={() =>
                    setReplyTo(replyTo === item.id ? null : item.id)
                  }
                >
                  {replyTo === item.id ? "Never mind" : "Reply"}
                </button>
                {item.mine && remove(item, item.replies.length)}
              </div>
              {replyTo === item.id && (
                <Write
                  {...write}
                  label={"Your reply to " + item.name}
                  replyTo={item.id}
                  onSent={() => setReplyTo(null)}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>Nobody’s said anything yet. Suspicious.</p>
      )}
      <Write {...write} label="Your verdict">
        <small>
          Everyone with this link can read this, and so can the person who made
          the story.
        </small>
      </Write>
    </section>
  );
}

function Write({
  token,
  busy,
  save,
  name,
  setName,
  label,
  replyTo,
  onSent,
  children,
}: {
  token: string;
  busy: boolean;
  save: Save;
  name: string;
  setName: (name: string) => void;
  label: string;
  replyTo?: string;
  onSent?: () => void;
  children?: React.ReactNode;
}) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(
          () => comment(token, { name, text, replyTo }),
          () => {
            setText("");
            onSent?.();
          },
        );
      }}
    >
      <label>
        Your name
        <input
          required
          maxLength={30}
          autoComplete="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        {label}
        <textarea
          required
          rows={3}
          maxLength={300}
          // Opening a reply is a request to type in it.
          autoFocus={Boolean(replyTo)}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button className="button" disabled={busy}>
        {busy ? (
          "Filing…"
        ) : (
          <>
            {replyTo ? "Send reply" : "Say it"}
            <Icon name="out" />
          </>
        )}
      </button>
      {children}
    </form>
  );
}
