"use client";
import { useEffect, useState } from "react";
import { useStore } from "zustand";
import { maxElements, type StoryDocument } from "@allegedly/contracts";
import { viewReceipt } from "@/app/desk/receipt-actions";
import { DrawPanel, firstPen } from "./Draw";
import { ElementPanel } from "./ElementPanel";
import { Filmstrip } from "./Filmstrip";
import { createSaver } from "./saver";
import { Stage } from "./Stage";
import { createEditor, newId, place, type SaveStatus } from "./store";
import {
  ReceiptPanel,
  SlidePanel,
  StickerPanel,
  VoicePanel,
  type Receipt,
} from "./ToolPanels";
import "./editor.css";

const statuses: Record<SaveStatus, string> = {
  saved: "Saved",
  saving: "Saving…",
  waiting: "Saving soon…",
  offline: "Offline. Kept on this device",
  invalid: "Not saved. Fill in or delete the empty box",
  conflict: "Not saved. Two versions",
};
const panels = {
  receipts: "Receipts",
  stickers: "Stickers",
  voice: "Voice",
  draw: "Draw",
  slide: "Slide",
} as const;
type Panel = keyof typeof panels;

function Arrow({ flip }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      transform={flip ? "scale(-1 1)" : undefined}
    >
      <path d="M9 4 4 9l5 5M4 9h10a5.5 5.5 0 0 1 0 11H8" />
    </svg>
  );
}

/** Signed links last a minute, so share one between the slide and its thumbnail. */
function receiptLoader() {
  const recent = new Map<
    string,
    { at: number; ticket: ReturnType<typeof viewReceipt> }
  >();
  return (id: string) => {
    const known = recent.get(id);
    if (known && Date.now() - known.at < 40000) return known.ticket;
    const ticket = viewReceipt(id);
    recent.set(id, { at: Date.now(), ticket });
    ticket.catch(() => recent.delete(id));
    return ticket;
  };
}

