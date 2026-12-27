"use client";
import { Icon } from "@/components/Icon";
import { useCallback, useEffect, useState, useTransition } from "react";
import { type Social, type StoryDocument } from "@allegedly/contracts";
import {
  keepStory,
  react,
  saveProgress,
  vote,
  type Answered,
} from "@/app/g/[token]/actions";
import { Kiss } from "@/components/Brand";
import { StoryPlayer } from "../story/StoryPlayer";
import { Comments } from "./Comments";
import { guestMedia } from "./media";
import { Stickers } from "./Stickers";

const errors = {
  gone: "This link has been turned off, so that didn’t count.",
  removed: "You’ve been taken off this link, so that didn’t count.",
  waiting: "You’re waiting to be let in, so that didn’t count.",
  closed: "That’s been switched off for this link. Reload the page to go on.",
  updated: "This story was just updated. Reload the page to answer.",
  slow: "Slow down, bestie. Try again in a minute.",
  failed: "That didn’t save. Check your connection and try again.",
};
// Move focus from the seal to the story for keyboards and screen readers.
const focus = (node: HTMLElement | null) => node?.focus();

export function GuestStory({
  token,
  spill,
  story,
  version,
  social: initial,
  resume,
  kept,
  friend = false,
}: {
  token: string;
  spill: string;
  story: StoryDocument;
  version: number;
  social: Social;
  resume: string | null;
  kept: boolean;
  friend?: boolean;
}) {
  const saved = story.slides.findIndex((slide) => slide.id === resume);
  // Remounting the player with a new key starts it over.
  const [start, setStart] = useState(Math.max(0, saved));
  const [desk, setDesk] = useState(kept);
  const [social, setSocial] = useState(initial);
  const [index, setIndex] = useState(start);
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  const [load] = useState(() =>
    guestMedia((kept ? "/desk/shared/" : "/g/") + token),
  );
  const show = useCallback(
    (next: number) => {
      setIndex(next);
      for (const e of story.slides[next + 1]?.elements ?? [])
        if ("assetId" in e) load(e.assetId).catch(() => {});
    },
    [story, load],
  );
  const save = (work: () => Promise<Answered>, done?: () => void) =>
    run(async () => {
      setError("");
      try {
        const result = await work();
        if ("error" in result) return setError(errors[result.error]);
        setSocial(result.social);
        done?.();
      } catch {
        setError(errors.failed);
      }
    });
  const slide = story.slides.at(index);
  const place = slide?.id ?? null;
  useEffect(() => {
    // Wait for them to settle, so skipping through sends one request.
    const timer = setTimeout(
      () => void saveProgress(token, { version, slide: place }).catch(() => {}),
      800,
    );
    return () => clearTimeout(timer);
  }, [token, version, place]);
  const keep = () =>
    run(async () => {
      setError("");
      if (await keepStory(token).catch(() => false)) setDesk(true);
      else setError(errors.failed);
    });
  const polls = Object.entries(social.polls);
  return (
    <div className="guest-story" ref={focus} tabIndex={-1}>
      <StoryPlayer
        key={start}
        start={start}
        story={story}
        load={load}
        onSlide={show}
        polls={{
          votes: Object.fromEntries(polls.map(([id, p]) => [id, p.choice])),
          counts: Object.fromEntries(polls.map(([id, p]) => [id, p.counts])),
          onVote: (poll, option) =>
            save(() => vote(token, { version, poll, option })),
        }}
        ending={
          <>
            <Kiss />
            <h2>Now it’s your turn.</h2>
            <a className="button" href={spill}>
              Spill the tea
              <Icon name="out" />
            </a>
            {desk ? (
              <a className="text-link" href="/desk?folder=shared#file">
                It’s on your Desk
              </a>
            ) : (
              friend && (
                <button className="text-link" disabled={busy} onClick={keep}>
                  Keep it on my Desk
                </button>
              )
            )}
            {social.can.comment && (
              <a className="text-link" href="#comments">
                Or tell the girls what you think
                <Icon name="down" />
              </a>
            )}
          </>
        }
      />
      {slide && social.can.react && (
        <Stickers
          key={slide.id}
          state={social.reactions[slide.id]}
          busy={busy}
          onToggle={(sticker, on) =>
            save(() => react(token, { version, slide: slide.id, sticker, on }))
          }
        />
      )}
      <p className="guest-error" role="alert">
        {error}
      </p>
      {slide ? (
        <p className="guest-note">
          {start > 0 && index === start && (
            <>
              Picked up where you left off.{" "}
              <button className="text-link" onClick={() => setStart(0)}>
                Start over
              </button>
              <br />
            </>
          )}
          {social.can.react
            ? "Votes and stickers are counted without your name."
            : "Votes are counted without your name."}
          {social.can.comment && " Comments open at the end, so no spoilers."}
        </p>
      ) : (
        social.can.comment && (
          <Comments token={token} social={social} busy={busy} save={save} />
        )
      )}
    </div>
  );
}
