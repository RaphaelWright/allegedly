"use client";
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
const slides = [
  "He said she was his cousin.",
  "Remember that guy I told you about?",
  "Exhibit A.",
  "At this point, would you believe him?",
  "Unfortunately for him…",
  "A Tuesday discovery.",
  "The plot thickens.",
  "The verdict.",
  "Anyway…",
];
const answers = [
  "Absolutely.",
  "Something isn’t adding up.",
  "I’ve seen this movie before.",
];
const reactions = [
  "GIRL???",
  "THE AUDACITY",
  "I KNEW IT",
  "STAND UP!",
  "HERH!",
];
const verdicts = [
  "Block him.",
  "Ask for an explanation.",
  "Walk away.",
  "Emergency meeting.",
];
function Scratch({ reveal }: { reveal: () => void }) {
  const tiles = useRef(new Set<string>());
  return (
    <div className="scratch">
      <strong>HAPPY 2-YEAR ANNIVERSARY, BABY.</strong>
      <canvas
        width={300}
        height={150}
        aria-hidden="true"
        ref={(el) => {
          if (!el) return;
          const ctx = el.getContext("2d");
          if (!ctx) return;
          ctx.fillStyle = "#b6b0ba";
          ctx.fillRect(0, 0, 300, 150);
          ctx.fillStyle = "#302831";
          ctx.font = "bold 17px monospace";
          ctx.textAlign = "center";
          ctx.fillText("SCRATCH HERE", 150, 80);
        }}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          const el = e.currentTarget;
          if (!el.hasPointerCapture(e.pointerId)) return;
          const r = el.getBoundingClientRect();
          const x = ((e.clientX - r.left) * 300) / r.width,
            y = ((e.clientY - r.top) * 150) / r.height;
          const ctx = el.getContext("2d");
          if (!ctx) return;
          ctx.globalCompositeOperation = "destination-out";
          ctx.beginPath();
          ctx.arc(x, y, 22, 0, Math.PI * 2);
          ctx.fill();
          tiles.current.add(Math.floor(x / 30) + "," + Math.floor(y / 30));
          if (tiles.current.size >= 15) reveal();
        }}
      />
    </div>
  );
}
export default function Story({ onLaunch }: { onLaunch: () => void }) {
  const [step, setStep] = useState(0),
    [poll, setPoll] = useState(""),
    [reaction, setReaction] = useState(""),
    [verdict, setVerdict] = useState(""),
    [revealed, setRevealed] = useState(false);
  const reduced = useReducedMotion();
  const go = (d: number) => setStep((s) => Math.min(8, Math.max(0, s + d)));
  const restart = () => {
    setPoll("");
    setReaction("");
    setVerdict("");
    setRevealed(false);
    setStep(0);
  };
  const buttons = (
    items: string[],
    value: string,
    select: (s: string) => void,
  ) => (
    <div className="choices">
      {items.map((item) => (
        <button
          aria-pressed={value === item}
          onClick={() => select(item)}
          key={item}
        >
          {item}
          {value === item ? " ✓" : ""}
        </button>
      ))}
    </div>
  );
  return (
    <article
      className={"story slide-" + step}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div className="progress" aria-hidden="true">
        {slides.map((s, i) => (
          <i key={s} className={i <= step ? "filled" : ""} />
        ))}
      </div>
      <small>THE COUSIN FILES　/　0{step + 1} OF 09</small>
      <motion.div
        key={step}
        className="story-body"
        initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button,canvas") || step === 8)
            return;
          const r = e.currentTarget.getBoundingClientRect();
          go(e.clientX < r.left + r.width * 0.28 ? -1 : 1);
        }}
      >
        <h2 aria-live="polite">{slides[step]}</h2>
        {step === 0 ? (
          <p>A short documentary based on unfortunate events.</p>
        ) : step === 1 ? (
          <p>Yeah. That one.</p>
        ) : step === 2 ? (
          <blockquote>
            <small>MESSAGE FROM KAI · TUESDAY</small>Babe, that’s literally my
            cousin.
          </blockquote>
        ) : step === 3 ? (
          buttons(answers, poll, setPoll)
        ) : step === 4 ? (
          <p>I was bored on a Tuesday.</p>
        ) : step === 5 ? (
          <>
            {revealed ? (
              <blockquote>HAPPY 2-YEAR ANNIVERSARY, BABY.</blockquote>
            ) : (
              <>
                <Scratch reveal={() => setRevealed(true)} />
                <button className="text-link" onClick={() => setRevealed(true)}>
                  Tap to reveal
                </button>
              </>
            )}
          </>
        ) : step === 6 ? (
          <>
            {buttons(reactions, reaction, setReaction)}
            {reaction && (
              <strong className="reaction" key={reaction}>
                {reaction}
              </strong>
            )}
          </>
        ) : step === 7 ? (
          <>
            <p>What are we doing?</p>
            {buttons(verdicts, verdict, setVerdict)}
          </>
        ) : (
          <>
            <p>Your turn.</p>
            {verdict && <small>Your verdict · {verdict}</small>}
            <button className="button" onClick={onLaunch}>
              Spill the tea ↗
            </button>
          </>
        )}
      </motion.div>
      <div className="story-nav">
        <button disabled={!step} onClick={() => go(-1)}>
          ← Back
        </button>
        {step < 8 ? (
          <button onClick={() => go(1)}>Next →</button>
        ) : (
          <button onClick={restart}>Restart ↺</button>
        )}
      </div>
    </article>
  );
}
