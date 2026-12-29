"use client";
import { useCallback, useState, useTransition } from "react";
import type { z } from "zod";
import type { guestInvitation } from "@allegedly/contracts";
import type { Opened } from "@/app/g/[token]/actions";
import { checkInvitation, openInvitation } from "@/app/g/[token]/actions";
import { Kiss, Spark, Wordmark } from "@/components/Brand";
import { useLive } from "../live";
import { GuestStory } from "./GuestStory";

const errors = {
  pin: "That’s not the PIN. Check with whoever sent this.",
  locked: "Too many wrong PINs. This envelope is locked for a while.",
  slow: "Lots of people are opening this right now. Try again in ten minutes.",
  name: "They’re asking for names now. Reload the page and add yours.",
  gone: "This link has expired or been turned off. Ask for a new one.",
  closed: "That isn’t available on this link.",
  failed: "Couldn’t open it. Check your connection and try again.",
};

const recheck = 8000;
/** Shown until the creator answers. It asks again while the tab is open. */
function Waiting({
  token,
  onAnswer,
}: {
  token: string;
  onAnswer: (state: "in" | "removed" | "gone") => void;
}) {
  const [message, setMessage] = useState("");
  const [checking, startCheck] = useTransition();
  const check = useCallback(
    async (asked: boolean) => {
      try {
        const state = await checkInvitation(token);
        if (state === "in" || state === "removed" || state === "gone")
          return onAnswer(state);
        if (asked) setMessage("Still waiting. They’ve got your name.");
      } catch {
        if (asked) setMessage(errors.failed);
      }
    },
    [token, onAnswer],
  );
  useLive("/g/" + token + "/live", () => void check(false), recheck);
  return (
    <>
      <p className="seal-stamp">Pending approval</p>
      <h1 ref={focus} tabIndex={-1}>
        They’re checking the list.
      </h1>
      <p>
        Whoever sent this has to let you in first. Keep this page open, or come
        back later in the same browser.
      </p>
      <p role="status">{message}</p>
      <button type="button" className="button" disabled={checking} onClick={() => startCheck(() => check(true))}>
        {checking ? "Checking approval…" : "Check again"}
      </button>
    </>
  );
}

// Follow each change of screen for keyboards and screen readers.
const focus = (node: HTMLElement | null) => node?.focus();
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function Invitation({
  token,
  needsPin,
  needsName,
  watermark,
  state: arrived,
  spill,
  friend,
}: z.infer<typeof guestInvitation> & {
  token: string;
  spill: string;
  /** Signed in, so the story can go on their Desk. */
  friend: boolean;
}) {
  const [state, setState] = useState<typeof arrived | "gone">(arrived);
  const [story, setStory] = useState<Exclude<Opened, { error: string }>>();
  // Kept here because a sent form clears its fields, even after a wrong PIN.
  const [name, setName] = useState("");
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  function open(form: FormData) {
    start(async () => {
      setError("");
      try {
        const pin = form.get("pin");
        const result = await openInvitation(
          token,
          pin ? String(pin) : null,
          name.trim() || null,
        );
        if ("error" in result) {
          if (result.error === "waiting" || result.error === "removed")
            return setState(result.error);
          return setError(errors[result.error]);
        }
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
  if (story)
    return (
      <GuestStory token={token} spill={spill} friend={friend} {...story} />
    );
  if (state === "waiting" || state === "removed" || state === "gone")
    return (
      <>
        <Wordmark />
        <div className="seal seal-wait">
          <div className="seal-envelope" aria-hidden="true">
            <i className="seal-flap" />
            <Kiss />
          </div>
          {state === "waiting" ? (
            <Waiting token={token} onAnswer={setState} />
          ) : (
            <>
              <h1 ref={focus} tabIndex={-1}>
                {state === "removed"
                  ? "You’re not on the list."
                  : "This envelope is empty."}
              </h1>
              <p>
                {state === "removed"
                  ? "Whoever sent this has closed it for you. If that’s a mix-up, take it up with them."
                  : errors.gone}
              </p>
            </>
          )}
        </div>
      </>
    );
  // Let in after waiting: the name and PIN are already on file.
  const cleared = arrived === "waiting" || (needsName && state === "in");
  return (
    <>
      <Wordmark />
      <form className="seal" action={open} data-open={opened || undefined}>
        <div className="seal-envelope" aria-hidden="true">
          <i className="seal-flap" />
          <Kiss />
        </div>
        <Spark />
        <p className="seal-stamp" role={cleared ? "status" : undefined}>
          {cleared ? "You’re on the list" : "You’ve been summoned"}
        </p>
        <h1>For your eyes only.</h1>
        {needsName && !cleared && (
          <label className="seal-name">
            Who’s asking?
            <input
              name="name"
              required
              maxLength={30}
              pattern=".*\S.*"
              title="Your name"
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <small>
              They’ll see this name and decide whether to let you in.
            </small>
          </label>
        )}
        {needsPin && !cleared && (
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
        {watermark && (
          <p className="seal-mark">
            Your copy will have a code on it, and your name if you give one, so
            whoever sent this can tell whose screenshot got out.
          </p>
        )}
        <p role="alert">{error}</p>
        <button className="button" disabled={busy}>
          {busy
            ? "You might want to sit down…"
            : needsName && !cleared
              ? "Ask to be let in"
              : "Break the seal"}
        </button>
      </form>
    </>
  );
}
