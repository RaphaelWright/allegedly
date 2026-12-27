"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { StoryDocument } from "@allegedly/contracts";
import { noAnswers, StoryCanvas, type LoadAsset } from "./StoryCanvas";

/** Tap-through playback. Votes and reveals stay in this browser session. */
export function StoryPlayer({
  story,
  load,
  onSlide,
  ending,
}: {
  story: StoryDocument;
  load: LoadAsset;
  /** Told which slide is showing, so the caller can fetch the next images. */
  onSlide?: (index: number) => void;
  /** An extra page after the last slide. */
  ending?: ReactNode;
}) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(noAnswers);
  const count = story.slides.length;
  const last = ending ? count : count - 1;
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
          if ((e.target as HTMLElement).closest("a,button,canvas")) return;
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
            answers={answers}
            onAnswers={setAnswers}
          />
        ) : (
          <div className="story-ending">{ending}</div>
        )}
      </div>
      <div className="story-controls">
        <button disabled={!step} onClick={() => go(-1)}>
          ← Back
        </button>
        <span role="status">
          {slide ? step + 1 + " of " + count : "The end"}
        </span>
        {step < last ? (
          <button onClick={() => go(1)}>Next →</button>
        ) : (
          <button
            onClick={() => {
              setAnswers(noAnswers);
              setStep(0);
            }}
          >
            Replay ↺
          </button>
        )}
      </div>
    </section>
  );
}