export function Editor({
  id,
  title,
  story,
  revision,
  receipts,
}: {
  id: string;
  title: string;
  story: StoryDocument;
  revision: number;
  receipts: Receipt[];
}) {
  const [store] = useState(() => createEditor(story));
  const [saver] = useState(() => createSaver(id, revision, store));
  const [load, setLoad] = useState(receiptLoader);
  const [files, setFiles] = useState(receipts);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [pen, setPen] = useState(firstPen);
  const [notice, setNotice] = useState("");
  const [leaving, setLeaving] = useState(false);
  const status = useStore(store, (s) => s.status);
  const selected = useStore(store, (s) => (s.pressing ? null : s.selected));
  const canUndo = useStore(store, (s) => s.past.length > 0);
  const canRedo = useStore(store, (s) => s.future.length > 0);
  const full = useStore(
    store,
    (s) =>
      (s.story.slides.find((slide) => slide.id === s.slideId)?.elements
        .length ?? 0) >= maxElements,
  );

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void saver.recover().then((result) => {
      if (gone) return;
      if (result === "restored")
        setNotice("We brought back edits that hadn’t been saved.");
      stop = saver.start();
    });
    const warn = (e: BeforeUnloadEvent) => {
      if (saver.dirty()) e.preventDefault();
    };
    const keys = (e: KeyboardEvent) => {
      // The crop and cover screen has nothing to undo.
      if (document.querySelector("dialog[open]")) return;
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      store.getState()[e.shiftKey ? "redo" : "undo"]();
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("keydown", keys);
    return () => {
      gone = true;
      stop?.();
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("keydown", keys);
    };
  }, [saver, store]);

  /** Save first, so the next page never shows an older version. */
  const leave = (path: string) => async (e: React.MouseEvent) => {
    if (!saver.dirty()) return;
    e.preventDefault();
    setLeaving(true);
    if (await saver.flush()) window.location.href = path;
    else setNotice("Your latest edit isn’t saved yet, so we stayed here.");
    setLeaving(false);
  };
  const toggle = (name: Panel) => {
    store.getState().select(null);
    setPanel((now) => (now === name ? null : name));
  };
  const add = (element: Parameters<typeof place>[1]) => {
    setPanel(null);
    place(store, element);
  };
  const noRoom = () =>
    setNotice("There’s no room for more drawing here. Try another slide.");
  const preview = "/desk/gists/" + id;
  const publish = preview + "/share";
  return (
    <main className="editor" data-panel={selected ? "" : (panel ?? undefined)}>
      <h1 className="sr-only">Edit {title}</h1>
      <header className="editor-top">
        <a href="/desk" aria-label="Close the editor" onClick={leave("/desk")}>
          ×
        </a>
        <button
          disabled={!canUndo}
          aria-label="Undo"
          onClick={() => store.getState().undo()}
        >
          <Arrow />
        </button>
        <button
          disabled={!canRedo}
          aria-label="Redo"
          onClick={() => store.getState().redo()}
        >
          <Arrow flip />
        </button>
        <span role="status" data-status={status}>
          {leaving ? "Saving…" : statuses[status]}
        </span>
        <a href={preview} onClick={leave(preview)}>
          Preview
        </a>
        <a className="editor-publish" href={publish} onClick={leave(publish)}>
          Publish
        </a>
      </header>
      {status === "conflict" ? (
        <div className="editor-notice" role="alert">
          <p>
            This gist changed in another tab or device. Which version do you
            want? The other one can’t be brought back.
          </p>
          <button
            onClick={async () =>
              setNotice(
                (await saver.keepMine())
                  ? ""
                  : "We couldn’t save that yet. Your edits are still here.",
              )
            }
          >
            Keep this one
          </button>
          <button onClick={() => void saver.useTheirs()}>
            Use the other one
          </button>
        </div>
      ) : (
        notice && (
          <div className="editor-notice" role="alert">
            <p>{notice}</p>
            <button onClick={() => setNotice("")}>Okay</button>
          </div>
        )
      )}
      <Stage
        store={store}
        load={load}
        pen={panel === "draw" && !selected ? pen : null}
        onFull={noRoom}
      />
      <Filmstrip store={store} load={load} />
      {selected ? (
        <ElementPanel
          key={selected}
          store={store}
          load={load}
          onMarked={(message) => {
            // Forget links to the deleted file, so every slide loads the new one.
            setLoad(receiptLoader);
            setNotice(message);
          }}
          onDraw={() => {
            store.getState().select(null);
            setPanel("draw");
          }}
        />
      ) : (
        panel && (
          <section className="panel" aria-label={panels[panel]}>
            <header>
              <h2>{panels[panel]}</h2>
              <button type="button" onClick={() => setPanel(null)}>
                Done
              </button>
            </header>
            {full && panel !== "slide" && panel !== "draw" ? (
              <p>This slide is full. Delete something or add a slide.</p>
            ) : panel === "receipts" ? (
              <ReceiptPanel
                store={store}
                files={files}
                onFiles={setFiles}
                done={() => setPanel(null)}
              />
            ) : panel === "voice" ? (
              <VoicePanel
                store={store}
                files={files}
                onFiles={setFiles}
                done={() => setPanel(null)}
              />
            ) : panel === "draw" ? (
              <DrawPanel
                store={store}
                pen={pen}
                onPen={setPen}
                onFull={noRoom}
                done={() => setPanel(null)}
              />
            ) : panel === "stickers" ? (
              <StickerPanel store={store} done={() => setPanel(null)} />
            ) : (
              <SlidePanel store={store} />
            )}
          </section>
        )
      )}
      <nav className="editor-tools" aria-label="Add to the slide">
        <button
          disabled={full}
          onClick={() =>
            add({
              type: "text",
              text: "Say something",
              font: "display",
              size: 130,
              color: "ink",
              align: "left",
              x: 90,
              y: 760,
              width: 900,
              height: 320,
            })
          }
        >
          Text
        </button>
        <button
          aria-pressed={panel === "receipts" && !selected}
          onClick={() => toggle("receipts")}
        >
          Receipts
        </button>
        <button
          aria-pressed={panel === "stickers" && !selected}
          onClick={() => toggle("stickers")}
        >
          Stickers
        </button>
        <button
          aria-pressed={panel === "voice" && !selected}
          onClick={() => toggle("voice")}
        >
          Voice
        </button>
        <button
          aria-pressed={panel === "draw" && !selected}
          onClick={() => toggle("draw")}
        >
          Draw
        </button>
        <button
          disabled={full}
          onClick={() =>
            add({
              type: "reveal",
              effect: "scratch",
              text: "The thing they didn’t see coming.",
              size: 72,
              x: 90,
              y: 700,
              width: 900,
              height: 600,
            })
          }
        >
          Reveal
        </button>
        <button
          disabled={full}
          onClick={() =>
            add({
              type: "poll",
              options: [
                { id: newId(), label: "Block him." },
                { id: newId(), label: "Emergency meeting." },
              ],
              x: 90,
              y: 830,
              width: 900,
              height: 500,
            })
          }
        >
          Poll
        </button>
        <button
          aria-pressed={panel === "slide" && !selected}
          onClick={() => toggle("slide")}
        >
          Slide
        </button>
      </nav>
    </main>
  );
}
