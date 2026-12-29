import type { Watermark as Mark } from "@allegedly/contracts";

const lines = Array.from({ length: 9 }, (_, i) => i);
/**
 * Whose copy this is, written across every slide so a screenshot carries it.
 * It discourages passing copies on. It cannot stop anyone who edits it out.
 */
export function Watermark({ name, code }: NonNullable<Mark>) {
  const words = (name ? name + " · " : "") + code;
  return (
    // Hidden from screen readers. The note under the story says it once.
    <div className="copy-mark" aria-hidden="true">
      {lines.map((line) => (
        <span key={line}>{(words + "   ").repeat(6)}</span>
      ))}
    </div>
  );
}
