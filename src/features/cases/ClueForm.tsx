"use client";
import { useState } from "react";
import {
  clueKinds,
  sureLabels,
  sureness,
  type Clue,
  type ClueContent,
} from "@allegedly/contracts";
import { PictureUpload } from "@/components/workspace/PictureUpload";
import { ReceiptThumb } from "@/components/workspace/ReceiptThumb";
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
  room,
  busy,
  onPin,
  onPinAll,
}: {
  files: CaseFileItem[];
  /** From a chat message, which is always a note. */
  text?: string;
  /** How many more clues fit on the board. */
  room: number;
  busy: boolean;
  onPin: (clue: ClueContent) => void;
  /** Several pictures at once, without details. */
  onPinAll: (clues: ClueContent[]) => void;
}) {
  const [kind, setKind] = useState<Clue["kind"] | null>(text ? "note" : null);
  const [file, setFile] = useState<{ id: string; label: string } | null>(null);
  const [several, setSeveral] = useState<{ id: string; label: string }[]>([]);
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
  if (several.length)
    return (
      <div className="case-pick">
        <p role="status">{several.length} pictures ready to pin.</p>
        <ul className="case-several">
          {several.map((item) => (
            <li key={item.id}>
              <ReceiptThumb id={item.id} label={item.label} />
            </li>
          ))}
        </ul>
        {message && <p role="alert">{message}</p>}
        <p>
          Names or numbers showing? They’re all in{" "}
          <a href="/desk/receipts">Receipts</a>, so cover them there first, then
          pin them from here. Open a pin later to add what it shows and when.
        </p>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() =>
            onPinAll(
              several.map(({ id }) => ({
                kind: "image",
                assetId: id,
                text: "",
                sure: "seen",
                happened: null,
              })),
            )
          }
        >
          {busy ? "Pinning…" : `Pin all ${several.length}`}
        </button>
        <button
          type="button"
          className="text-link"
          disabled={busy}
          onClick={() => {
            setSeveral([]);
            setMessage("");
          }}
        >
          Don’t pin these
        </button>
      </div>
    );
  if (media && !file) {
    const filed = files.filter((item) => item.kind === kind);
    return (
      <div className="case-pick">
        {kind === "image" ? (
          <PictureUpload
            label="Choose your pictures"
            room={room}
            onBusy={setUploading}
            onFiled={(added, error) => {
              setMessage(error);
              if (added.length === 1) setFile(added[0]);
              else setSeveral(added);
            }}
          />
        ) : (
          <VoiceRecorder onFiled={setFile} />
        )}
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
          {message && <p role="alert">{message}</p>}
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
