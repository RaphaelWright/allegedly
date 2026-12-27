import type { Stroke } from "@allegedly/contracts";

/** Curves through the middle of each step. A repeated point stays a corner. */
function path(points: number[]) {
  const [x, y] = points;
  // A zero-length line with a round cap is a dot.
  if (points.length < 4) return `M${x} ${y}h0`;
  let d = `M${x} ${y}`;
  for (let i = 2; i < points.length - 2; i += 2) {
    const [cx, cy, nx, ny] = points.slice(i, i + 4);
    d += `Q${cx} ${cy} ${(cx + nx) / 2} ${(cy + ny) / 2}`;
  }
  return d + `L${points.at(-2)} ${points.at(-1)}`;
}

/** Ink on a slide, or under the finger while it is being drawn. */
export function Drawing({
  strokes,
  view,
  label,
}: {
  strokes: Stroke[];
  view: { width: number; height: number };
  label?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      preserveAspectRatio="none"
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
    >
      {strokes.map((s, i) => (
        <path
          key={i}
          d={path(s.points)}
          fill="none"
          stroke={`var(--color-${s.color})`}
          strokeWidth={s.size}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={s.highlight ? 0.45 : undefined}
        />
      ))}
    </svg>
  );
}
