"use client";
import { useRef, useState } from "react";
import { templates } from "@allegedly/contracts";
import { Launch } from "@/components/Interactions";
import { Icon } from "@/components/Icon";
export default function Deck() {
  const row = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; left: number } | null>(null),
    moved = useRef(false);
  const [index, setIndex] = useState(0);
  function choose(i: number) {
    const k = Math.max(0, Math.min(templates.length - 1, i));
    setIndex(k);
    const el = row.current?.children[k] as HTMLElement | undefined;
    if (el && row.current)
      row.current.scrollTo({
        left: el.offsetLeft - row.current.offsetLeft - 24,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  return (
    <>
      <div
        className="deck"
        ref={row}
        onPointerDown={(e) => {
          moved.current = false;
          if (e.pointerType === "mouse")
            drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft };
        }}
        onPointerMove={(e) => {
          if (!drag.current || !e.buttons) return;
          const d = e.clientX - drag.current.x;
          if (Math.abs(d) > 5) {
            moved.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.scrollLeft = drag.current.left - d;
          }
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            const k = Math.max(
              0,
              Math.min(templates.length - 1, index + (e.key === "ArrowRight" ? 1 : -1)),
            );
            choose(k);
            (row.current?.children[k] as HTMLElement)?.focus({
              preventScroll: true,
            });
          }
        }}
      >
        {templates.map((t, i) => (
          <button
            key={t.name}
            aria-pressed={i === index}
            className={"template theme-" + i}
            onClick={() => {
              if (!moved.current) choose(i);
            }}
          >
            <small>{t.label}</small>
            <strong>{t.title}</strong>
            <span>{t.name}</span>
          </button>
        ))}
      </div>
      <div className="deck-bar">
        <div>
          <button
            aria-label="Previous template"
            disabled={!index}
            onClick={() => choose(index - 1)}
          >
            <Icon name="left" alone />
          </button>
          <button
            aria-label="Next template"
            disabled={index === templates.length - 1}
            onClick={() => choose(index + 1)}
          >
            <Icon name="right" alone />
          </button>
        </div>
        <Launch kind="template" index={index} className="text-link">
          Preview {templates[index].name}
          <Icon name="out" />
        </Launch>
      </div>
    </>
  );
}
