"use client";
import { useEffect, useRef, useState } from "react";
import type { StoryElement } from "@allegedly/contracts";
import type { LoadAsset } from "./StoryCanvas";

const bars = 30;
/** Decorative bars. They come from the ID, so they stay the same every time. */
const wave = (id: string) =>
  Array.from({ length: bars }, (_, i) => {
    const code = id.charCodeAt((i * 7) % id.length) + i * 13;
    return 25 + ((code * 37) % 75);
  });
export const clock = (seconds: number) =>
  Math.floor(seconds / 60) +
  ":" +
  String(Math.floor(seconds % 60)).padStart(2, "0");

export function VoiceNote({
  element: e,
  load,
  low,
}: {
  element: Extract<StoryElement, { type: "audio" }>;
  load: LoadAsset;
  /** Near the bottom of the slide, so the words open upwards. */
  low: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);
  useEffect(() => {
    let current = true;
    load(e.assetId).then(
      (ticket) => current && setUrl(ticket.url),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [e.assetId, load, attempt]);
  useEffect(() => {
    const player = audio.current;
    // Leaving the slide stops the sound.
    return () => player?.pause();
  }, []);

  function toggle() {
    const player = audio.current;
    if (!player) return;
    if (failed) {
      setFailed(false);
      setUrl("");
      setAttempt((n) => n + 1);
      return;
    }
    if (!player.paused) return player.pause();
    for (const other of document.querySelectorAll("audio"))
      if (other !== player) other.pause();
    player.play().catch((error: unknown) => {
      // Pausing straight away also lands here, and is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setFailed(true);
    });
  }
  const done = length ? time / length : 0;
  return (
    <>
      <audio
        ref={audio}
        src={url || undefined}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setTime(0);
        }}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onDurationChange={(event) =>
          Number.isFinite(event.currentTarget.duration) &&
          setLength(event.currentTarget.duration)
        }
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
      />
      <button
        className="voice-play"
        disabled={!url && !failed}
        aria-label={
          (failed ? "Try again: " : playing ? "Pause: " : "Play: ") + e.title
        }
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          {failed ? (
            <path
              d="M19 12a7 7 0 1 1-2-5M19 3v5h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
            />
          ) : playing ? (
            <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
          ) : (
            <path d="M7 3v18l14-9z" />
          )}
        </svg>
      </button>
      <div className="voice-body">
        <strong>{e.title}</strong>
        <div className="voice-track">
          <span className="voice-wave" aria-hidden="true">
            {wave(e.id).map((height, i) => (
              <i
                key={i}
                className={(i + 0.5) / bars <= done ? "heard" : undefined}
                style={{ height: height + "%" }}
              />
            ))}
          </span>
          <input
            type="range"
            aria-label={"Position in " + e.title}
            aria-valuetext={clock(time) + " of " + clock(length)}
            min={0}
            max={length || 1}
            step={0.1}
            value={time}
            disabled={!length}
            onKeyDown={(event) => event.stopPropagation()}
            onChange={(event) => {
              const to = Number(event.target.value);
              if (audio.current) audio.current.currentTime = to;
              setTime(to);
            }}
          />
        </div>
        <div className="voice-foot">
          <span role="status">
            {failed
              ? "Won’t play. Tap to try again"
              : clock(playing || time ? time : length)}
          </span>
          {e.transcript && (
            <button
              aria-expanded={reading}
              onClick={() => setReading((open) => !open)}
            >
              {reading ? "Close" : "Read it"}
            </button>
          )}
        </div>
      </div>
      {reading && (
        <p
          className="voice-words"
          data-low={low ? "" : undefined}
          tabIndex={0}
          role="region"
          aria-label={"Words of " + e.title}
        >
          {e.transcript}
        </p>
      )}
    </>
  );
}
