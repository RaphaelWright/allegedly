"use client";
import { useRef } from "react";

// Declared once so a re-render does not repaint a half-scratched panel.
function paint(el: HTMLCanvasElement | null) {
  const ctx = el?.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#b6b0ba";
  ctx.fillRect(0, 0, 300, 150);
  ctx.fillStyle = "#302831";
  ctx.font = "bold 17px monospace";
  ctx.textAlign = "center";
  ctx.fillText("SCRATCH HERE", 150, 80);
}
/** A silver panel over its children. Always offer a button alternative too. */
export function Scratch({
  reveal,
  children,
}: {
  reveal: () => void;
  children: React.ReactNode;
}) {
  const tiles = useRef(new Set<string>());
  return (
    <div className="scratch">
      {children}
      <canvas
        width={300}
        height={150}
        aria-hidden="true"
        ref={paint}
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
