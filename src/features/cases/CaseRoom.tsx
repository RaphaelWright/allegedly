"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  caseBoard,
  caseLimits,
  happenedLabel,
  sureLabels,
  type CaseBoard,
  type Clue,
  type ClueContent,
  type SpillBoard,
} from "@allegedly/contracts";
import {
  caseToGist,
  cutString,
  editClue,
  pinClue,
  placeClue,
  sayInCase,
  tieString,
  unpinClue,
  unsayInCase,
} from "@/app/desk/case-actions";
import { useLive } from "../live";
import { Chat } from "./Chat";
import { ClueFields, NewClue, type CaseFileItem } from "./ClueForm";
import { ClueMedia } from "./ClueMedia";
import { brief, freeSpot, kindNames, openedLabel } from "./clues";
import { Corkboard } from "./Corkboard";
import { ShareBoard } from "./ShareBoard";
import { Sheet } from "./Sheet";
import { Squad } from "./Squad";
import { Timeline } from "./Timeline";
import { WrapUp } from "./WrapUp";

type Open =
  | { is: "new"; text?: string }
  | { is: "clue"; id: string; editing?: boolean }
  | { is: "string"; from: string; to: string }
  | { is: "squad" }
  | { is: "share" }
  | { is: "wrap" };
const views = ["Board", "Timeline", "Chat"] as const;
const failed = "That didn’t go through. Check your connection and try again.";

