"use client";
import { useState } from "react";
import {
  clueKinds,
  sureLabels,
  sureness,
  type Clue,
  type ClueContent,
} from "@allegedly/contracts";
import { ReceiptThumb } from "@/components/workspace/ReceiptThumb";
import { uploadReceipt } from "@/components/workspace/upload";
import { VoiceRecorder } from "@/components/workspace/VoiceRecorder";
import { Attachment } from "../gistboard/Attachment";
import { kindNames } from "./clues";

export type CaseFileItem = {
  id: string;
  label: string;
  kind: "image" | "voice";
};
type Fields = Pick<Clue, "name" | "text" | "sure" | "happened">;
const limits = { note: 500, image: 120, voice: 60, person: 60 };
const asks = {
  note: "What do you know?",
  image: "What are we looking at?",
  voice: "What is it about?",
  person: "Who are they in this?",
};

/** What a clue says, when it happened and how sure they are. */
export function ClueFields({
  kind,
  start,
  submit,
  busy,
  onSave,
}: {
  kind: Clue["kind"];
  start: Partial<Fields>;
  submit: string;
  busy: boolean;
  onSave: (fields: Fields) => void;
}) {
  const [day, time] = (start.happened ?? "").split("T");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const get = (key: string) => String(form.get(key) ?? "").trim();
        onSave({
          name: get("name"),
          text: get("text"),
          sure: sureness.find((s) => s === get("sure")) ?? "seen",
          happened: get("day")
            ? get("day") + (get("time") ? "T" + get("time") : "")
            : null,
        });
      }}
    >
      {kind === "person" && (
        <label>
          Nickname
          <input
            name="name"
            defaultValue={start.name}
            maxLength={40}
            placeholder="The cousin"
            autoComplete="off"
            required
          />
        </label>
      )}
      <label>
        {asks[kind]}
        {kind !== "note" && " (optional)"}
        <textarea
          name="text"
          defaultValue={start.text}
          maxLength={limits[kind]}
          rows={kind === "note" ? 4 : 2}
          required={kind === "note"}
        />
      </label>
      {kind !== "person" && (
        <>
          <div className="case-when">
            <label>
              Day (optional)
              <input
                type="date"
                name="day"
                defaultValue={day}
                min="1950-01-01"
                max="2099-12-31"
              />
            </label>
            <label>
              Time (optional)
              <input type="time" name="time" defaultValue={time} />
            </label>
          </div>
          <fieldset className="case-sure">
            <legend>How sure are we?</legend>
            {sureness.map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="sure"
                  value={value}
                  defaultChecked={value === (start.sure ?? "seen")}
                />
                <span>{sureLabels[value]}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      <button className="button" disabled={busy}>
        {busy ? "Pinning…" : submit}
      </button>
    </form>
  );
}

/** Pick a kind, then a file if it needs one, then the details. */
export function NewClue({
  files,
  text,
  busy,
  onPin,
}: {
  files: CaseFileItem[];
  /** From a chat message, which is always a note. */
  text?: string;
  busy: boolean;
  onPin: (clue: ClueContent) => void;
}) {
  const [kind, setKind] = useState<Clue["kind"] | null>(text ? "note" : null);
  const [file, setFile] = useState<{ id: string; label: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  if (!kind)
    return (
      <div className="case-kinds">
        {clueKinds.map((type) => (
          <button
            key={type}
            type="button"
            data-kind={type}
            onClick={() => setKind(type)}
          >
            {kindNames[type]}
          </button>
        ))}
      </div>
    );
  const media = kind === "image" || kind === "voice";
  async function upload(chosen?: File) {
    if (!chosen) return;
    setUploading(true);
    setMessage("Filing your picture…");
    const result = await uploadReceipt(chosen);
    setUploading(false);
    setMessage(result.error ?? "");
    if (!("error" in result)) setFile(result);
  }
  if (media && !file) {
    const filed = files.filter((item) => item.kind === kind);
    return (
      <div className="case-pick">
        {kind === "image" ? (
          <label>
            Choose one picture
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        ) : (
          <VoiceRecorder onFiled={setFile} />
        )}
        <p role="status">{message}</p>
        {filed.length > 0 && (
          <details>
            <summary>Use one from my Receipts ({filed.length})</summary>
            <div className="case-filed receipt-prints" data-kind={kind}>
              {filed.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={uploading}
                  onClick={() => setFile(item)}
                >
                  {item.kind === "image" ? (
                    <ReceiptThumb id={item.id} label={item.label} />
                  ) : (
                    item.label
                  )}
                </button>
              ))}
            </div>
          </details>
        )}
        <button
          type="button"
          className="text-link"
          onClick={() => setKind(null)}
        >
          Pin something else
        </button>
      </div>
    );
  }
  return (
    <>
      {file && media && (
        <div className="case-media">
          <Attachment id={file.id} kind={kind} label={file.label} />
          {kind === "image" && (
            <p>
              Names or numbers showing? Cover them in{" "}
              <a href="/desk/receipts">Receipts</a> first.
            </p>
          )}
        </div>
      )}
      <ClueFields
        kind={kind}
        start={{ text }}
        submit="Pin it"
        busy={busy}
        onSave={({ name, text, sure, happened }) => {
          const about = { text, sure, happened };
          if (kind === "note") onPin({ kind, ...about });
          else if (kind === "person") onPin({ kind, name, ...about });
          else if (file) onPin({ kind, assetId: file.id, ...about });
        }}
      />
    </>
  );
}
