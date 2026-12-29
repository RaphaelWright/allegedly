"use client";
import { useState } from "react";
import type { z } from "zod";
import type { receipt } from "@allegedly/contracts";
import { Attachment } from "@/features/gistboard/Attachment";
import { SubmitButton } from "./SubmitButton";
import { removeReceipt } from "@/app/desk/receipt-actions";
import { MarkReceipt } from "./MarkReceipt";
import { PictureUpload } from "./PictureUpload";
import { ReceiptThumb } from "./ReceiptThumb";
import { VoiceRecorder } from "./VoiceRecorder";

export function Receipts({ items }: { items: z.infer<typeof receipt>[] }) {
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [marking, setMarking] = useState<string | null>(null);
  const visible = items.filter((item) =>
    item.label.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <p>
        {items.length} receipts ·{" "}
        {(items.reduce((s, i) => s + i.bytes, 0) / 1048576).toFixed(1)} MiB
      </p>
      <PictureUpload
        label="Images or screenshots"
        onFiled={(files, error) =>
          setMessage(
            error
              ? ""
              : files.length === 1
                ? "Receipt filed."
                : files.length + " receipts filed.",
          )
        }
      />
      <details>
        <summary>Add a voice note</summary>
        <VoiceRecorder onFiled={() => setMessage("Voice note filed.")} />
      </details>
      <p role="status">{message}</p>
      {items.length > 0 && (
        <label>
          Search receipts
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      )}
      <ul className="receipt-wall">
        {visible.map((item) => (
          <li
            key={item.id}
            data-kind={item.kind}
            data-open={selected === item.id || undefined}
          >
            {selected !== item.id ? (
              <button
                type="button"
                className={
                  item.kind === "image" ? "receipt-print" : "receipt-voice"
                }
                aria-expanded={false}
                onClick={() => setSelected(item.id)}
              >
                {item.kind === "image" ? (
                  <ReceiptThumb
                    key={item.bytes}
                    id={item.id}
                    label={item.label}
                    version={item.bytes}
                  />
                ) : (
                  <>Voice note: {item.label}</>
                )}
              </button>
            ) : (
              <div className="receipt-open">
                <Attachment
                  id={item.id}
                  kind={item.kind}
                  label={item.label}
                />
                <div className="receipt-tools">
                  <button
                    type="button"
                    className="text-link"
                    autoFocus
                    aria-expanded
                    onClick={() => setSelected(null)}
                  >
                    Close
                  </button>
                  {item.kind === "image" && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setMarking(item.id)}
                    >
                      Crop or cover
                    </button>
                  )}
                </div>
                {marking === item.id && (
                  <MarkReceipt
                    id={item.id}
                    label={item.label}
                    onClose={() => setMarking(null)}
                    onDone={(_, done) => {
                      setMarking(null);
                      setSelected(null);
                      setMessage(done);
                    }}
                  />
                )}
                <details>
                  <summary>Delete receipt</summary>
                  <p>If it’s pinned to a case board, that clue goes too.</p>
                  <form
                    action={async () => {
                      try {
                        const { inUse } = await removeReceipt(item.id);
                        if (inUse) {
                          setMessage(
                            "This receipt is used in a gist. Take it out, rebuild the slides, then publish again or unpublish.",
                          );
                          return;
                        }
                        setSelected(null);
                        setMessage("Receipt deleted.");
                      } catch {
                        setMessage("Couldn’t delete this receipt. Try again.");
                      }
                    }}
                  >
                    <SubmitButton pendingLabel="Deleting receipt…">Confirm deletion</SubmitButton>
                  </form>
                </details>
              </div>
            )}
          </li>
        ))}
      </ul>
      {!visible.length && (
        <p>
          {search
            ? "No matching receipts."
            : "Your filed screenshots, photos and voice notes will appear here."}
        </p>
      )}
    </>
  );
}
