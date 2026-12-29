"use client";
import { useEffect, useRef, useState } from "react";
import { PictureUpload } from "@/components/workspace/PictureUpload";
import { ReceiptThumb } from "@/components/workspace/ReceiptThumb";
import { VoiceRecorder } from "@/components/workspace/VoiceRecorder";
import { kindOrder, kinds, type BoardFile, type Kind } from "./kinds";

/** The choices behind a dot: what goes here, then the file if it needs one. */
export function AddMoment({
  first,
  files,
  room,
  onPick,
  onFiles,
  onClose,
}: {
  /** Skips straight to one kind, when a guide was tapped. */
  first: Kind | null;
  files: BoardFile[];
  /** How many more moments fit. */
  room: number;
  onPick: (kind: Exclude<Kind, "image" | "voice">) => void;
  /** One moment each, in order. The error is about any that didn’t upload. */
  onFiles: (files: BoardFile[], isNew: boolean, error?: string) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<"image" | "voice" | null>(
    first === "image" || first === "voice" ? first : null,
  );
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [kind]);

  const filed = files.filter((file) => file.kind === kind);
  return (
    <div
      ref={panel}
      className="board-add"
      tabIndex={-1}
      role="group"
      aria-label={kind ? "Add a " + kinds[kind].name : "What goes here?"}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="board-add-head">
        <strong>{kind ? kinds[kind].name : "What goes here?"}</strong>
        <button type="button" className="text-link" onClick={onClose}>
          Cancel
        </button>
      </div>
      {!kind && (
        <div className="board-kinds">
          {kindOrder.map((type) => (
            <button
              key={type}
              type="button"
              data-kind={type}
              onClick={() =>
                type === "image" || type === "voice"
                  ? setKind(type)
                  : onPick(type)
              }
            >
              {kinds[type].add}
            </button>
          ))}
        </div>
      )}
      {kind === "image" && (
        <PictureUpload
          label="Choose your pictures"
          room={room}
          onBusy={setBusy}
          onFiled={(pictures, error) => {
            // Cancelled meanwhile. They stay in Receipts.
            if (!panel.current) return;
            onFiles(
              pictures.map((file) => ({ ...file, kind: "image" })),
              true,
              error,
            );
          }}
        />
      )}
      {kind === "voice" && (
        <VoiceRecorder
          onFiled={(note) => onFiles([{ ...note, kind: "voice" }], true)}
        />
      )}
      {kind && filed.length > 0 && (
        <details>
          <summary>Use one I already filed ({filed.length})</summary>
          <div className="board-filed receipt-prints" data-kind={kind}>
            {filed.map((file) => (
              <button
                key={file.id}
                type="button"
                disabled={busy}
                onClick={() => onFiles([file], false)}
              >
                {file.kind === "image" ? (
                  <ReceiptThumb id={file.id} label={file.label} />
                ) : (
                  file.label
                )}
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
