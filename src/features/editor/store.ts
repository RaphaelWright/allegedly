import { createStore } from "zustand";
import {
  addElement,
  type Guides,
  type StoryDocument,
  type StoryElement,
} from "@allegedly/contracts";

export type SaveStatus =
  "saved" | "saving" | "waiting" | "offline" | "invalid" | "conflict";
type Step = Pick<Editor, "story" | "slideId">;
export type Editor = {
  story: StoryDocument;
  slideId: string;
  selected: string | null;
  /**
   * A newly picked element is still held. Its settings wait for release,
   * because opening them resizes the canvas under the finger.
   */
  pressing: boolean;
  guides: Guides;
  /** The open slide is showing its motion once. */
  playing: boolean;
  past: Step[];
  future: Step[];
  /** Consecutive changes with the same key are one undo step. */
  key: string | null;
  status: SaveStatus;
  change: (
    edit: (story: StoryDocument) => StoryDocument,
    options?: { key?: string; slideId?: string; selected?: string | null },
  ) => void;
  open: (slideId: string) => void;
  select: (id: string | null) => void;
  /** Close the current undo step, for example when a drag ends. */
  settle: () => void;
  /** Play the open slide's motion from the start. */
  play: () => void;
  undo: () => void;
  redo: () => void;
};
const noGuides: Guides = { x: null, y: null };
const history = 100;
/** Longer than the last item's delay and entrance together. */
const playTime = 1000;

/** Lowercase and short enough for the schema. Works without HTTPS too. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

export type EditorStore = ReturnType<typeof createEditor>;
export function createEditor(story: StoryDocument) {
  let ending: ReturnType<typeof setTimeout> | undefined;
  return createStore<Editor>()((set) => {
    const travel = (from: "past" | "future", to: "past" | "future") => () =>
      set((s) => {
        const step = s[from].at(-1);
        if (!step) return s;
        return {
          ...step,
          selected: null,
          key: null,
          guides: noGuides,
          [from]: s[from].slice(0, -1),
          [to]: [...s[to], { story: s.story, slideId: s.slideId }],
        };
      });
    return {
      story,
      slideId: story.slides[0].id,
      selected: null,
      pressing: false,
      guides: noGuides,
      playing: false,
      past: [],
      future: [],
      key: null,
      status: "saved",
      change: (edit, { key = null, slideId, selected } = {}) =>
        set((s) => {
          const next = edit(s.story);
          if (next === s.story) return s;
          const merge = key !== null && key === s.key;
          const wanted = slideId ?? s.slideId;
          return {
            story: next,
            slideId: next.slides.some((slide) => slide.id === wanted)
              ? wanted
              : next.slides[0].id,
            selected: selected === undefined ? s.selected : selected,
            key,
            past: merge
              ? s.past
              : [
                  ...s.past.slice(1 - history),
                  { story: s.story, slideId: s.slideId },
                ],
            future: [],
          };
        }),
      open: (slideId) =>
        set({ slideId, selected: null, key: null, playing: false }),
      select: (selected) => set({ selected, key: null }),
      settle: () => set({ key: null, guides: noGuides, pressing: false }),
      play: () => {
        clearTimeout(ending);
        // Animations restart only after a frame without them.
        set({ playing: false });
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            clearTimeout(ending);
            set({ playing: true });
            ending = setTimeout(() => set({ playing: false }), playTime);
          }),
        );
      },
      undo: travel("past", "future"),
      redo: travel("future", "past"),
    };
  });
}

const base = {
  rotation: 0,
  opacity: 1,
  layer: 0,
  animation: "none" as const,
};
type New = StoryElement extends infer E
  ? E extends StoryElement
    ? Omit<E, "id" | keyof typeof base>
    : never
  : never;
/** Add an element to the open slide and select it. */
export function place(store: EditorStore, element: New) {
  const id = newId();
  const { change, slideId } = store.getState();
  change(
    (story) =>
      addElement(story, slideId, { ...base, ...element, id } as StoryElement),
    { selected: id },
  );
}
