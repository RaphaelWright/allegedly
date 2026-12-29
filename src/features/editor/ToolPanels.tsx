"use client";
import { useState } from "react";
import { useStore } from "zustand";
import {
  duplicateSlide,
  editSlide,
  maxSlides,
  moveSlide,
  removeSlide,
} from "@allegedly/contracts";
import { ReceiptThumb } from "@/components/workspace/ReceiptThumb";
import { uploadReceipt } from "@/components/workspace/upload";
import { VoiceRecorder } from "@/components/workspace/VoiceRecorder";
import { Swatches } from "./ElementPanel";
import { SlideMotion } from "./Motion";
import { newId, place, type EditorStore } from "./store";

export type Receipt = { id: string; label: string; kind: "image" | "voice" };

export function VoicePanel({
  store,
  files,
  onFiles,
  done,
}: {
  store: EditorStore;
  files: Receipt[];
  onFiles: (files: Receipt[]) => void;
  done: () => void;
}) {
  const notes = files.filter((file) => file.kind === "voice");
  function add(file: { id: string }) {
    place(store, {
      type: "audio",
      assetId: file.id,
      title: "Listen to this",
      transcript: "",
      fill: "lilac",
      x: 90,
      y: 820,
      width: 900,
      height: 280,
    });
    done();
  }
  return (
    <>
      <VoiceRecorder
        onFiled={(note) => {
          onFiles([{ ...note, kind: "voice" }, ...files]);
          add(note);
        }}
      />
      {notes.length > 0 && (
        <fieldset className="choices panel-files">
          <legend>From your receipts</legend>
          {notes.map((file) => (
            <button key={file.id} type="button" onClick={() => add(file)}>
              {file.label}
            </button>
          ))}
        </fieldset>
      )}
    </>
  );
}

export function ReceiptPanel({
  store,
  files,
  onFiles,
  done,
}: {
  store: EditorStore;
  files: Receipt[];
  onFiles: (files: Receipt[]) => void;
  done: () => void;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const images = files.filter((file) => file.kind === "image");
  function add(file: { id: string }) {
    place(store, {
      type: "image",
      assetId: file.id,
      // Friends can read this, so never the file’s name.
      alt: "Picture",
      x: 160,
      y: 460,
      width: 760,
      height: 1000,
    });
    done();
  }
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setMessage("Filing your receipt…");
    const result = await uploadReceipt(file);
    setBusy(false);
    if ("error" in result) return setMessage(result.error ?? "");
    setMessage("");
    onFiles([{ ...result, kind: "image" }, ...files]);
    add(result);
  }
  return (
    <>
      <p>Cover names and numbers once it’s added.</p>
      <label>
        Add a new image
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <p role="status">{message}</p>
      {images.length > 0 && (
        <fieldset className="choices panel-files">
          <legend>From your receipts</legend>
          <div className="receipt-prints" data-kind="image">
            {images.map((file) => (
              <button key={file.id} type="button" onClick={() => add(file)}>
                <ReceiptThumb id={file.id} label={file.label} />
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

export function StickerPanel({
  store,
  done,
}: {
  store: EditorStore;
  done: () => void;
}) {
  const options = {
    Kiss: { type: "sticker", name: "kiss", width: 360, height: 230 },
    Star: { type: "sticker", name: "star", width: 280, height: 280 },
    Heart: { type: "sticker", name: "heart", width: 280, height: 280 },
    Tape: { type: "sticker", name: "tape", width: 280, height: 90 },
    Stamp: {
      type: "sticker",
      name: "stamp",
      text: "Allegedly",
      width: 560,
      height: 170,
    },
    Burst: {
      type: "sticker",
      name: "burst",
      text: "She has receipts!",
      width: 460,
      height: 460,
    },
    Paper: {
      type: "shape",
      fill: "white",
      lined: false,
      width: 800,
      height: 700,
    },
    Person: {
      type: "character",
      name: "Someone",
      role: "The alleged cousin",
      fill: "butter",
      width: 700,
      height: 320,
    },
  } as const;
  return (
    <fieldset className="choices">
      <legend>Pick one</legend>
      {Object.entries(options).map(([label, item]) => (
        <button
          key={label}
          type="button"
          onClick={() => {
            place(store, {
              ...item,
              x: (1080 - item.width) / 2,
              y: (1920 - item.height) / 2,
            });
            done();
          }}
        >
          {label}
        </button>
      ))}
    </fieldset>
  );
}

export function SlidePanel({ store }: { store: EditorStore }) {
  const slides = useStore(store, (s) => s.story.slides);
  const slideId = useStore(store, (s) => s.slideId);
  const at = slides.findIndex((s) => s.id === slideId);
  const { change } = store.getState();
  function remove() {
    const next = slides[at + 1] ?? slides[at - 1];
    change((s) => removeSlide(s, slideId), {
      slideId: next.id,
      selected: null,
    });
  }
  function copy() {
    const ids: string[] = [];
    const make = () => {
      ids.push(newId());
      return ids[ids.length - 1];
    };
    change((s) => duplicateSlide(s, slideId, make), { selected: null });
    // The first ID made is the new slide's.
    if (ids[0]) store.getState().open(ids[0]);
  }
  return (
    <>
      <Swatches
        label="Background"
        value={slides[at].background}
        onPick={(background) =>
          change((s) => editSlide(s, slideId, (x) => ({ ...x, background })))
        }
      />
      <SlideMotion store={store} slide={slides[at]} />
      <fieldset className="choices">
        <legend>
          Slide {at + 1} of {slides.length}
        </legend>
        <button
          type="button"
          disabled={!at}
          onClick={() => change((s) => moveSlide(s, slideId, -1))}
        >
          Move earlier
        </button>
        <button
          type="button"
          disabled={at === slides.length - 1}
          onClick={() => change((s) => moveSlide(s, slideId, 1))}
        >
          Move later
        </button>
        <button
          type="button"
          disabled={slides.length >= maxSlides}
          onClick={copy}
        >
          Copy slide
        </button>
        <button
          type="button"
          className="danger"
          disabled={slides.length < 2}
          onClick={remove}
        >
          Delete slide
        </button>
      </fieldset>
    </>
  );
}