export function CaseRoom({
  initial,
  files,
  look,
}: {
  initial: CaseBoard;
  files: CaseFileItem[];
  look: SpillBoard["template"];
}) {
  const router = useRouter();
  const [board, setBoard] = useState(initial);
  const [view, setView] = useState<(typeof views)[number]>("Board");
  const [open, setOpen] = useState<Open | null>(null);
  const [tying, setTying] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  // The last chat message read, so the tab can say when there is more.
  const [read, setRead] = useState(initial.messages.at(-1)?.id);
  const middle = useRef({ x: 180, y: 220 });
  // Counts starts and ends of saves, so an older fetch never undoes one.
  const saves = useRef(0);
  const base = "/desk/cases/" + board.id;

  async function refresh() {
    const before = saves.current;
    try {
      const response = await fetch(base + "/board", { cache: "no-store" });
      if (response.status === 404) return setGone(true);
      if (!response.ok) return;
      const now = caseBoard.parse(await response.json());
      if (before === saves.current) setBoard(now);
    } catch {
      // Offline. The next change or check catches up.
    }
  }
  useLive(gone ? null : base + "/live", refresh);

  /** Save one change, then show the board as everyone sees it. */
  async function run(work: () => Promise<{ error?: string }>) {
    setError("");
    setBusy(true);
    saves.current++;
    let result: { error?: string };
    try {
      // Undefined when the action moved on to another page.
      result = (await work()) ?? {};
    } catch {
      result = { error: failed };
    }
    saves.current++;
    await refresh();
    setBusy(false);
    if (result.error) setError(result.error);
    return !result.error;
  }
  const close = () => {
    setOpen(null);
    setError("");
  };
  const saveAndClose = async (work: () => Promise<{ error?: string }>) => {
    if (await run(work)) close();
  };

  /** Pin one after another, so each takes the next empty spot. */
  async function pinAll(contents: ClueContent[]) {
    const taken: { x: number; y: number }[] = [...board.clues];
    let pinned = 0;
    const ok = await run(async () => {
      for (const clue of contents) {
        const spot = freeSpot(taken, middle.current);
        const result = await pinClue(board.id, { clue, ...spot }).catch(() => ({
          error: failed,
        }));
        if (result.error)
          return {
            error: pinned
              ? `${pinned} of ${contents.length} pictures were pinned. ${result.error} The rest are in your Receipts.`
              : result.error,
          };
        taken.push(spot);
        pinned++;
      }
      return {};
    });
    // Some are up already, so trying them all again would pin those twice.
    if (ok) close();
    else if (pinned) setOpen(null);
  }

  function choose(clue: Pick<Clue, "id">) {
    if (!tying) return setOpen({ is: "clue", id: clue.id });
    setOpen({ is: "string", from: tying, to: clue.id });
    setTying(null);
  }
  function pickPin(clue: Pick<Clue, "id">) {
    if (tying === clue.id) setTying(null);
    else if (tying) choose(clue);
    else setTying(clue.id);
  }
  function place(id: string, spot: { x: number; y: number }) {
    setBoard((now) => ({
      ...now,
      clues: now.clues.map((c) => (c.id === id ? { ...c, ...spot } : c)),
    }));
    void run(() => placeClue(board.id, id, spot));
  }
  function show(next: typeof view) {
    // Read on the way in and on the way out.
    if (next === "Chat" || view === "Chat") setRead(board.messages.at(-1)?.id);
    setView(next);
  }

  if (gone)
    return (
      <section className="paper-sheet">
        <h1>You’re off the case.</h1>
        <p>It was deleted, or the lead took you off it.</p>
        <Link className="button" href="/desk/cases">
          Back to my cases
        </Link>
      </section>
    );

  const clue = open?.is === "clue" && board.clues.find((c) => c.id === open.id);
  const pair =
    open?.is === "string" &&
    [open.from, open.to].map((id) => board.clues.find((c) => c.id === id));
  const tied =
    open?.is === "string" &&
    board.strings.find(
      (s) =>
        [s.from, s.to].includes(open.from) && [s.from, s.to].includes(open.to),
    );
  const unread =
    view !== "Chat" &&
    board.messages.length > 0 &&
    board.messages.at(-1)?.id !== read &&
    !board.messages.at(-1)?.mine;
  const problem = (
    <p className="case-error" role="alert">
      {error}
    </p>
  );
  return (
    <>
      <div className="case-title">
        <h1>{board.title}</h1>
        <button
          type="button"
          className="case-people"
          onClick={() => setOpen({ is: "squad" })}
        >
          {board.members.length > 1
            ? board.members.length + " on the case"
            : "Just you"}
        </button>
        {board.lead && (
          <button
            type="button"
            className="case-people case-share"
            onClick={() => setOpen({ is: "share" })}
          >
            Share
          </button>
        )}
      </div>
      {board.viewing && (
        <p className="case-small case-viewing">
          <b>Open for viewing.</b> Anyone with the link can see every clue and
          string. Names and the chat stay with the squad.
          {board.views !== null && <> {openedLabel(board.views)}</>}
        </p>
      )}
      <div className="case-views" role="group" aria-label="View">
        {views.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={view === name}
            onClick={() => show(name)}
          >
            {name}
            {name === "Chat" && unread && (
              <b>
                <span className="sr-only">, </span>new
              </b>
            )}
          </button>
        ))}
      </div>
      {!open && problem}
      {view === "Board" && board.clues.length > 1 && !board.strings.length && (
        <p className="case-small case-hint">
          Tap one pin, then another, to connect them. Drag a pin to move it.
        </p>
      )}
      {view === "Board" && (
        <Corkboard
          board={board}
          base={base}
          tying={tying}
          onLook={(spot) => {
            middle.current = spot;
          }}
          onOpen={choose}
          onPin={pickPin}
          onPlace={place}
          onString={(id) => {
            const s = board.strings.find((one) => one.id === id);
            if (s && !tying) setOpen({ is: "string", from: s.from, to: s.to });
          }}
        />
      )}
      {view === "Timeline" && (
        <Timeline board={board} base={base} tying={tying} onOpen={choose} />
      )}
      {view === "Chat" && (
        <Chat
          board={board}
          busy={busy}
          onSay={(text) => run(() => sayInCase(board.id, text))}
          onUnsay={(id) => void run(() => unsayInCase(board.id, id))}
          onPin={(text) => setOpen({ is: "new", text })}
        />
      )}
      {view !== "Chat" && (
        <div className="case-bar">
          {tying ? (
            <>
              <p role="status">
                {board.clues.length > 1
                  ? "Now tap the pin it connects to."
                  : "Pin another clue first."}
              </p>
              <button
                type="button"
                className="text-link"
                onClick={() => setTying(null)}
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="button"
                onClick={() => setOpen({ is: "new" })}
              >
                Pin a clue
              </button>
              {board.lead && (
                <button
                  type="button"
                  className="button case-alt"
                  onClick={() => setOpen({ is: "wrap" })}
                >
                  Make it a gist
                </button>
              )}
            </>
          )}
        </div>
      )}

      {open?.is === "new" && (
        <Sheet title="Pin a clue" onClose={close}>
          <NewClue
            files={files}
            text={open.text}
            room={caseLimits.clues - board.clues.length}
            busy={busy}
            onPinAll={(contents) => void pinAll(contents)}
            onPin={(content) =>
              saveAndClose(() =>
                pinClue(board.id, {
                  clue: content,
                  ...freeSpot(board.clues, middle.current),
                }),
              )
            }
          />
          {problem}
        </Sheet>
      )}
      {clue && open?.is === "clue" && (
        <Sheet
          key={clue.id}
          title={clue.kind === "person" ? clue.name : kindNames[clue.kind]}
          onClose={close}
        >
          <ClueMedia
            base={base}
            clue={clue}
            alt={clue.text || "Picture from " + clue.by}
          />
          {open.editing ? (
            <ClueFields
              kind={clue.kind}
              start={clue}
              submit="Save the clue"
              busy={busy}
              onSave={({ name, ...fields }) =>
                saveAndClose(() =>
                  editClue(board.id, clue.id, {
                    ...fields,
                    ...(clue.kind === "person" && { name }),
                  }),
                )
              }
            />
          ) : (
            <>
              {clue.text && <p className="case-words">{clue.text}</p>}
              <p className="case-small">
                {clue.kind !== "person" && sureLabels[clue.sure] + " · "}
                {clue.happened && happenedLabel(clue.happened) + " · "}
                Pinned by {clue.mine ? "you" : clue.by}
              </p>
              <ul className="case-ties">
                {board.strings
                  .filter((s) => s.from === clue.id || s.to === clue.id)
                  .map((s) => {
                    const other = board.clues.find(
                      (c) => c.id !== clue.id && [s.from, s.to].includes(c.id),
                    );
                    return (
                      other && (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() =>
                              setOpen({
                                is: "string",
                                from: s.from,
                                to: s.to,
                              })
                            }
                          >
                            Tied to “{brief(other)}”{s.label && ": " + s.label}
                          </button>
                        </li>
                      )
                    );
                  })}
              </ul>
              <div className="case-tools">
                {board.clues.length > 1 && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      setTying(clue.id);
                      close();
                      if (view === "Chat") setView("Board");
                    }}
                  >
                    Connect the dots
                  </button>
                )}
                {clue.mine && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setOpen({ ...open, editing: true })}
                  >
                    Edit
                  </button>
                )}
              </div>
              {(clue.mine || board.lead) && (
                <details>
                  <summary>Take it down</summary>
                  <p>
                    Its strings go too.
                    {clue.mine &&
                      clue.assetId &&
                      " The file stays in your Receipts."}
                  </p>
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy}
                    onClick={() =>
                      saveAndClose(() => unpinClue(board.id, clue.id))
                    }
                  >
                    Yes, take it down
                  </button>
                </details>
              )}
            </>
          )}
          {problem}
        </Sheet>
      )}
      {open?.is === "string" && pair && pair[0] && pair[1] && (
        <Sheet title="Connect the dots" onClose={close}>
          <p className="case-pair">
            <b>{brief(pair[0])}</b>
            <span>
              <span className="sr-only">and</span>
            </span>
            <b>{brief(pair[1])}</b>
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const label = String(new FormData(e.currentTarget).get("label"));
              void saveAndClose(() =>
                tieString(board.id, { from: open.from, to: open.to, label }),
              );
            }}
          >
            <label>
              What’s the connection? (optional)
              <input
                name="label"
                maxLength={80}
                defaultValue={tied ? tied.label : ""}
                placeholder="Same jacket, same night"
                autoComplete="off"
              />
            </label>
            <button className="button" disabled={busy}>
              {tied ? "Save the string" : "Tie the string"}
            </button>
          </form>
          {tied && (
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() => saveAndClose(() => cutString(board.id, tied.id))}
            >
              Cut the string
            </button>
          )}
          {problem}
        </Sheet>
      )}
      {open?.is === "squad" && (
        <Sheet title="The squad" onClose={close}>
          <Squad board={board} busy={busy} run={run} />
          {problem}
        </Sheet>
      )}
      {open?.is === "share" && (
        <Sheet title="Share the board" onClose={close}>
          <ShareBoard board={board} busy={busy} run={run} />
          {problem}
        </Sheet>
      )}
      {open?.is === "wrap" && (
        <Sheet title="Case closed?" onClose={close}>
          <WrapUp
            board={board}
            look={look}
            busy={busy}
            onMake={(template, clues) =>
              run(async () => {
                const result = await caseToGist(board.id, { template, clues });
                if ("error" in result) return result;
                router.push("/desk/gists/" + result.id + "/spill");
                return {};
              })
            }
          />
          {problem}
        </Sheet>
      )}
    </>
  );
}
