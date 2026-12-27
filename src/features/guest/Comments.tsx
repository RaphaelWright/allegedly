"use client";
import { Icon } from "@/components/Icon";
import { useState } from "react";
import type { Social } from "@allegedly/contracts";
import { comment, removeComment, type Answered } from "@/app/g/[token]/actions";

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
  save: (work: () => Promise<Answered>, done?: () => void) => void;
}) {
  const [name, setName] = useState(social.name ?? "");
  const [text, setText] = useState("");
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
              {item.mine && (
                <button
                  className="text-link"
                  disabled={busy}
                  aria-label={"Delete your comment: " + item.text}
                  onClick={() => save(() => removeComment(token, item.id))}
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>Nobody’s said anything yet. Suspicious.</p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(
            () => comment(token, { name, text }),
            () => setText(""),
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
          Your verdict
          <textarea
            required
            rows={3}
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button className="button" disabled={busy}>
          {busy ? (
            "Filing…"
          ) : (
            <>
              Say it
              <Icon name="out" />
            </>
          )}
        </button>
        <small>
          Everyone with this link can read this, and so can the person who made
          the story.
        </small>
      </form>
    </section>
  );
}
