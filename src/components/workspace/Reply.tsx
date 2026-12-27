"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { replyToComment } from "@/app/desk/share-actions";

export function Reply({
  gist,
  comment,
  name,
}: {
  gist: string;
  comment: string;
  name: string;
}) {
  const [text, setText] = useState("");
  const box = useRef<HTMLDetailsElement>(null);
  const [state, send, busy] = useActionState(
    async (
      last: Awaited<ReturnType<typeof replyToComment>>,
      form: FormData,
    ) => {
      const result = await replyToComment(gist, comment, last, form).catch(
        () => ({
          error: "That didn’t go through. Check your connection and try again.",
          sent: undefined,
        }),
      );
      // What they wrote stays put unless it was sent.
      if (!result.error) setText("");
      return result;
    },
    {},
  );
  useEffect(() => {
    if (state.sent && box.current) box.current.open = false;
  }, [state.sent]);
  return (
    <details ref={box}>
      <summary>Reply</summary>
      <form action={send}>
        <label>
          Your reply to {name}
          <textarea
            name="text"
            required
            rows={3}
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <small>Everyone on this link sees it, signed “The storyteller”.</small>
        <p className="reply-error" role="alert">
          {state.error}
        </p>
        <button className="button" disabled={busy}>
          {busy ? "Filing…" : "Send reply"}
        </button>
      </form>
    </details>
  );
}
