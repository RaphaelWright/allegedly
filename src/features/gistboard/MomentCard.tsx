"use client";
import { Icon } from "@/components/Icon";
import { useState } from "react";
import { momentReady, type Moment } from "@allegedly/contracts";
import { MarkReceipt } from "@/components/workspace/MarkReceipt";
import { Attachment } from "./Attachment";
import { kinds } from "./kinds";

const unfinished: Record<Moment["type"], string> = {
  text: "Empty for now, so it won’t get a slide.",
  twist: "Empty for now, so it won’t get a slide.",
  cast: "Name someone to give this a slide.",
  poll: "Add two options to give this a slide.",
  image: "",
  voice: "",
};

export function MomentCard({
  moment: m,
  example,
  at,
  count,
  onChange,
  onMove,
  onRemove,
  onNote,
}: {
  moment: Moment;
  example?: string;
  at: number;
  count: number;
  onChange: (next: Moment) => void;
  onMove: (by: 1 | -1) => void;
  onRemove: () => void;
  onNote: (message: string) => void;
}) {
  const [marking, setMarking] = useState(false);
  // Raised after a crop or cover, so the new picture replaces the old one.
  const [version, setVersion] = useState(0);
  const { name } = kinds[m.type];
  const spot = name + ", moment " + (at + 1);
  return (
    <div className="board-card" data-kind={m.type} data-moment={m.id}>
      <div className="board-card-head">
        <strong>{name}</strong>
        <button
          type="button"
          data-move="-1"
          aria-label={"Move earlier: " + spot}
          disabled={!at}
          onClick={() => onMove(-1)}
        >
          <Icon name="up" alone />
        </button>
        <button
          type="button"
          data-move="1"
          aria-label={"Move later: " + spot}
          disabled={at === count - 1}
          onClick={() => onMove(1)}
        >
          <Icon name="down" alone />
        </button>
        <button
          type="button"
          className="text-link"
          aria-label={"Remove: " + spot}
          onClick={onRemove}
        >
          Remove
        </button>
      </div>
      <input
        className="board-when"
        aria-label={"Time or section heading for " + spot}
        maxLength={40}
        placeholder="Time or section heading"
        value={m.when}
        onChange={(e) => onChange({ ...m, when: e.target.value })}
      />
      {(m.type === "text" || m.type === "twist") && (
        <label>
          {m.type === "text" ? "What happened?" : "Hidden until they reveal it"}
          <textarea
            data-first
            rows={m.type === "text" ? 4 : 3}
            maxLength={m.type === "text" ? 1500 : 400}
            placeholder={example}
            value={m.text}
            onChange={(e) => onChange({ ...m, text: e.target.value })}
          />
        </label>
      )}
      {m.type === "image" && (
        <>
          <Attachment
            key={version}
            id={m.assetId}
            kind="image"
            label={m.caption || "Your picture"}
          />
          <label>
            Caption
            <input
              data-first
              maxLength={120}
              placeholder="Optional"
              value={m.caption}
              onChange={(e) => onChange({ ...m, caption: e.target.value })}
            />
          </label>
          <button
            type="button"
            className="text-link"
            onClick={() => setMarking(true)}
          >
            Crop or cover names
          </button>
          {marking && (
            <MarkReceipt
              id={m.assetId}
              label={m.caption || "your picture"}
              onClose={() => setMarking(false)}
              onDone={(_, done) => {
                setMarking(false);
                setVersion((n) => n + 1);
                onNote(done);
              }}
            />
          )}
        </>
      )}
      {m.type === "voice" && (
        <>
          <Attachment
            id={m.assetId}
            kind="voice"
            label={m.title || "Voice note"}
          />
          <label>
            Title
            <input
              data-first
              maxLength={60}
              placeholder="Voice note"
              value={m.title}
              onChange={(e) => onChange({ ...m, title: e.target.value })}
            />
          </label>
          <details>
            <summary>
              {m.transcript ? "Written version" : "Add a written version"}
            </summary>
            <label>
              For friends who can’t listen right now
              <textarea
                rows={4}
                maxLength={1500}
                value={m.transcript}
                onChange={(e) => onChange({ ...m, transcript: e.target.value })}
              />
            </label>
          </details>
        </>
      )}
      {m.type === "cast" && (
        <>
          {m.people.map((person, i) => {
            const edit = (part: Partial<typeof person>) =>
              onChange({
                ...m,
                people: m.people.map((p, n) =>
                  n === i ? { ...p, ...part } : p,
                ),
              });
            return (
              <fieldset key={i} className="board-person">
                <legend>Person {i + 1}</legend>
                <label>
                  Name
                  <input
                    data-first={i ? undefined : true}
                    maxLength={40}
                    placeholder="A nickname works best"
                    value={person.name}
                    onChange={(e) => edit({ name: e.target.value })}
                  />
                </label>
                <label>
                  Role in the drama
                  <input
                    maxLength={60}
                    placeholder="The alleged cousin"
                    value={person.role}
                    onChange={(e) => edit({ role: e.target.value })}
                  />
                </label>
                {m.people.length > 1 && (
                  <button
                    type="button"
                    className="text-link"
                    aria-label={"Remove person " + (i + 1)}
                    onClick={() =>
                      onChange({
                        ...m,
                        people: m.people.filter((_, n) => n !== i),
                      })
                    }
                  >
                    Take them out
                  </button>
                )}
              </fieldset>
            );
          })}
          {m.people.length < 6 && (
            <button
              type="button"
              className="text-link"
              onClick={() =>
                onChange({
                  ...m,
                  people: [...m.people, { name: "", role: "" }],
                })
              }
            >
              + Add someone
            </button>
          )}
        </>
      )}
      {m.type === "poll" && (
        <>
          <label>
            Your question
            <input
              data-first
              maxLength={120}
              placeholder="What are we doing?"
              value={m.question}
              onChange={(e) => onChange({ ...m, question: e.target.value })}
            />
          </label>
          {Array.from({ length: Math.max(2, m.options.length) }, (_, i) => (
            <label key={i}>
              Option {i + 1}
              <input
                maxLength={60}
                value={m.options[i] ?? ""}
                onChange={(e) =>
                  onChange({
                    ...m,
                    options: Array.from(
                      { length: Math.max(2, m.options.length) },
                      (_, n) =>
                        n === i ? e.target.value : (m.options[n] ?? ""),
                    ),
                  })
                }
              />
            </label>
          ))}
          {m.options.length < 4 && (
            <button
              type="button"
              className="text-link"
              onClick={() =>
                onChange({
                  ...m,
                  options: [...m.options, "", ""].slice(
                    0,
                    Math.max(3, m.options.length + 1),
                  ),
                })
              }
            >
              + Add an option
            </button>
          )}
        </>
      )}
      {!momentReady(m) && <small>{unfinished[m.type]}</small>}
    </div>
  );
}
