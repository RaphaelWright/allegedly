"use client";
import { useState } from "react";
import type { StoryDocument } from "@allegedly/contracts";
import { noAnswers, StoryCanvas, type LoadAsset } from "./StoryCanvas";

/** Tap-through playback. Votes and reveals stay in this browser session. */
export function StoryPlayer({
  story,
  load,
}: {
  story: StoryDocument;
  load: LoadAsset;
}) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(noAnswers);
  const last = story.slides.length - 1;
  const go = (change: number) =>
    setStep((s) => Math.min(last, Math.max(0, s + change)));
  const slide = story.slides[step];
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
          if ((e.target as HTMLElement).closest("button,canvas")) return;
          const r = e.currentTarget.getBoundingClientRect();
          go(e.clientX < r.left + r.width * 0.28 ? -1 : 1);
        }}
      >
        <div className="story-progress" aria-hidden="true">
          {story.slides.map((s, i) => (
            <i key={s.id} className={i <= step ? "filled" : ""} />
          ))}
        </div>
        <StoryCanvas
          key={slide.id}
          slide={slide}
          template={story.template}
          motion={story.settings.motion}
          load={load}
          answers={answers}
          onAnswers={setAnswers}
        />
      </div>
      <div className="story-controls">
        <button disabled={!step} onClick={() => go(-1)}>
          ← Back
        </button>
        <span role="status">
          {step + 1} of {last + 1}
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
