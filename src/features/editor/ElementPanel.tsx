"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useState } from "react";
import { useStore } from "zustand";
import {
  addElement,
  canvas,
  editElement,
  removeElement,
  shiftLayer,
  storyColor,
  transform,
  type Move,
  type StoryColor,
  type StoryElement,
} from "@allegedly/contracts";
import { MarkReceipt, type Marked } from "@/components/workspace/MarkReceipt";
import type { LoadAsset } from "../story/StoryCanvas";
import { newId, type EditorStore } from "./store";

const fonts = { display: "Loud", hand: "Notes", body: "Plain", mono: "Typed" };
const names = {
  text: "Text",
  image: "Receipt",
  sticker: "Sticker",
  shape: "Paper",
  character: "Person",
  reveal: "Hidden text",
  poll: "Poll",
  audio: "Voice note",
  drawing: "Drawing",
};

export function Swatches({
  label,
  value,
  onPick,
}: {
  label: string;
  value: StoryColor;
  onPick: (color: StoryColor) => void;
}) {
  return (
    <fieldset className="swatches">
      <legend>{label}</legend>
      {storyColor.options.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={color}
          aria-pressed={color === value}
          style={{ background: `var(--color-${color})` }}
          onClick={() => onPick(color)}
        />
      ))}
    </fieldset>
  );
}
function Choices<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="choices">
      <legend>{label}</legend>
      {(Object.keys(options) as T[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onPick(key)}
        >
          {options[key]}
        </button>
      ))}
    </fieldset>
  );
}

/** Match the frame to a cropped image, keeping its centre and white border. */
function reframe<E extends StoryElement>(e: E, { width, height }: Marked): E {
  const border = { x: 52, y: 91 };
  const wide = Math.min(
    e.width - border.x,
    ((canvas.height * 0.8 - border.y) * width) / height,
  );
  const next = {
    width: wide + border.x,
    height: (wide * height) / width + border.y,
  };
  return transform(
    {
      ...e,
      ...next,
      x: e.x + (e.width - next.width) / 2,
      y: e.y + (e.height - next.height) / 2,
    },
    {},
  );
}

/** Slides are inert while editing, so listening happens here. */
function Listen({ id, load }: { id: string; load: LoadAsset }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    load(id).then(
      (ticket) => current && setUrl(ticket.url),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [id, load]);
  if (failed) return <p role="alert">This voice note won’t open.</p>;
  return (
    <audio
      controls
      preload="auto"
      src={url || undefined}
      aria-label="Listen to this voice note"
    />
  );
}

