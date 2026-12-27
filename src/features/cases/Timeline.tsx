import {
  byTime,
  happenedLabel,
  sureLabels,
  type CaseBoard,
  type Clue,
} from "@allegedly/contracts";
import { brief, kindNames, mediaUrl } from "./clues";

/** The same clues as a list, oldest first. Easier to read than a busy board. */
export function Timeline({
  board,
  tying,
  onOpen,
}: {
  board: CaseBoard;
  tying: string | null;
  onOpen: (clue: Clue) => void;
}) {
  const known = new Map(board.clues.map((c) => [c.id, c]));
  if (!board.clues.length)
    return (
      <p>
        Pin a clue and it shows up here. Give it a date and it lands in order.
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
                <img
                  src={mediaUrl(board.id, clue, true)}
                  alt=""
                  loading="lazy"
                />
              </picture>
            )}
            <strong>
              {clue.kind === "voice" && "Voice note: "}
              {clue.kind === "person"
                ? clue.name + (clue.text && ", " + clue.text)
                : clue.text || kindNames[clue.kind]}
            </strong>
            <small>
              {clue.kind !== "person" && sureLabels[clue.sure] + " · "}
              {clue.by}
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
