"use client";
import { useEffect, useRef, useState } from "react";

async function fetchSound(src: string, signal: AbortSignal) {
  const response = await fetch(src, { signal });
  if (!response.ok) throw new Error("Voice note unavailable");
  return response.blob();
}

/**
 * A pinned voice note. It is fetched whole before it plays, because iPhones
 * and Safari only stream sound from servers that can send it in pieces.
 */
export function ClueVoice({ src, label }: { src: string; label: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const stop = new AbortController();
    let made = "";
    void (async () => {
      try {
        const sound = await fetchSound(src, stop.signal);
        if (stop.signal.aborted) return;
        made = URL.createObjectURL(sound);
        setUrl(made);
      } catch {
        if (!stop.signal.aborted) setFailed(true);
      }
    })();
    return () => {
      stop.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [src, attempt]);
  if (failed)
    return (
      <button
        type="button"
        className="text-link"
        onClick={() => {
          setFailed(false);
          setUrl("");
          setAttempt((n) => n + 1);
        }}
      >
        Couldn’t open this voice note. Tap to try again
      </button>
    );
  if (!url) return <p role="status">Loading voice note…</p>;
  return (
    <audio
      controls
      preload="metadata"
      src={url}
      aria-label={label}
      onError={() => setFailed(true)}
    />
  );
}

/** Plays a voice note straight from its card. Nothing loads until it is tapped. */
export function CluePlay({
  src,
  label,
  allow,
}: {
  src: string;
  label: string;
  /** False when the tap was really the end of a drag. */
  allow: () => boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const made = useRef("");
  const stop = useRef<AbortController>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "failed">(
    "idle",
  );
  useEffect(() => {
    const player = audio.current;
    return () => {
      stop.current?.abort();
      player?.pause();
      if (made.current) URL.revokeObjectURL(made.current);
      made.current = "";
    };
  }, [src]);
  async function toggle() {
    const player = audio.current;
    if (!player || state === "loading" || !allow()) return;
    if (!player.paused) return player.pause();
    for (const other of document.querySelectorAll("audio"))
      if (other !== player) other.pause();
    const { signal } = (stop.current = new AbortController());
    try {
      if (!made.current) {
        // Touching the player during the tap lets iPhones play it afterwards.
        player.load();
        setState("loading");
        const sound = await fetchSound(src, signal);
        if (signal.aborted) return;
        made.current = URL.createObjectURL(sound);
        player.src = made.current;
      }
      await player.play();
    } catch (error) {
      if (signal.aborted) return;
      const name = error instanceof DOMException ? error.name : "";
      // The phone wants a fresh tap, or it was paused at once. Both can retry.
      if (name === "NotAllowedError" || name === "AbortError")
        return setState("idle");
      if (made.current) URL.revokeObjectURL(made.current);
      made.current = "";
      setState("failed");
    }
  }
  return (
    <>
      <audio
        ref={audio}
        onPlay={() => setState("playing")}
        onPause={() => setState("idle")}
        onEnded={() => setState("idle")}
      />
      <button
        type="button"
        className="clue-play"
        aria-label={
          (state === "playing"
            ? "Pause "
            : state === "failed"
              ? "Won’t play. Try again: "
              : "Play ") + label
        }
        aria-busy={state === "loading"}
        onClick={() => void toggle()}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          {state === "playing" ? (
            <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
          ) : state === "failed" ? (
            <path
              d="M19 12a7 7 0 1 1-2-5M19 3v5h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
            />
          ) : (
            <path d="M7 3v18l14-9z" />
          )}
        </svg>
      </button>
    </>
  );
}
