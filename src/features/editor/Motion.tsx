"use client";
import { useSyncExternalStore } from "react";
import { useStore } from "zustand";
import {
  editElement,
  editSlide,
  type StoryDocument,
  type StoryElement,
  type StorySlide,
} from "@allegedly/contracts";
import { Icon } from "@/components/Icon";
import { Choices } from "./Choices";
import type { EditorStore } from "./store";

const arrivals: Record<StoryElement["animation"], string> = {
  none: "Just there",
  rise: "Rise",
  drop: "Drop",
  stamp: "Stamp",
};
const transitions: Record<StorySlide["transition"], string> = {
  cut: "Cut",
  fade: "Fade",
  slide: "Slide in",
};
const motions: Record<StoryDocument["settings"]["motion"], string> = {
  full: "On",
  calm: "Off",
};

const query = "(prefers-reduced-motion: reduce)";
const watch = (tell: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", tell);
  return () => media.removeEventListener("change", tell);
};

/** Plays the open slide's motion, or says why it can't. */
function Play({ store }: { store: EditorStore }) {
  const motion = useStore(store, (s) => s.story.settings.motion);
  const reduced = useSyncExternalStore(
    watch,
    () => window.matchMedia(query).matches,
    () => false,
  );
  if (motion === "calm")
    return <small>Motion is off for this story. Turn it on under Slide.</small>;
  if (reduced)
    return (
      <small>
        This device is set to reduce motion, so it won’t play here. Friends
        without that setting will see it.
      </small>
    );
  return (
    <button type="button" onClick={() => store.getState().play()}>
      Play it
      <Icon name="play" />
    </button>
  );
}

export function ElementMotion({
  store,
  element,
}: {
  store: EditorStore;
  element: StoryElement;
}) {
  const { change, play, slideId } = store.getState();
  return (
    <>
      <Choices
        label="How it arrives"
        options={arrivals}
        value={element.animation}
        onPick={(animation) => {
          // Picking the same one again only replays it.
          if (animation !== element.animation)
            change((story) =>
              editElement(story, slideId, element.id, (e) => ({
                ...e,
                animation,
              })),
            );
          play();
        }}
      />
      <Play store={store} />
    </>
  );
}

export function SlideMotion({
  store,
  slide,
}: {
  store: EditorStore;
  slide: StorySlide;
}) {
  const motion = useStore(store, (s) => s.story.settings.motion);
  const { change, play } = store.getState();
  return (
    <>
      <Choices
        label="How this slide arrives"
        options={transitions}
        value={slide.transition}
        onPick={(transition) => {
          if (transition !== slide.transition)
            change((story) =>
              editSlide(story, slide.id, (s) => ({ ...s, transition })),
            );
          play();
        }}
      />
      <Play store={store} />
      <Choices
        label="Motion for the whole story"
        options={motions}
        value={motion}
        onPick={(next) => {
          if (next !== motion)
            change((story) => ({ ...story, settings: { motion: next } }));
          if (next === "full") play();
        }}
      />
    </>
  );
}
