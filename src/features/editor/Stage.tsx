"use client";
import { useMemo, useRef } from "react";
import { useStore } from "zustand";
import {
  canvas,
  editElement,
  onInk,
  removeElement,
  resize,
  snap,
  transform,
  type StoryElement,
} from "@allegedly/contracts";
import { noAnswers, StoryCanvas, type LoadAsset } from "../story/StoryCanvas";
import { DrawLayer, type Pen } from "./Draw";
import type { EditorStore } from "./store";

type Point = { x: number; y: number };
type Mode = "move" | "corner" | "width" | "height" | "turn";
type Gesture = {
  mode: Mode;
  element: StoryElement;
  key: string;
  start: Map<number, Point>;
  now: Map<number, Point>;
  moved: boolean;
};
const percent = (value: number, of: number) => (value / of) * 100 + "%";
const degrees = (from: Point, to: Point) =>
  (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function describe(e: StoryElement) {
  switch (e.type) {
    case "text":
      return "Text: " + (e.text || "empty");
    case "image":
      return "Receipt: " + e.alt;
    case "sticker":
      return "Sticker: " + (e.text ?? e.name);
    case "shape":
      return "Paper";
    case "drawing":
      return "Drawing" + (e.label && ": " + e.label);
    case "character":
      return "Person: " + e.name;
    case "reveal":
      return "Hidden text: " + e.text;
    case "audio":
      return "Voice note: " + e.title;
    case "poll":
      return "Poll";
  }
}

export function Stage({
  store,
  load,
  pen,
  onFull,
}: {
  store: EditorStore;
  load: LoadAsset;
  /** Set while drawing. */
  pen: Pen | null;
  onFull: () => void;
}) {
  const story = useStore(store, (s) => s.story);
  const slideId = useStore(store, (s) => s.slideId);
  const selected = useStore(store, (s) => s.selected);
  const guides = useStore(store, (s) => s.guides);
  const playing = useStore(store, (s) => s.playing);
  const root = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const slide = story.slides.find((s) => s.id === slideId)!;
  const active = slide.elements.find((e) => e.id === selected);
  // Show the hidden text of a reveal while it is being edited.
  const answers = useMemo(
    () => ({
      ...noAnswers,
      revealed: selected ? { [selected]: true } : noAnswers.revealed,
    }),
    [selected],
  );

  /** Pointer position in canvas units. */
  function point(e: React.PointerEvent): Point {
    const r = root.current!.getBoundingClientRect();
    const scale = canvas.width / r.width;
    return { x: (e.clientX - r.left) * scale, y: (e.clientY - r.top) * scale };
  }
  /**
   * The element under a press. A drawing is mostly gaps, so away from its ink
   * the press goes to whatever is below.
   */
  function pressed(e: React.PointerEvent) {
    const under = document
      .elementsFromPoint(e.clientX, e.clientY)
      .flatMap((node) => {
        const id = (node as HTMLElement).dataset?.id;
        return slide.elements.filter((item) => item.id === id);
      });
    const at = point(e);
    return (
      under.find(
        (item) =>
          item.type !== "drawing" || item.id === selected || onInk(item, at),
      ) ?? under[0]
    );
  }
  /** Start again from the current element, after a finger lands or lifts. */
  function rebase(g: Gesture) {
    const current = store
      .getState()
      .story.slides.find((s) => s.id === slideId)
      ?.elements.find((e) => e.id === g.element.id);
    if (current) g.element = current;
    g.start = new Map(g.now);
  }
  function down(e: React.PointerEvent) {
    if (e.button || pen) return;
    const target = e.target as HTMLElement;
    const held = gesture.current;
    if (held) {
      // A second finger anywhere turns a drag into a pinch.
      if (held.now.size > 1) return;
      held.now.set(e.pointerId, point(e));
      held.mode = "move";
      held.moved = true;
      rebase(held);
    } else {
      const mode = target.closest<HTMLElement>("[data-handle]")?.dataset
        .handle as Mode | undefined;
      const element = mode ? active : pressed(e);
      if (!element) return store.getState().select(null);
      if (!selected) store.setState({ pressing: true });
      if (element.id !== selected) store.getState().select(element.id);
      const at = new Map([[e.pointerId, point(e)]]);
      gesture.current = {
        mode: mode ?? "move",
        element,
        key: "gesture-" + e.timeStamp,
        start: at,
        now: new Map(at),
        moved: false,
      };
    }
    root.current!.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g?.now.has(e.pointerId)) return;
    g.now.set(e.pointerId, point(e));
    const [a, b] = [...g.start.values()];
    const [c, d] = [...g.now.values()];
    // Ignore the small wobble of a tap.
    if (!g.moved && distance(a, c) < 12) return;
    g.moved = true;
    const el = g.element;
    const middle = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
    let next: StoryElement;
    let lines: ReturnType<typeof snap>["guides"] = { x: null, y: null };
    if (b && d)
      next = transform(el, {
        dx: (c.x + d.x - a.x - b.x) / 2,
        dy: (c.y + d.y - a.y - b.y) / 2,
        scale: distance(c, d) / Math.max(distance(a, b), 1),
        turn: degrees(c, d) - degrees(a, b),
      });
    else if (g.mode === "move") {
      const snapped = snap(
        transform(el, { dx: c.x - a.x, dy: c.y - a.y }),
        slide.elements.filter((item) => item.id !== el.id),
      );
      next = snapped.element;
      lines = snapped.guides;
    } else if (g.mode === "corner")
      next = transform(el, {
        scale: distance(middle, c) / Math.max(distance(middle, a), 1),
      });
    else if (g.mode === "turn") {
      next = transform(el, { turn: degrees(middle, c) - degrees(middle, a) });
      const right = Math.round(next.rotation / 90) * 90;
      if (Math.abs(next.rotation - right) < 4)
        next = transform(next, { turn: right - next.rotation });
    } else {
      const angle = (el.rotation * Math.PI) / 180;
      const [dx, dy] = [c.x - a.x, c.y - a.y];
      next = resize(
        el,
        g.mode === "width"
          ? { width: el.width + dx * Math.cos(angle) + dy * Math.sin(angle) }
          : { height: el.height - dx * Math.sin(angle) + dy * Math.cos(angle) },
      );
    }
    store.getState().change((s) => editElement(s, slideId, el.id, () => next), {
      key: g.key,
    });
    store.setState({ guides: lines });
  }
  function up(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g?.now.delete(e.pointerId)) return;
    if (g.now.size) return rebase(g);
    gesture.current = null;
    store.getState().settle();
  }
  function keys(e: React.KeyboardEvent) {
    if (!active) return;
    const step = e.shiftKey ? 50 : 10;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const by = arrows[e.key];
    const { change, select } = store.getState();
    if (by)
      change(
        (s) =>
          editElement(s, slideId, active.id, (item) =>
            transform(item, { dx: by[0], dy: by[1] }),
          ),
        { key: "nudge-" + active.id },
      );
    else if (e.key === "Delete" || e.key === "Backspace")
      change((s) => removeElement(s, slideId, active.id), { selected: null });
    else if (e.key === "Escape") select(null);
    else return;
    e.preventDefault();
  }
  return (
    <div className="stage">
      <div
        className="stage-canvas"
        ref={root}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={keys}
      >
        <div inert>
          <StoryCanvas
            key={slide.id}
            slide={slide}
            template={story.template}
            motion={playing ? story.settings.motion : "calm"}
            load={load}
            answers={answers}
            onAnswers={() => {}}
          />
        </div>
        <div
          className="stage-hits"
          role="group"
          aria-label="Slide elements"
          inert={Boolean(pen)}
        >
          {[...slide.elements]
            .sort((a, b) => a.layer - b.layer)
            .map((e) => (
              <button
                key={e.id}
                type="button"
                data-id={e.id}
                aria-label={describe(e)}
                aria-pressed={e.id === selected}
                // Pointers select on press. This is for keyboards.
                onClick={(event) =>
                  !event.detail && store.getState().select(e.id)
                }
                style={{
                  left: percent(e.x, canvas.width),
                  top: percent(e.y, canvas.height),
                  width: percent(e.width, canvas.width),
                  height: percent(e.height, canvas.height),
                  rotate: e.rotation + "deg",
                }}
              />
            ))}
          {guides.x !== null && (
            <i
              className="guide guide-x"
              style={{ left: percent(guides.x, canvas.width) }}
            />
          )}
          {guides.y !== null && (
            <i
              className="guide guide-y"
              style={{ top: percent(guides.y, canvas.height) }}
            />
          )}
        </div>
        {pen && (
          <DrawLayer
            key={slideId}
            store={store}
            slideId={slideId}
            pen={pen}
            onFull={onFull}
          />
        )}
        {active && (
          // Buttons in the panel do the same jobs for keyboards.
          <div
            className="stage-frame"
            aria-hidden="true"
            style={{
              left: percent(active.x, canvas.width),
              top: percent(active.y, canvas.height),
              width: percent(active.width, canvas.width),
              height: percent(active.height, canvas.height),
              rotate: active.rotation + "deg",
            }}
          >
            <span data-handle="turn" />
            {/* Stretching ink one way would squash its lines. */}
            {active.type !== "drawing" && (
              <>
                <span data-handle="width" />
                <span data-handle="height" />
              </>
            )}
            <span data-handle="corner" />
          </div>
        )}
      </div>
    </div>
  );
}
