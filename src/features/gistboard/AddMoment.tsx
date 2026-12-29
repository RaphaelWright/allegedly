"use client";
import { useEffect, useRef, useState } from "react";
import { ReceiptThumb } from "@/components/workspace/ReceiptThumb";
import { uploadReceipt } from "@/components/workspace/upload";
import { VoiceRecorder } from "@/components/workspace/VoiceRecorder";
import { kindOrder, kinds, type BoardFile, type Kind } from "./kinds";

/** The choices behind a dot: what goes here, then the file if it needs one. */
export function AddMoment({
  first,
  files,
  onPick,
  onFile,
  onClose,
}: {
  /** Skips straight to one kind, when a guide was tapped. */
  first: Kind | null;
  files: BoardFile[];
  onPick: (kind: Exclude<Kind, "image" | "voice">) => void;
  onFile: (file: BoardFile, isNew: boolean) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<"image" | "voice" | null>(
    first === "image" || first === "voice" ? first : null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [kind]);

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setMessage("Pinning your picture…");
    const result = await uploadReceipt(file);
    setBusy(false);
    if ("error" in result) return setMessage(result.error ?? "");
    onFile({ ...result, kind: "image" }, true);
  }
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
        <label>
          Choose one picture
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
      )}
      {kind === "voice" && (
        <VoiceRecorder
          onFiled={(note) => onFile({ ...note, kind: "voice" }, true)}
        />
      )}
      <p role="status">{message}</p>
      {kind && filed.length > 0 && (
        <details>
          <summary>Use one I already filed ({filed.length})</summary>
          <div className="board-filed receipt-prints" data-kind={kind}>
            {filed.map((file) => (
              <button
                key={file.id}
                type="button"
                disabled={busy}
                onClick={() => onFile(file, false)}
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
