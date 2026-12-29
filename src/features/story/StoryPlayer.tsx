"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useState, type ReactNode } from "react";
import type { StoryDocument } from "@allegedly/contracts";
import {
  noAnswers,
  StoryCanvas,
  type LoadAsset,
  type PollCounts,
} from "./StoryCanvas";

/**
 * Tap-through playback. Reveals stay in this browser session, and so do votes
 * unless the caller passes polls to save them.
 */
export function StoryPlayer({
  story,
  load,
  onSlide,
  ending,
  polls,
  mark,
  start = 0,
}: {
  story: StoryDocument;
  load: LoadAsset;
  /** Told which slide is showing, so the caller can fetch the next images. */
  onSlide?: (index: number) => void;
  /** An extra page after the last slide. */
  ending?: ReactNode;
  /** Laid over every slide, but not the ending. Must let taps through. */
  mark?: ReactNode;
  /** The slide to open on. */
  start?: number;
  polls?: {
    votes: Record<string, string>;
    counts: PollCounts;
    onVote: (poll: string, option: string) => void;
  };
}) {
  const [step, setStep] = useState(start);
  const [answers, setAnswers] = useState(noAnswers);
  const count = story.slides.length;
  const last = ending ? count : count - 1;
  const shown = polls ? { ...answers, votes: polls.votes } : answers;
  const change = (next: typeof answers) => {
    if (polls && next.votes !== shown.votes)
      for (const [poll, option] of Object.entries(next.votes))
        if (option !== shown.votes[poll]) polls.onVote(poll, option);
    setAnswers(next);
  };
  const go = (change: number) =>
    setStep((s) => Math.min(last, Math.max(0, s + change)));
  const slide = story.slides.at(step);
  useEffect(() => onSlide?.(step), [onSlide, step]);
  return (
    <section
      className="story-player"
      aria-label={story.title}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div
        className="story-stage"
        onClick={(e) => {
          if (
            (e.target as HTMLElement).closest(
              "a,button,canvas,input,.voice-words",
            )
          )
            return;
          const r = e.currentTarget.getBoundingClientRect();
          go(e.clientX < r.left + r.width * 0.28 ? -1 : 1);
        }}
      >
        <div className="story-progress" aria-hidden="true">
          {story.slides.map((s, i) => (
            <i key={s.id} className={i <= step ? "filled" : ""} />
          ))}
        </div>
        {slide ? (
          <StoryCanvas
            key={slide.id}
            slide={slide}
            template={story.template}
            motion={story.settings.motion}
            load={load}
            answers={shown}
            onAnswers={change}
            counts={polls?.counts}
          />
        ) : (
          <div className="story-ending">{ending}</div>
        )}
        {slide && mark}
      </div>
      <div className="story-controls">
        <button disabled={!step} onClick={() => go(-1)}>
          <Icon name="left" lead />
          Back
        </button>
        <span role="status">
          {slide ? step + 1 + " of " + count : "The end"}
        </span>
        {step < last ? (
          <button onClick={() => go(1)}>
            Next
            <Icon name="right" />
          </button>
        ) : (
          <button
            onClick={() => {
              setAnswers(noAnswers);
              setStep(0);
            }}
          >
            Replay
            <Icon name="restart" />
          </button>
        )}
      </div>
    </section>
  );
}
