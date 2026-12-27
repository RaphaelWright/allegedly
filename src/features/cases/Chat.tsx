"use client";
import { useEffect, useRef, useState } from "react";
import type { CaseBoard } from "@allegedly/contracts";
import { date, useDevice } from "@/components/workspace/device";

export function Chat({
  board,
  busy,
  onSay,
  onUnsay,
  onPin,
}: {
  board: CaseBoard;
  busy: boolean;
  /** True once it was sent. */
  onSay: (text: string) => Promise<boolean>;
  onUnsay: (id: string) => void;
  onPin: (text: string) => void;
}) {
  const device = useDevice();
  const [text, setText] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const last = board.messages.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight);
  }, [last]);
  return (
    <div className="case-chat">
      {board.messages.length ? (
        <ol
          ref={list}
          tabIndex={0}
          aria-label="Messages"
          aria-live="polite"
          aria-relevant="additions"
        >
          {board.messages.map((m) => (
            <li key={m.id} data-mine={m.mine || undefined}>
              <small>
                {m.mine ? "You" : m.by}
                {device && " · " + date(m.at)}
              </small>
              <p>{m.text}</p>
              <div>
                <button
                  type="button"
                  className="text-link"
                  aria-label={"Pin it: " + m.text.slice(0, 50)}
                  onClick={() => onPin(m.text)}
                >
                  Pin it
                </button>
                {(m.mine || board.lead) && (
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy}
                    aria-label={"Delete: " + m.text.slice(0, 50)}
                    onClick={() => onUnsay(m.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p>Quiet in here. Say something, or ask who’s got receipts.</p>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          // What they wrote stays put unless it was sent.
          if (text.trim() && (await onSay(text))) setText("");
        }}
      >
        <label>
          Message the squad
          <textarea
            rows={2}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button className="button" disabled={busy || !text.trim()}>
          Send
        </button>
      </form>
      <p className="case-small">
        The chat keeps the last 300 messages. Pin anything that matters.
      </p>
    </div>
  );
}
