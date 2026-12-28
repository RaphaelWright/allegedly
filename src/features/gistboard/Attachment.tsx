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
  const [loaded, setLoaded] = useState(false);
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
          setLoaded(false);
          setUrl("");
          setAttempt((n) => n + 1);
        }}
      >
        Couldn’t open it. Tap to try again
      </button>
    );
  return (
    <>
      {!loaded && <p className="board-file" role="status">{kind === "voice" ? "Loading voice note…" : "Loading image…"}</p>}
      {url && (kind === "voice" ? (
        <audio
          controls
          preload="auto"
          src={url}
          aria-label={label}
          onLoadedMetadata={() => setLoaded(true)}
          onPlaying={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : (
        <picture>
          <img
            src={url}
            alt={label}
            referrerPolicy="no-referrer"
            style={{ maxWidth: "100%", maxHeight: 400 }}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </picture>
      ))}
    </>
  );
}
