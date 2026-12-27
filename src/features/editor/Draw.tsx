"use client";
import { useRef, useState } from "react";
import {
  arrow,
  canvas,
  circle,
  drawStroke,
  freehand,
  type Dot,
  type StoryColor,
  type Stroke,
} from "@allegedly/contracts";
import { Drawing } from "../story/Drawing";
import { newId, type EditorStore } from "./store";

const tools = {
  pen: "Pen",
  highlight: "Highlight",
  circle: "Circle",
  arrow: "Arrow",
};
const inks: Record<string, StoryColor> = {
  red: "cherry",
  pink: "pink",
  black: "ink",
  white: "white",
  yellow: "yellow",
  lilac: "lilac",
};
const sizes = { Thin: 8, Medium: 16, Thick: 30 };
export type Pen = {
  tool: keyof typeof tools;
  color: StoryColor;
  size: number;
};
export const firstPen: Pen = { tool: "pen", color: "cherry", size: 16 };

function ink({ tool, color, size }: Pen, dots: Dot[]): Stroke {
  const [from, to] = [dots[0], dots[dots.length - 1]];
  return {
    color,
    size: tool === "highlight" ? size * 3 : size,
    highlight: tool === "highlight",
    points:
      tool === "circle"
        ? circle(from, to)
        : tool === "arrow"
          ? arrow(from, to)
          : freehand(dots),
  };
}
const isShape = (pen: Pen) => pen.tool === "circle" || pen.tool === "arrow";

/** Lies over the slide and turns drags into strokes. */
export function DrawLayer({
  store,
  slideId,
  pen,
  onFull,
}: {
  store: EditorStore;
  slideId: string;
  pen: Pen;
  onFull: () => void;
}) {
  // Everything drawn before Done is one drawing. Undo still goes by stroke.
  const drawing = useRef(newId());
  const pointer = useRef<number | null>(null);
  // The ref is always current. The state only redraws the line.
  const line = useRef<Dot[]>([]);
  const [shown, setShown] = useState<Dot[]>([]);
  const show = (dots: Dot[]) => {
    line.current = dots;
    setShown(dots);
  };

  function add(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect();
    const scale = canvas.width / r.width;
    // Browsers bundle fast movements. Unpack them for a smoother line.
    const bundle = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const next = (bundle.length ? bundle : [e]).map((event) => ({
      x: (event.clientX - r.left) * scale,
      y: (event.clientY - r.top) * scale,
    }));
    show([...line.current, ...next]);
  }
  function stop(e: React.PointerEvent) {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    const dots = line.current;
    show([]);
    const [from, to] = [dots[0], dots[dots.length - 1]];
    // A tap is a dot with a pen, and nothing with a shape.
    if (
      !from ||
      (isShape(pen) && Math.hypot(to.x - from.x, to.y - from.y) < 30)
    )
      return;
    const { story, change } = store.getState();
    const stroke = ink(pen, dots);
    let next = drawStroke(story, slideId, drawing.current, stroke);
    if (next === story) {
      drawing.current = newId();
      next = drawStroke(story, slideId, drawing.current, stroke);
    }
    if (next === story) return onFull();
    change(() => next);
  }
  return (
    <div
      className="draw-layer"
      onPointerDown={(e) => {
        // One finger draws. A resting palm must not.
        if (e.button || pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        add(e);
      }}
      onPointerMove={(e) => e.pointerId === pointer.current && add(e)}
      onPointerUp={stop}
      onPointerCancel={(e) => {
        if (e.pointerId !== pointer.current) return;
        pointer.current = null;
        show([]);
      }}
    >
      {shown.length > 0 && (
        <Drawing strokes={[ink(pen, shown)]} view={canvas} />
      )}
    </div>
  );
}

export function DrawPanel({
  store,
  pen,
  onPen,
  onFull,
  done,
}: {
  store: EditorStore;
  pen: Pen;
  onPen: (pen: Pen) => void;
  onFull: () => void;
  done: () => void;
}) {
  /** For keyboards: a shape in the middle, ready to move and scale. */
  function centre() {
    const id = newId();
    const { story, slideId, change } = store.getState();
    const next = drawStroke(
      story,
      slideId,
      id,
      ink(pen, [
        { x: 340, y: 860 },
        { x: 740, y: 1060 },
      ]),
    );
    if (next === story) return onFull();
    change(() => next, { selected: id });
    done();
  }
  return (
    <>
      <div className="draw-row" role="group" aria-label="Tool">
        {(Object.keys(tools) as Pen["tool"][]).map((tool) => (
          <button
            key={tool}
            type="button"
            aria-pressed={pen.tool === tool}
            onClick={() => onPen({ ...pen, tool })}
          >
            {tools[tool]}
          </button>
        ))}
      </div>
      <div className="draw-row draw-ink">
        <div className="swatches" role="group" aria-label="Colour">
          {Object.entries(inks).map(([name, color]) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              aria-pressed={pen.color === color}
              style={{ background: `var(--color-${color})` }}
              onClick={() => onPen({ ...pen, color })}
            />
          ))}
        </div>
        <div className="draw-sizes" role="group" aria-label="Line">
          {Object.entries(sizes).map(([name, size]) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              aria-pressed={pen.size === size}
              onClick={() => onPen({ ...pen, size })}
            >
              <i style={{ height: 2 + size / 3 }} />
            </button>
          ))}
        </div>
      </div>
      {isShape(pen) && (
        <button type="button" className="draw-centre" onClick={centre}>
          Or put one in the middle
        </button>
      )}
      <small>This doesn’t hide anything. Crop or cover does.</small>
    </>
  );
}
