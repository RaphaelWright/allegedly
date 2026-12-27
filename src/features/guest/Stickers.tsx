import { stickers, type Social } from "@allegedly/contracts";

type Sticker = (typeof stickers)[number];

/** Branded reactions for the slide on screen. */
export function Stickers({
  state,
  busy,
  onToggle,
}: {
  state?: Social["reactions"][string];
  busy: boolean;
  onToggle: (sticker: Sticker, on: boolean) => void;
}) {
  return (
    <div className="stickers" role="group" aria-label="React to this slide">
      {stickers.map((sticker) => {
        const mine = Boolean(state?.mine.includes(sticker));
        const count = state?.counts[sticker];
        return (
          <button
            key={sticker}
            aria-pressed={mine}
            aria-disabled={busy}
            onClick={() => !busy && onToggle(sticker, !mine)}
          >
            {sticker}
            {count && <b>{count}</b>}
          </button>
        );
      })}
    </div>
  );
}
