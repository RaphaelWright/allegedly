"use client";
import { useCallback, useState, useTransition } from "react";
import type { StoryDocument } from "@allegedly/contracts";
import { openInvitation } from "@/app/g/[token]/actions";
import { Kiss, Spark, Wordmark } from "@/components/Brand";
import { StoryPlayer } from "../story/StoryPlayer";
import { guestImages } from "./images";

const errors = {
  pin: "That’s not the PIN. Check with whoever sent this.",
  locked: "Too many wrong PINs. This envelope is locked for a while.",
  gone: "This link has expired or been turned off. Ask for a new one.",
  failed: "Couldn’t open it. Check your connection and try again.",
};

// Move focus from the seal to the story for keyboards and screen readers.
const focus = (node: HTMLElement | null) => node?.focus();
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function Invitation({
  token,
  needsPin,
  spill,
}: {
  token: string;
  needsPin: boolean;
  spill: string;
}) {
  const [story, setStory] = useState<StoryDocument>();
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [load] = useState(() => guestImages(token));
  const preload = useCallback(
    (index: number) => {
      for (const e of story?.slides[index + 1]?.elements ?? [])
        if (e.type === "image") load(e.assetId).catch(() => {});
    },
    [story, load],
  );
  function open(form: FormData) {
    start(async () => {
      setError("");
      try {
        const pin = form.get("pin");
        const result = await openInvitation(token, pin ? String(pin) : null);
        if ("error" in result) return setError(errors[result.error]);
        // Let the flap lift before the story replaces it.
        setOpened(true);
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          await pause(600);
        setStory(result.story);
      } catch {
        setError(errors.failed);
      }
    });
  }
  if (story)
    return (
      <div className="guest-story" ref={focus} tabIndex={-1}>
        <StoryPlayer
          story={story}
          load={load}
          onSlide={preload}
          ending={
            <>
              <Kiss />
              <h2>Now it’s your turn.</h2>
              <p>You know you’ve got one.</p>
              <a className="button" href={spill}>
                Spill the tea ↗
              </a>
            </>
          }
        />
        <p className="guest-note">
          Between us, obviously. Votes stay on your screen for now.
        </p>
      </div>
    );
  return (
    <>
      <Wordmark />
      <form className="seal" action={open} data-open={opened || undefined}>
        <div className="seal-envelope" aria-hidden="true">
          <i className="seal-flap" />
          <Kiss />
        </div>
        <Spark />
        <p className="seal-stamp">You’ve been summoned</p>
        <h1>For your eyes only.</h1>
        {needsPin && (
          <label>
            PIN
            <input
              name="pin"
              required
              inputMode="numeric"
              autoComplete="off"
              pattern="[0-9]{4,8}"
              title="4 to 8 digits"
              maxLength={8}
            />
          </label>
        )}
        <p role="alert">{error}</p>
        <button className="button" disabled={busy}>
          {busy ? "You might want to sit down…" : "Break the seal"}
        </button>
      </form>
    </>
  );
}
