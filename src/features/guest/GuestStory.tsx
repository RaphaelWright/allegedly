"use client";
import { Icon } from "@/components/Icon";
import { useCallback, useState, useTransition } from "react";
import { type Social, type StoryDocument } from "@allegedly/contracts";
import { react, vote, type Answered } from "@/app/g/[token]/actions";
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
}: {
  token: string;
  spill: string;
  story: StoryDocument;
  version: number;
  social: Social;
}) {
  const [social, setSocial] = useState(initial);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [load] = useState(() => guestMedia(token));
  const show = useCallback(
    (next: number) => {
      setIndex(next);
      for (const e of story.slides[next + 1]?.elements ?? [])
        if ("assetId" in e) load(e.assetId).catch(() => {});
    },
    [story, load],
  );
  const save = (work: () => Promise<Answered>, done?: () => void) =>
    start(async () => {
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
  const polls = Object.entries(social.polls);
  return (
    <div className="guest-story" ref={focus} tabIndex={-1}>
      <StoryPlayer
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
