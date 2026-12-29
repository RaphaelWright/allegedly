"use client";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  guestSocial,
  type Social,
  type StoryDocument,
  type Watermark as Mark,
} from "@allegedly/contracts";
import {
  keepStory,
  react,
  saveProgress,
  vote,
  type Answered,
} from "@/app/g/[token]/actions";
import { Kiss } from "@/components/Brand";
import { useLive } from "../live";
import { StoryPlayer } from "../story/StoryPlayer";
import { Comments } from "./Comments";
import { guestMedia } from "./media";
import { Stickers } from "./Stickers";
import { Watermark } from "./Watermark";

const errors = {
  gone: "This link has been turned off, so that didn’t count.",
  removed: "You’ve been taken off this link, so that didn’t count.",
  waiting: "You’re waiting to be let in, so that didn’t count.",
  closed: "That’s been switched off for this link. Reload the page to go on.",
  deleted: "That comment was just deleted, so there’s nothing to reply to.",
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
  watermark,
  resume,
  kept,
  friend = false,
}: {
  token: string;
  spill: string;
  story: StoryDocument;
  version: number;
  social: Social;
  watermark: Mark;
  resume: string | null;
  kept: boolean;
  friend?: boolean;
}) {
  const saved = story.slides.findIndex((slide) => slide.id === resume);
  // Remounting the player with a new key starts it over.
  const [start, setStart] = useState(Math.max(0, saved));
  const [desk, setDesk] = useState(kept);
  const [social, setSocial] = useState(initial);
  const [mark, setMark] = useState(watermark);
  const [index, setIndex] = useState(start);
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  const base = (kept ? "/desk/shared/" : "/g/") + token;
  const [load] = useState(() => guestMedia(base));
  const [closed, setClosed] = useState(false);
  const [stale, setStale] = useState(false);
  // Counts starts and ends of saves, so an older fetch never undoes one.
  const saves = useRef(0);
  useLive(closed ? null : base + "/live", async () => {
    const before = saves.current;
    try {
      const response = await fetch(base + "/social", { cache: "no-store" });
      if (response.status === 403 || response.status === 404)
        return setClosed(true);
      if (!response.ok) return;
      const now = guestSocial.parse(await response.json());
      setMark(now.watermark);
      if (now.version !== version) setStale(true);
      else if (before === saves.current) setSocial(now.social);
    } catch {
      // Offline. The next change or check catches up.
    }
  });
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
      saves.current++;
      try {
        const result = await work();
        if ("error" in result) return setError(errors[result.error]);
        setSocial(result.social);
        done?.();
      } catch {
        setError(errors.failed);
      } finally {
        saves.current++;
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
  if (closed)
    return (
      <div className="guest-closed" ref={focus} tabIndex={-1} role="status">
        <Kiss />
        <h1>This one’s been taken back.</h1>
        <p>
          Whoever sent it has closed it. If that’s a mix-up, take it up with
          them.
        </p>
      </div>
    );
  const polls = Object.entries(social.polls);
  return (
    <div className="guest-story" ref={focus} tabIndex={-1}>
      <h1 className="sr-only">{story.title}</h1>
      <StoryPlayer
        key={start}
        start={start}
        story={story}
        load={load}
        onSlide={show}
        mark={mark && <Watermark {...mark} />}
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
              <Link className="text-link" href="/desk/shared">
                It’s on your Desk
              </Link>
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
      {stale && (
        <p className="guest-stale" role="status">
          Unfortunately, there’s more. This story was just updated.{" "}
          <button className="text-link" onClick={() => location.reload()}>
            See the new version
          </button>
        </p>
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
          {mark && (
            <>
              <br />
              This copy is marked as yours{mark.name && ", " + mark.name}. Code{" "}
              {mark.code}. Whoever sent it can match the code to you.
            </>
          )}
        </p>
      ) : (
        social.can.comment && (
          <Comments token={token} social={social} busy={busy} save={save} />
        )
      )}
    </div>
  );
}
