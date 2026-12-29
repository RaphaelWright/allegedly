import {
  byTime,
  happenedLabel,
  sureLabels,
  type ViewedBoard,
  type ViewedClue,
} from "@allegedly/contracts";
import { brief, kindNames, mediaUrl } from "./clues";

/** The same clues as a list, oldest first. Easier to read than a busy board. */
export function Timeline({
  board,
  base,
  tying = null,
  viewer = false,
  onOpen,
}: {
  board: Pick<ViewedBoard, "strings"> & {
    clues: (ViewedClue & { by?: string })[];
  };
  /** Where the page and its files live. */
  base: string;
  tying?: string | null;
  /** Only looking, so not told how to pin. */
  viewer?: boolean;
  onOpen: (clue: ViewedClue) => void;
}) {
  const known = new Map(board.clues.map((c) => [c.id, c]));
  if (!board.clues.length)
    return (
      <p>
        {viewer
          ? "Nothing pinned yet. Check back later."
          : "Pin a clue and it shows up here. Give it a date and it lands in order."}
      </p>
    );
  return (
    <ol className="case-timeline">
      {byTime(board.clues).map((clue) => (
        <li key={clue.id} data-kind={clue.kind}>
          <button
            type="button"
            disabled={tying === clue.id}
            onClick={() => onOpen(clue)}
          >
            {clue.kind !== "person" && (
              <small>
                {clue.happened ? happenedLabel(clue.happened) : "No date yet"}
              </small>
            )}
            {clue.kind === "image" && (
              <picture>
                <img src={mediaUrl(base, clue, true)} alt="" loading="lazy" />
              </picture>
            )}
            <strong>
              {clue.kind === "voice" && "Voice note: "}
              {clue.kind === "person"
                ? clue.name + (clue.text && ", " + clue.text)
                : clue.text || kindNames[clue.kind]}
            </strong>
            <small>
              {[clue.kind !== "person" && sureLabels[clue.sure], clue.by]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </button>
          {board.strings
            .filter((s) => s.from === clue.id || s.to === clue.id)
            .map((s) => {
              const other = known.get(s.from === clue.id ? s.to : s.from);
              return (
                other && (
                  <p key={s.id} className="case-tie">
                    Tied to “{brief(other)}”{s.label && ": " + s.label}
                  </p>
                )
              );
            })}
        </li>
      ))}
    </ol>
  );
}
