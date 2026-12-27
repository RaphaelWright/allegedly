"use client";
import { useEffect, useState } from "react";
import { viewReceipt } from "@/app/desk/receipt-actions";

/** Shows a private picture or voice note. Its address only lasts a minute or two. */
export function Attachment({
  id,
  kind,
  label,
}: {
  id: string;
  kind: "image" | "voice";
  label: string;
}) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    viewReceipt(id).then(
      (ticket) => current && setUrl(ticket.url),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [id, attempt]);
  if (failed)
    return (
      <button
        type="button"
        className="board-file"
        onClick={() => {
          setFailed(false);
          setUrl("");
          setAttempt((n) => n + 1);
        }}
      >
        Couldn’t open it. Tap to try again
      </button>
    );
  if (!url) return <p className="board-file">Finding the file…</p>;
  return kind === "voice" ? (
    <audio
      controls
      // Loaded in full, because the address may expire before it is played.
      preload="auto"
      src={url}
      aria-label={label}
      onError={() => setFailed(true)}
    />
  ) : (
    <picture>
      <img
        src={url}
        alt={label}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    </picture>
  );
}
