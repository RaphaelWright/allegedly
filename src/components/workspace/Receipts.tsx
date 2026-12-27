"use client";
import { Icon } from "@/components/Icon";
import { useState } from "react";
import type { z } from "zod";
import type { receipt } from "@allegedly/contracts";
import { removeReceipt, viewReceipt } from "@/app/desk/receipt-actions";
import { MarkReceipt } from "./MarkReceipt";
import { uploadReceipt } from "./upload";
import { VoiceRecorder } from "./VoiceRecorder";

export function Receipts({ items }: { items: z.infer<typeof receipt>[] }) {
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<{ id: string; url: string } | null>(
    null,
  );
  const [marking, setMarking] = useState<string | null>(null);
  async function upload(form: FormData) {
    const file = form.get("file");
    if (!(file instanceof File)) return;
    setBusy(true);
    setMessage("Filing your receipt…");
    const result = await uploadReceipt(file);
    setMessage(result.error ?? "Receipt filed.");
    setBusy(false);
  }
  const visible = items.filter((item) =>
    item.label.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <p>
        {items.length} receipts ·{" "}
        {(items.reduce((s, i) => s + i.bytes, 0) / 1048576).toFixed(1)} MiB
      </p>
      <form action={upload}>
        <label>
          Image or screenshot
          <input
            required
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        <button disabled={busy} className="button">
          File receipt
          <Icon name="out" />
        </button>
      </form>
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
      {visible.map((item) => (
        <details key={item.id}>
          <summary>{item.label}</summary>
          <button
            onClick={async () => {
              try {
                setSelected({ id: item.id, ...(await viewReceipt(item.id)) });
              } catch {
                setMessage("Couldn’t open this receipt.");
              }
            }}
          >
            {item.kind === "voice" ? "Listen" : "View image"}
          </button>{" "}
          {item.kind === "image" && (
            <button onClick={() => setMarking(item.id)}>Crop or cover</button>
          )}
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
          {selected?.id === item.id && item.kind === "voice" && (
            <audio controls src={selected.url} aria-label={item.label} />
          )}
          {selected?.id === item.id && item.kind === "image" && (
            <picture>
              <img
                src={selected.url}
                alt={item.label}
                referrerPolicy="no-referrer"
                style={{ maxWidth: "100%", maxHeight: 400 }}
              />
            </picture>
          )}
          <details>
            <summary>Delete receipt</summary>
            <p>If it’s pinned to a case board, that clue goes too.</p>
            <button
              onClick={async () => {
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
              Confirm deletion
            </button>
          </details>
        </details>
      ))}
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
