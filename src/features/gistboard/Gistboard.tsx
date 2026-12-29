"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  aesthetics,
  templateGuide,
  templateBoard,
  boardSlides,
  maxMoments,
  maxSlides,
  spillBoard,
  type Moment,
  type SpillBoard,
} from "@allegedly/contracts";
import { generateGist } from "@/app/desk/story-actions";
import { newId } from "@/features/editor/store";
import { AddMoment } from "./AddMoment";
import { blank, kindOrder, kinds, type BoardFile, type Kind } from "./kinds";
import { MomentCard } from "./MomentCard";
import { createBoardSaver, type BoardStatus } from "./saver";
import "./gistboard.css";

const statuses: Record<BoardStatus, string> = {
  saved: "Saved",
  waiting: "Saving…",
  saving: "Saving…",
  offline: "Not saved yet. We’ll keep trying.",
  invalid: "Something isn’t adding up. Check your last change.",
  conflict: "This gist changed in another tab or device.",
};
/** Where a new moment goes: before another one, or at the end. */
type Spot = { before: string | null; kind: Kind | null };

export function Gistboard({
  id,
  title,
  initial,
  revision,
  files: filed,
  hasStory,
  edited,
}: {
  id: string;
  title: string;
  initial: SpillBoard;
  revision: number;
  files: BoardFile[];
  hasStory: boolean;
  /** Slides were changed in the editor since they were last built. */
  edited: boolean;
}) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState(initial);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<BoardStatus>("saved");
  const [saver] = useState(() =>
    createBoardSaver(id, { revision, board: initial }, setStatus),
  );
  const [files, setFiles] = useState(filed);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [ideas, setIdeas] = useState(true);
  const [removed, setRemoved] = useState<{ moment: Moment; at: number } | null>(
    null,
  );
  const [note, setNote] = useState("");
  // A new object each time, so the same place can be focused twice.
  const [focus, setFocusTo] = useState<{ selector: string } | null>(null);
  const setFocus = (selector: string) => setFocusTo({ selector });
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const { moments } = board;
  const slides = useMemo(() => {
    const clean = spillBoard.safeParse(board);
    return clean.success ? boardSlides(title, clean.data).length : 0;
  }, [board, title]);
  const full = moments.length >= maxMoments;
  const long = slides > maxSlides;

  useEffect(() => {
    const stop = saver.watch();
    const frame = requestAnimationFrame(() => {
      const recovered = saver.restore();
      if (recovered) {
        setBoard(recovered);
        setNote("Restored your unsent edits from this tab.");
      }
      setReady(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, [saver]);
  useEffect(() => {
    if (ready) saver.change(board);
  }, [saver, board, ready]);
  useEffect(() => {
    if (status === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);
  useEffect(() => {
    if (focus)
      root.current?.querySelector<HTMLElement>(focus.selector)?.focus();
  }, [focus]);

  const setMoments = (change: (all: Moment[]) => Moment[]) =>
    setBoard((b) => ({ ...b, moments: change(b.moments) }));
  function insert(added: Moment[], before: string | null) {
    setMoments((all) => {
      const fits = added.slice(0, maxMoments - all.length);
      const at = all.findIndex((m) => m.id === before);
      return all.toSpliced(at < 0 ? all.length : at, 0, ...fits);
    });
    setSpot(null);
    setRemoved(null);
    setNote("");
    setFocus(`[data-moment="${added[0].id}"] [data-first]`);
  }
  function startOutline() {
    const outline = templateBoard(board.template).moments;
    setMoments((all) => all.length ? all : outline);
    setSpot(null);
    setRemoved(null);
    setFocus(`[data-moment="${outline[0].id}"] [data-first]`);
  }
  function pick(kind: Exclude<Kind, "image" | "voice">, before: string | null) {
    insert([blank(kind, newId())], before);
  }
  function attach(
    added: BoardFile[],
    isNew: boolean,
    before: string | null,
    error = "",
  ) {
    if (isNew) setFiles((all) => [...added, ...all]);
    insert(
      added.map((file) => {
        const point = { id: newId(), when: "", assetId: file.id };
        return file.kind === "voice"
          ? { ...point, type: "voice", title: "", transcript: "" }
          : { ...point, type: "image", caption: "" };
      }),
      before,
    );
    setNote(error || (added.length > 1 ? added.length + " pictures added." : ""));
  }
  function move(at: number, by: 1 | -1) {
    const moment = moments[at];
    const to = at + by;
    setMoments((all) => all.toSpliced(at, 1).toSpliced(to, 0, moment));
    setNote(`Moved to spot ${to + 1} of ${moments.length}.`);
    // At either end this button switches off, so focus the other one.
    const end = to === 0 || to === moments.length - 1;
    setFocus(
      `[data-moment="${moment.id}"] [data-move="${end ? -by : by}"]:not(:disabled)`,
    );
  }
  function remove(at: number) {
    setRemoved({ moment: moments[at], at });
    setMoments((all) => all.toSpliced(at, 1));
    setNote("");
    setFocus(".board-undo");
  }
  async function build() {
    setBusy(true);
    setError("");
    try {
      if (!(await saver.flush())) return;
      const result = await generateGist(id, saver.revision());
      if (!result) return router.push("/desk/gists/" + id);
      if (result.error === "conflict") setStatus("conflict");
      else
        setError("Something isn’t adding up. Check the board and try again.");
    } catch {
      setError("Couldn’t build it. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  const adder = (before: string | null, label: string) => {
    if (spot && spot.before === before)
      return (
        <AddMoment
          key={(before ?? "end") + spot.kind}
          first={spot.kind}
          files={files}
          room={maxMoments - moments.length}
          onPick={(kind) => pick(kind, before)}
          onFiles={(added, isNew, error) =>
            attach(added, isNew, before, error)
          }
          onClose={() => {
            setSpot(null);
            setFocus(`[data-dot="${before ?? "end"}"]`);
          }}
        />
      );
    return (
      <button
        type="button"
        className="board-dot"
        data-dot={before ?? "end"}
        disabled={full}
        aria-label={label}
        onClick={() => {
          setFocusTo(null);
          setSpot({ before, kind: null });
        }}
      >
        <span aria-hidden="true">+</span>
        {before === null && (
          <b>{moments.length ? "Then what happened?" : "Start here"}</b>
        )}
      </button>
    );
  };
  const nudges = kindOrder
    .filter((kind) => !moments.some((m) => m.type === kind))
    .slice(0, 3);
  if (!ready) return <p role="status">Opening your gistboard…</p>;
  return (
    <div ref={root} className="spill board">
      <small>GISTBOARD · {title}</small>
      <h1>Start from the beginning.</h1>
      <p>
        Tap a dot to add what happened next: text, a picture or a voice note.
        Mix them however you like.
      </p>
      <details className="board-look">
        <summary>
          The look: <b>{board.template}</b>
        </summary>
        <fieldset>
          <legend className="sr-only">Template</legend>
          {aesthetics.map((name) => (
            <label key={name} className="spill-look" data-look={name}>
              <input
                type="radio"
                name="template"
                checked={board.template === name}
                onChange={() => setBoard((b) => ({ ...b, template: name }))}
              />
              <span>
                <b>{name}</b>
                <br />
                {templateGuide[name].purpose}
              </span>
            </label>
          ))}
        </fieldset>
      </details>
      {!moments.length && (
        <div className="board-outline">
          <p>{templateGuide[board.template].beats.map(([heading]) => heading).join(" → ")}</p>
          <button type="button" className="text-link" onClick={startOutline}>
            Use the {board.template} outline
          </button>
        </div>
      )}
      <ol className="board-line">
        {moments.map((m, i) => (
          <li key={m.id}>
            {adder(m.id, "Add something before moment " + (i + 1))}
            <MomentCard
              example={templateGuide[board.template].beats.find(([heading]) => heading === m.when)?.[1]}
              moment={m}
              at={i}
              count={moments.length}
              onChange={(next) =>
                setMoments((all) => all.map((x) => (x.id === m.id ? next : x)))
              }
              onMove={(by) => move(i, by)}
              onRemove={() => remove(i)}
              onNote={setNote}
            />
          </li>
        ))}
        <li className="board-end">
          {adder(
            null,
            moments.length ? "Add what happened next" : "Start here",
          )}
        </li>
      </ol>
      {ideas && !spot && nudges.length > 0 && !full && (
        <section className="board-ideas" aria-label="Ideas">
          <h2>Not sure what’s next?</h2>
          {nudges.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => {
                if (kind !== "image" && kind !== "voice")
                  return pick(kind, null);
                setFocusTo(null);
                setSpot({ before: null, kind });
              }}
            >
              <b>{kinds[kind].idea}</b>
              {kinds[kind].hint}
            </button>
          ))}
          <button
            type="button"
            className="text-link"
            onClick={() => setIdeas(false)}
          >
            Hide ideas
          </button>
        </section>
      )}
      {full && <p>That’s {maxMoments} moments, the most one gist can hold.</p>}
      {edited && (
        <label className="spill-check">
          <input
            type="checkbox"
            checked={replace}
            onChange={(e) => setReplace(e.target.checked)}
          />
          <span>
            Rebuilding makes new slides from this board. Replace the ones I
            edited by hand.
          </span>
        </label>
      )}
      <footer className="board-foot">
        <div>
          <p role="status" data-status={status}>
            {statuses[status]}
          </p>
          <p role="status">
            {removed ? kinds[removed.moment.type].name + " removed." : note}
          </p>
          {removed && (
            <button
              type="button"
              className="text-link board-undo"
              onClick={() => {
                const { moment, at } = removed;
                insert([moment], moments[at]?.id ?? null);
              }}
            >
              Undo
            </button>
          )}
          {status === "conflict" && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                saver.discard();
                window.location.reload();
              }}
            >
              Discard my local edits and load the latest version
            </button>
          )}
          <p role="alert">
            {long
              ? `That’s ${slides} slides. The most is ${maxSlides}, so trim some text.`
              : error}
          </p>
        </div>
        <button
          type="button"
          className="button"
          disabled={
            busy ||
            slides < 3 ||
            long ||
            status === "conflict" ||
            (edited && !replace)
          }
          onClick={build}
        >
          {busy
            ? "Filing…"
            : hasStory
              ? "Rebuild my slides"
              : "Make it dramatic"}
          {!busy && <Icon name="out" />}
        </button>
      </footer>
    </div>
  );
}
