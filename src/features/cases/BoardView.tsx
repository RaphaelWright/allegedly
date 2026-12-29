"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  happenedLabel,
  sureLabels,
  viewedBoard,
  type ViewedBoard,
} from "@allegedly/contracts";
import { useLive } from "../live";
import { ClueMedia } from "./ClueMedia";
import { brief, kindNames } from "./clues";
import { Corkboard } from "./Corkboard";
import { Sheet } from "./Sheet";
import { Timeline } from "./Timeline";

const views = ["Board", "Timeline"] as const;

/** A shared board for someone who only looks. It keeps up with the squad. */
export function BoardView({
  token,
  initial,
}: {
  token: string;
  initial: ViewedBoard;
}) {
  const base = "/b/" + token;
  const [board, setBoard] = useState(initial);
  const [view, setView] = useState<(typeof views)[number]>("Board");
  const [open, setOpen] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  async function refresh() {
    try {
      const response = await fetch(base + "/board", { cache: "no-store" });
      if (response.status === 404) return setGone(true);
      if (response.ok) setBoard(viewedBoard.parse(await response.json()));
    } catch {
      // Offline. The next change or check catches up.
    }
  }
  useEffect(() => {
    // Once a tab, so a reload is not another opening.
    const key = "allegedly-opened:" + token;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage is off. Count it anyway.
    }
    void fetch("/b/" + token + "/open", {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  }, [token]);
  useLive(gone ? null : base + "/live", refresh);

  if (gone)
    return (
      <section className="paper-sheet">
        <h1>This board is closed.</h1>
        <p>The link was turned off or replaced. Ask whoever sent it.</p>
        <Link className="button" href="/">
          What’s Allegedly?
        </Link>
      </section>
    );

  const clue = board.clues.find((c) => c.id === open);
  return (
    <>
      <div className="case-title">
        <h1>{board.title}</h1>
      </div>
      <p className="case-small case-viewing">
        <b>Just looking.</b> It’s one side of the story, and a hunch isn’t a
        fact. Tap a clue to read it.
      </p>
      <div className="case-views" role="group" aria-label="View">
        {views.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={view === name}
            onClick={() => setView(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {view === "Board" ? (
        <Corkboard board={board} base={base} onOpen={(c) => setOpen(c.id)} />
      ) : (
        <Timeline
          board={board}
          base={base}
          viewer
          onOpen={(c) => setOpen(c.id)}
        />
      )}
      {clue && (
        <Sheet
          key={clue.id}
          title={clue.kind === "person" ? clue.name : kindNames[clue.kind]}
          onClose={() => setOpen(null)}
        >
          <ClueMedia base={base} clue={clue} alt={clue.text || "Picture"} />
          {clue.text && <p className="case-words">{clue.text}</p>}
          <p className="case-small">
            {[
              clue.kind !== "person" && sureLabels[clue.sure],
              clue.happened && happenedLabel(clue.happened),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <ul className="case-ties">
            {board.strings.map((s) => {
              if (s.from !== clue.id && s.to !== clue.id) return null;
              const id = s.from === clue.id ? s.to : s.from;
              const other = board.clues.find((c) => c.id === id);
              return (
                other && (
                  <li key={s.id}>
                    <button type="button" onClick={() => setOpen(id)}>
                      Tied to “{brief(other)}”{s.label && ": " + s.label}
                    </button>
                  </li>
                )
              );
            })}
          </ul>
        </Sheet>
      )}
    </>
  );
}
