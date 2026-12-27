"use client";
import { useEffect, useState } from "react";
import {
  canvas,
  type StoryDocument,
  type StoryElement,
  type StorySlide,
} from "@allegedly/contracts";
import { Kiss } from "@/components/Brand";
import { Scratch } from "../Scratch";
import { Drawing } from "./Drawing";
import { VoiceNote } from "./VoiceNote";
import "./story.css";

/** Resolves a private asset ID to a short-lived URL for the current viewer. */
export type LoadAsset = (id: string) => Promise<{ url: string }>;
type Answers = {
  votes: Record<string, string>;
  revealed: Record<string, boolean>;
};
/** Vote totals by poll, then option. Absent until the viewer may see them. */
export type PollCounts = Record<string, Record<string, number>>;
export const noAnswers: Answers = { votes: {}, revealed: {} };

// Canvas units become container units, so one document scales to any width.
const unit = (value: number) => (value * 100) / canvas.width + "cqw";

function StoryImage({
  id,
  alt,
  load,
}: {
  id: string;
  alt: string;
  load: LoadAsset;
}) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    load(id).then(
      (ticket) => current && setUrl(ticket.url),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [id, load, attempt]);
  if (failed)
    return (
      <span className="canvas-missing" role="alert">
        This receipt won’t open.
        <button
          onClick={() => {
            setFailed(false);
            setUrl("");
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      </span>
    );
  if (!url)
    return (
      <span className="canvas-missing" role="status">
        Fetching the receipt…
      </span>
    );
  return (
    <picture>
      <img
        src={url}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setFailed(true)}
      />
    </picture>
  );
}

/** Lettering that fits its sticker, so it grows and shrinks with it. */
function lettering(e: Extract<StoryElement, { type: "sticker" }>) {
  const text = e.text ?? "";
  if (e.name === "burst") {
    const longest = Math.max(1, ...text.split(/\s+/).map((w) => w.length));
    return Math.min(e.height * 0.14, (e.width * 1.3) / longest);
  }
  return Math.min(e.height * 0.534, (e.width * 1.7) / (text.length || 1));
}

function Element({
  element: e,
  load,
  answers,
  onAnswers,
  counts,
}: {
  element: StoryElement;
  counts?: PollCounts;
  load: LoadAsset;
  answers: Answers;
  onAnswers: (next: Answers) => void;
}) {
  switch (e.type) {
    case "text":
      return e.font === "display" ? <h2>{e.text}</h2> : <p>{e.text}</p>;
    case "image":
      return <StoryImage id={e.assetId} alt={e.alt} load={load} />;
    case "sticker":
      return e.name === "kiss" ? <Kiss /> : <span>{e.text}</span>;
    case "audio":
      return (
        <VoiceNote
          key={e.assetId}
          element={e}
          load={load}
          low={e.y + e.height / 2 > canvas.height / 2}
        />
      );
    case "shape":
      return null;
    case "drawing":
      return <Drawing strokes={e.strokes} view={e.view} label={e.label} />;
    case "character":
      return (
        <>
          <b aria-hidden="true">{e.name.match(/[\p{L}\p{N}]/u)?.[0]}</b>
          <strong className={e.name.length > 14 ? "canvas-long" : undefined}>
            {e.name}
          </strong>
          {e.role && <span>{e.role}</span>}
        </>
      );
    case "reveal": {
      const open = () =>
        onAnswers({
          ...answers,
          revealed: { ...answers.revealed, [e.id]: true },
        });
      if (answers.revealed[e.id])
        return (
          <p className="canvas-secret" role="status">
            {e.text}
          </p>
        );
      return e.effect === "envelope" ? (
        <button className="canvas-envelope" onClick={open}>
          <span>Open the envelope</span>
        </button>
      ) : (
        <>
          <Scratch reveal={open}>
            <p className="canvas-secret" aria-hidden="true">
              {e.text}
            </p>
          </Scratch>
          <button className="canvas-tap" onClick={open}>
            Tap to reveal
          </button>
        </>
      );
    }
    case "poll": {
      const votes = counts?.[e.id];
      const total = Object.values(votes ?? {}).reduce((a, b) => a + b, 0);
      return e.options.map((option) => {
        const chosen = answers.votes[e.id] === option.id;
        const share = votes?.[option.id] ?? 0;
        return (
          <button
            key={option.id}
            aria-pressed={chosen}
            data-counted={votes ? "" : undefined}
            style={
              votes && {
                backgroundSize: (total ? (share / total) * 100 : 0) + "% 100%",
              }
            }
            onClick={() =>
              onAnswers({
                ...answers,
                votes: { ...answers.votes, [e.id]: option.id },
              })
            }
          >
            <span>
              {option.label}
              {chosen && " ✓"}
            </span>
            {votes && (
              <b>
                {share}
                <span className="sr-only">
                  {share === 1 ? " vote" : " votes"}
                </span>
              </b>
            )}
          </button>
        );
      });
    }
  }
}

/** Draws one slide. The preview, editor and guest viewer all share it. */
export function StoryCanvas({
  slide,
  template,
  motion,
  load,
  answers,
  onAnswers,
  counts,
}: {
  slide: StorySlide;
  counts?: PollCounts;
  template: StoryDocument["template"];
  motion: StoryDocument["settings"]["motion"];
  load: LoadAsset;
  answers: Answers;
  onAnswers: (next: Answers) => void;
}) {
  return (
    <div
      className="story-canvas"
      data-template={template}
      data-motion={motion}
      data-transition={slide.transition}
      style={{ background: `var(--color-${slide.background})` }}
    >
      {[...slide.elements]
        .sort((a, b) => a.layer - b.layer)
        .map((e, i) => (
          <div
            key={e.id}
            className={"canvas-item canvas-" + e.type}
            data-name={e.type === "sticker" ? e.name : undefined}
            data-font={e.type === "text" ? e.font : undefined}
            data-lined={e.type === "shape" && e.lined ? "" : undefined}
            style={{
              left: unit(e.x),
              top: unit(e.y),
              width: unit(e.width),
              height: unit(e.height),
              rotate: e.rotation + "deg",
              opacity: e.opacity,
              zIndex: e.layer,
              ...("size" in e && { fontSize: unit(e.size) }),
              ...(e.type === "audio" && {
                fontSize: unit(Math.min(e.height * 0.21, e.width * 0.07)),
              }),
              ...(e.type === "sticker" && { fontSize: unit(lettering(e)) }),
              ...(e.type === "text" && {
                color: `var(--color-${e.color})`,
                textAlign: e.align,
              }),
              ...("fill" in e && { background: `var(--color-${e.fill})` }),
            }}
          >
            <div
              className={"canvas-body enter-" + e.animation}
              style={{ animationDelay: Math.min(i * 60, 360) + "ms" }}
            >
              <Element
                element={e}
                load={load}
                answers={answers}
                onAnswers={onAnswers}
                counts={counts}
              />
            </div>
          </div>
        ))}
    </div>
  );
}
