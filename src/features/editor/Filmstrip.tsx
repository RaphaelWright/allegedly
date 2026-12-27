"use client";
import { memo, useEffect, useRef } from "react";
import { useStore } from "zustand";
import {
  addSlide,
  maxSlides,
  type StoryDocument,
  type StorySlide,
} from "@allegedly/contracts";
import { noAnswers, StoryCanvas, type LoadAsset } from "../story/StoryCanvas";
import { newId, type EditorStore } from "./store";

/** Only redraws when its own slide changes. */
const Thumbnail = memo(function Thumbnail({
  slide,
  template,
  load,
}: {
  slide: StorySlide;
  template: StoryDocument["template"];
  load: LoadAsset;
}) {
  return (
    <span className="thumb" inert>
      <StoryCanvas
        slide={slide}
        template={template}
        motion="calm"
        load={load}
        answers={noAnswers}
        onAnswers={() => {}}
      />
    </span>
  );
});

export function Filmstrip({
  store,
  load,
}: {
  store: EditorStore;
  load: LoadAsset;
}) {
  const slides = useStore(store, (s) => s.story.slides);
  const template = useStore(store, (s) => s.story.template);
  const slideId = useStore(store, (s) => s.slideId);
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [slideId]);
  return (
    <nav className="filmstrip" aria-label="Slides">
      {slides.map((slide, i) => (
        // Beside the button, not inside it: slides can contain buttons.
        <div className="film-slide" key={slide.id}>
          <Thumbnail slide={slide} template={template} load={load} />
          <button
            ref={slide.id === slideId ? current : undefined}
            aria-label={"Slide " + (i + 1)}
            aria-current={slide.id === slideId ? "true" : undefined}
            onClick={() => store.getState().open(slide.id)}
          >
            <b aria-hidden="true">{i + 1}</b>
          </button>
        </div>
      ))}
      <button
        className="film-add"
        disabled={slides.length >= maxSlides}
        onClick={() => {
          const id = newId();
          store.getState().change((s) => addSlide(s, slideId, id), {
            slideId: id,
            selected: null,
          });
        }}
      >
        + Slide
      </button>
    </nav>
  );
}