/** Settings for the selected element. */
export function ElementPanel({
  store,
  load,
  onMarked,
  onDraw,
}: {
  store: EditorStore;
  load: LoadAsset;
  /** The image behind a receipt was replaced. */
  onMarked: (message: string) => void;
  onDraw: () => void;
}) {
  const [marking, setMarking] = useState(false);
  const slideId = useStore(store, (s) => s.slideId);
  const element = useStore(store, (s) =>
    s.story.slides
      .find((slide) => slide.id === s.slideId)
      ?.elements.find((e) => e.id === s.selected),
  );
  if (!element) return null;
  const e = element;
  const { change, select } = store.getState();
  /** Typing in one field is one undo step. */
  const set = (part: Partial<StoryElement>, field?: string) =>
    change(
      (story) =>
        editElement(
          story,
          slideId,
          e.id,
          (item) => ({ ...item, ...part }) as StoryElement,
        ),
      { key: field && field + "-" + e.id },
    );
  const adjust = (by: Move) =>
    change(
      (story) =>
        editElement(story, slideId, e.id, (item) => transform(item, by)),
      { key: "adjust-" + e.id },
    );
  const layer = (by: 1 | -1) =>
    change((story) => shiftLayer(story, slideId, e.id, by));
  function copy() {
    const id = newId();
    change(
      (story) =>
        addElement(story, slideId, transform({ ...e, id }, { dx: 50, dy: 50 })),
      { selected: id },
    );
  }
  const size = "size" in e && (
    <label>
      Text size
      <input
        type="range"
        min={28}
        max={300}
        step={4}
        value={e.size}
        onChange={(event) => set({ size: Number(event.target.value) }, "size")}
      />
    </label>
  );
  return (
    <section className="panel" aria-label={names[e.type] + " settings"}>
      <header>
        <h2>{names[e.type]}</h2>
        <button type="button" onClick={() => select(null)}>
          Done
        </button>
      </header>
      {e.type === "text" && (
        <>
          <label>
            What it says
            <textarea
              rows={3}
              maxLength={1500}
              value={e.text}
              onChange={(event) => set({ text: event.target.value }, "text")}
            />
          </label>
          <Choices
            label="Lettering"
            options={fonts}
            value={e.font}
            onPick={(font) => set({ font })}
          />
          <Choices
            label="Line up"
            options={{ left: "Left", center: "Middle", right: "Right" }}
            value={e.align}
            onPick={(align) => set({ align })}
          />
          {size}
          <Swatches
            label="Colour"
            value={e.color}
            onPick={(color) => set({ color })}
          />
        </>
      )}
      {e.type === "image" && (
        <>
          <button type="button" onClick={() => setMarking(true)}>
            Crop or cover
            <Icon name="out" />
          </button>
          <small>
            Stickers and drawings only sit on top. This deletes what’s
            underneath.
          </small>
          <button type="button" onClick={onDraw}>
            Draw on it
          </button>
          {marking && (
            <MarkReceipt
              id={e.assetId}
              label={e.alt}
              onClose={() => setMarking(false)}
              onDone={(result, message) => {
                setMarking(false);
                if (result.cropped)
                  change((story) =>
                    editElement(story, slideId, e.id, (item) =>
                      reframe(item, result),
                    ),
                  );
                onMarked(message);
              }}
            />
          )}
          <label>
            Describe it, for friends who can’t see it
            <input
              maxLength={200}
              value={e.alt}
              onChange={(event) => set({ alt: event.target.value }, "alt")}
            />
          </label>
        </>
      )}
      {e.type === "audio" && (
        <>
          <Listen id={e.assetId} load={load} />
          <label>
            Title
            <input
              maxLength={60}
              value={e.title}
              onChange={(event) => set({ title: event.target.value }, "title")}
            />
          </label>
          <label>
            Write it out, for friends who can’t listen
            <textarea
              rows={4}
              maxLength={1500}
              value={e.transcript}
              onChange={(event) =>
                set({ transcript: event.target.value }, "transcript")
              }
            />
          </label>
        </>
      )}
      {e.type === "sticker" && (e.name === "stamp" || e.name === "burst") && (
        <label>
          What it says
          <input
            maxLength={40}
            value={e.text ?? ""}
            onChange={(event) => set({ text: event.target.value }, "text")}
          />
        </label>
      )}
      {e.type === "shape" && (
        <Choices
          label="Paper"
          options={{ plain: "Plain", lined: "Lined" }}
          value={e.lined ? "lined" : "plain"}
          onPick={(paper) => set({ lined: paper === "lined" })}
        />
      )}
      {e.type === "character" && (
        <>
          <label>
            Name
            <input
              maxLength={60}
              value={e.name}
              onChange={(event) => set({ name: event.target.value }, "name")}
            />
          </label>
          <label>
            Role in the drama
            <input
              maxLength={80}
              value={e.role}
              onChange={(event) => set({ role: event.target.value }, "role")}
            />
          </label>
        </>
      )}
      {"fill" in e && (
        <Swatches
          label="Colour"
          value={e.fill}
          onPick={(fill) => set({ fill })}
        />
      )}
      {e.type === "reveal" && (
        <>
          <label>
            The secret
            <textarea
              rows={3}
              maxLength={600}
              value={e.text}
              onChange={(event) => set({ text: event.target.value }, "text")}
            />
          </label>
          <Choices
            label="How they find out"
            options={{ scratch: "Scratch it", envelope: "Open it" }}
            value={e.effect}
            onPick={(effect) => set({ effect })}
          />
          {size}
          <small>For drama, not secrecy. It’s sent with the story.</small>
        </>
      )}
      {e.type === "drawing" && (
        <>
          <Swatches
            label="Colour"
            value={e.strokes[0].color}
            onPick={(color) =>
              set({ strokes: e.strokes.map((s) => ({ ...s, color })) })
            }
          />
          <label>
            Describe it, for friends who can’t see it
            <input
              maxLength={200}
              value={e.label}
              onChange={(event) => set({ label: event.target.value }, "label")}
            />
          </label>
        </>
      )}
      {e.type === "poll" && (
        <>
          {e.options.map((option, i) => (
            <div className="panel-option" key={option.id}>
              <label>
                Option {i + 1}
                <input
                  maxLength={60}
                  value={option.label}
                  onChange={(event) =>
                    set(
                      {
                        options: e.options.map((o) =>
                          o === option
                            ? { ...o, label: event.target.value }
                            : o,
                        ),
                      },
                      option.id,
                    )
                  }
                />
              </label>
              {e.options.length > 2 && (
                <button
                  type="button"
                  aria-label={"Remove option " + (i + 1)}
                  onClick={() =>
                    set({ options: e.options.filter((o) => o !== option) })
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {e.options.length < 4 && (
            <button
              type="button"
              onClick={() =>
                set({
                  options: [
                    ...e.options,
                    { id: newId(), label: "Something else." },
                  ],
                })
              }
            >
              + Option
            </button>
          )}
        </>
      )}
      <fieldset className="choices">
        <legend>Arrange</legend>
        <button type="button" onClick={() => adjust({ scale: 1.1 })}>
          Bigger
        </button>
        <button type="button" onClick={() => adjust({ scale: 1 / 1.1 })}>
          Smaller
        </button>
        <button
          type="button"
          aria-label="Tilt left"
          onClick={() => adjust({ turn: -5 })}
        >
          <Icon name="restart" alone />
        </button>
        <button
          type="button"
          aria-label="Tilt right"
          onClick={() => adjust({ turn: 5 })}
        >
          <Icon name="turn" alone />
        </button>
        {(
          [
            ["Left", "left", { dx: -10 }],
            ["Up", "up", { dy: -10 }],
            ["Down", "down", { dy: 10 }],
            ["Right", "right", { dx: 10 }],
          ] as const
        ).map(([name, icon, by]) => (
          <button
            key={name}
            type="button"
            aria-label={"Move " + name.toLowerCase()}
            onClick={() => adjust(by)}
          >
            <Icon name={icon} alone />
          </button>
        ))}
        <button type="button" onClick={() => layer(1)}>
          Forward
        </button>
        <button type="button" onClick={() => layer(-1)}>
          Back
        </button>
        <button type="button" onClick={copy}>
          Copy
        </button>
        <button
          type="button"
          className="danger"
          onClick={() =>
            change((story) => removeElement(story, slideId, e.id), {
              selected: null,
            })
          }
        >
          Delete
        </button>
      </fieldset>
    </section>
  );
}
