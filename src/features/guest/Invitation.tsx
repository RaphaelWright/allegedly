"use client";
import { useState, useTransition } from "react";
import type { Opened } from "@/app/g/[token]/actions";
import { openInvitation } from "@/app/g/[token]/actions";
import { Kiss, Spark, Wordmark } from "@/components/Brand";
import { GuestStory } from "./GuestStory";

const errors = {
  pin: "That’s not the PIN. Check with whoever sent this.",
  locked: "Too many wrong PINs. This envelope is locked for a while.",
  gone: "This link has expired or been turned off. Ask for a new one.",
  failed: "Couldn’t open it. Check your connection and try again.",
};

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
  const [story, setStory] = useState<Exclude<Opened, { error: string }>>();
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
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
        setStory(result);
      } catch {
        setError(errors.failed);
      }
    });
  }
  if (story) return <GuestStory token={token} spill={spill} {...story} />;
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
