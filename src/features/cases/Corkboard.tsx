"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  corkboard,
  happenedLabel,
  type ViewedBoard,
  type ViewedClue,
} from "@allegedly/contracts";
import { CluePlay } from "./ClueVoice";
import { brief, keepOn, kindNames, mediaUrl } from "./clues";

type Point = { x: number; y: number };
const zooms = [0.35, 0.6, 1];
const arrows: Record<string, Point> = {
  ArrowLeft: { x: -20, y: 0 },
  ArrowRight: { x: 20, y: 0 },
  ArrowUp: { x: 0, y: -20 },
  ArrowDown: { x: 0, y: 20 },
};
const pin = ({ x, y }: Point) => ({
  x: x + corkboard.card.width / 2,
  y: y + 8,
});

/**
 * Clues and the strings between them. Tapping one pin, then another, ties them.
 * A finger scrolls the board and moves a clue by dragging its pin. A mouse can
 * drag the whole card. Without the handlers for changes it is only for looking.
 */
export function Corkboard({
  board,
  base,
  tying = null,
  onLook,
  onOpen,
  onPin,
  onString,
  onPlace,
}: {
  board: Pick<ViewedBoard, "clues" | "strings">;
  /** Where the page and its files live. */
  base: string;
  /** The clue a new string starts from. */
  tying?: string | null;
  /** Told where the middle of the screen is, so new clues land there. */
  onLook?: (middle: Point) => void;
  onOpen: (clue: ViewedClue) => void;
  /** A pin was tapped, to start a string or to end one. */
  onPin?: (clue: ViewedClue) => void;
  onString?: (id: string) => void;
  onPlace?: (id: string, place: Point) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(2);
  const scale = zooms[zoom];
  const [held, setHeld] = useState<({ id: string } & Point) | null>(null);
  const grab = useRef<{
    id: string;
    from: Point;
    start: Point;
    moved: boolean;
  } | null>(null);
  const wasDrag = useRef(false);
  const nudge = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(nudge.current), []);

  const placed = (c: ViewedClue): Point => (held?.id === c.id ? held : c);
  const height = Math.min(
    corkboard.height,
    Math.max(760, ...board.clues.map((c) => placed(c).y + 420)),
  );
  const middleOf = (node: HTMLElement, at: number) => ({
    x: (node.scrollLeft + node.clientWidth / 2) / at,
    y: (node.scrollTop + node.clientHeight / 2) / at,
  });
  const look = useEffectEvent(() => {
    if (frame.current) onLook?.(middleOf(frame.current, scale));
  });
  useEffect(() => look(), []);

  function change(step: number) {
    const node = frame.current;
    const next = zoom + step;
    if (!node || !zooms[next]) return;
    const { x, y } = middleOf(node, scale);
    setZoom(next);
    requestAnimationFrame(() => {
      node.scrollTo(
        x * zooms[next] - node.clientWidth / 2,
        y * zooms[next] - node.clientHeight / 2,
      );
      onLook?.(middleOf(node, zooms[next]));
    });
  }
  const drag = (clue: ViewedClue) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      wasDrag.current = false;
      if (e.button || tying || !onPlace) return;
      const handle = (e.target as Element).closest(".clue-pin");
      if (e.pointerType !== "mouse" && !handle) return;
      grab.current = {
        id: clue.id,
        from: placed(clue),
        start: { x: e.clientX, y: e.clientY },
        moved: false,
      };
      // Capture on the button itself, so a tap still counts as its click.
      const button = (e.target as Element).closest("button");
      (button ?? e.currentTarget).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const g = grab.current;
      if (g?.id !== clue.id) return;
      const by = { x: e.clientX - g.start.x, y: e.clientY - g.start.y };
      if (!g.moved && Math.hypot(by.x, by.y) < 6) return;
      g.moved = true;
      setHeld({
        id: clue.id,
        ...keepOn({
          x: g.from.x + by.x / scale,
          y: g.from.y + by.y / scale,
        }),
      });
    },
    onPointerUp: () => {
      const g = grab.current;
      grab.current = null;
      if (!g?.moved || !held) return;
      wasDrag.current = true;
      onPlace?.(clue.id, { x: held.x, y: held.y });
      setHeld(null);
    },
    onPointerCancel: () => {
      grab.current = null;
      setHeld(null);
    },
  });
  function press(clue: ViewedClue, then: (clue: ViewedClue) => void) {
    // Capturing the pointer sends the click that ends a drag here as well.
    if (wasDrag.current) return void (wasDrag.current = false);
    then(clue);
  }
  function keys(e: React.KeyboardEvent, clue: ViewedClue) {
    const by = arrows[e.key];
    if (!by || !onPlace) return;
    e.preventDefault();
    const at = placed(clue);
    const next = keepOn({ x: at.x + by.x, y: at.y + by.y });
    setHeld({ id: clue.id, ...next });
    clearTimeout(nudge.current);
    nudge.current = setTimeout(() => {
      onPlace(clue.id, next);
      setHeld(null);
    }, 500);
  }

  const at = new Map(board.clues.map((c) => [c.id, pin(placed(c))]));
  const names = new Map(board.clues.map((c) => [c.id, brief(c)]));
  const strings = board.strings.flatMap((s) => {
    const [a, b] = [at.get(s.from), at.get(s.to)];
    if (!a || !b) return [];
    // String hangs a little, more so when it is long.
    const sag = 14 + Math.hypot(a.x - b.x, a.y - b.y) * 0.08;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag };
    return [{ ...s, a, b, middle, sag }];
  });
  return (
    <div className="cork-wrap">
      <div className="cork-zoom">
        <button
          type="button"
          aria-label="Zoom out"
          disabled={!zoom}
          onClick={() => change(-1)}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom === zooms.length - 1}
          onClick={() => change(1)}
        >
          +
        </button>
      </div>
      <div
        ref={frame}
        className="cork"
        data-tying={tying ? true : undefined}
        role="region"
        aria-label="Corkboard"
        tabIndex={0}
        onScroll={(e) => onLook?.(middleOf(e.currentTarget, scale))}
      >
        <div
          className="cork-size"
          style={{ width: corkboard.width * scale, height: height * scale }}
        >
          <div
            className="cork-inner"
            style={{
              width: corkboard.width,
              height,
              transform: "scale(" + scale + ")",
            }}
          >
            {board.clues.map((clue) => {
              const { x, y } = placed(clue);
              return (
                <div
                  key={clue.id}
                  className="clue"
                  data-kind={clue.kind}
                  data-sure={clue.sure}
                  data-held={held?.id === clue.id || undefined}
                  data-from={tying === clue.id || undefined}
                  style={{ left: x, top: y }}
                  {...drag(clue)}
                >
                  <button
                    type="button"
                    className="clue-face"
                    disabled={tying === clue.id}
                    onClick={() => press(clue, onOpen)}
                  >
                    <span className="sr-only">
                      {tying && "Tie to "}
                      {kindNames[clue.kind]}
                    </span>
                    {clue.kind === "image" && (
                      <picture>
                        <img
                          src={mediaUrl(base, clue, true)}
                          alt=""
                          loading="lazy"
                          draggable={false}
                        />
                      </picture>
                    )}
                    {clue.kind === "voice" && (
                      <span className="clue-wave" aria-hidden="true" />
                    )}
                    {clue.kind === "person" && <b>{clue.name}</b>}
                    {clue.text && (
                      <span className="clue-text">{clue.text}</span>
                    )}
                    <small>
                      {clue.sure === "hunch"
                        ? "HUNCH"
                        : clue.sure === "heard"
                          ? "HEARD IT"
                          : ""}
                      {clue.happened && (
                        <span>
                          {happenedLabel(clue.happened).replace(/ \d{4}/, "")}
                        </span>
                      )}
                    </small>
                  </button>
                  {clue.kind === "voice" && !tying && (
                    <CluePlay
                      src={mediaUrl(base, clue)}
                      label={brief(clue)}
                      allow={() => {
                        const tapped = !wasDrag.current;
                        wasDrag.current = false;
                        return tapped;
                      }}
                    />
                  )}
                  {onPin ? (
                    <button
                      type="button"
                      className="clue-pin"
                      aria-label={
                        tying === clue.id
                          ? "Stop connecting " + brief(clue)
                          : tying
                            ? "Tie to " + brief(clue)
                            : "Connect " +
                              brief(clue) +
                              ". To move it, use the arrow keys or drag."
                      }
                      onClick={() => press(clue, onPin)}
                      onKeyDown={(e) => keys(e, clue)}
                    />
                  ) : (
                    <span className="clue-pin" aria-hidden="true" />
                  )}
                </div>
              );
            })}
            <svg
              className="cork-strings"
              width={corkboard.width}
              height={height}
              aria-hidden="true"
            >
              {strings.map(({ id, a, b, middle, sag }) => (
                <path
                  key={id}
                  d={
                    `M${a.x} ${a.y}Q${middle.x} ` +
                    `${middle.y + sag} ${b.x} ${b.y}`
                  }
                />
              ))}
            </svg>
            {strings.map(({ id, from, to, label, middle }) => {
              const tag = {
                className: "string-tag",
                "data-bare": !label || undefined,
                style: { left: middle.x, top: middle.y },
                "aria-label":
                  "String between " +
                  names.get(from) +
                  " and " +
                  names.get(to) +
                  (label ? ": " + label : ""),
                children: label && <span>{label}</span>,
              };
              return onString ? (
                <button
                  key={id}
                  type="button"
                  {...tag}
                  onClick={() => onString(id)}
                />
              ) : (
                <div key={id} role="img" {...tag} />
              );
            })}
          </div>
        </div>
      </div>
      {!board.clues.length && (
        <p className="cork-empty">
          {onPin
            ? "Nothing here yet. What’s the first thing that felt off?"
            : "Nothing pinned yet. Check back later."}
        </p>
      )}
    </div>
  );
}
