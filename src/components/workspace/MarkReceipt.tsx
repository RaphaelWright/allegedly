"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { maxCovers, type Area } from "@allegedly/contracts";
import { editReceipt, viewReceipt } from "@/app/desk/receipt-actions";
import "./mark-receipt.css";

export type Marked = { width: number; height: number; cropped: boolean };
type Point = { x: number; y: number };
type Box = Area & { id: string };
type Drag = {
  id: string;
  from: Point;
  start: Area;
  /** Which edges follow the pointer. Neither means the whole box moves. */
  edge: Point | null;
};
const cropId = "crop";
const whole: Area = { x: 0, y: 0, width: 1, height: 1 };
const corners = [
  { name: "top left", x: 0, y: 0 },
  { name: "top right", x: 1, y: 0 },
  { name: "bottom left", x: 0, y: 1 },
  { name: "bottom right", x: 1, y: 1 },
];
const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value));

/** Move a box, or stretch the corner at `edge`, without leaving the image. */
function drag(start: Area, edge: Point | null, by: Point, least: number): Area {
  if (!edge)
    return {
      ...start,
      x: clamp(start.x + by.x, 0, 1 - start.width),
      y: clamp(start.y + by.y, 0, 1 - start.height),
    };
  const stretch = (at: number, size: number, far: number, move: number) => {
    const end = at + size;
    return far
      ? [at, clamp(size + move, least, 1 - at)]
      : ((next) => [next, end - next])(clamp(at + move, 0, end - least));
  };
  const [x, width] = stretch(start.x, start.width, edge.x, by.x);
  const [y, height] = stretch(start.y, start.height, edge.y, by.y);
  return { x, y, width, height };
}
/** Pull edges that nearly reach the image edge all the way, leaving no strip. */
function reach({ x, y, width, height }: Area): Area {
  const pull = (at: number, size: number) => {
    const from = at < 0.03 ? 0 : at;
    const to = at + size > 0.97 ? 1 : at + size;
    return [from, to - from];
  };
  const [left, wide] = pull(x, width);
  const [top, tall] = pull(y, height);
  return { x: left, y: top, width: wide, height: tall };
}
const place = (a: Area) => ({
  left: a.x * 100 + "%",
  top: a.y * 100 + "%",
  width: a.width * 100 + "%",
  height: a.height * 100 + "%",
});

/** Cover or crop a receipt for good, everywhere it is used. */
export function MarkReceipt({
  id,
  label,
  onClose,
  onDone,
}: {
  id: string;
  label: string;
  onClose: () => void;
  onDone: (result: Marked, message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const held = useRef<Drag | null>(null);
  const made = useRef(0);
  const [image, setImage] = useState<{ url: string; version: string }>();
  const [ratio, setRatio] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState<"cover" | "crop">("cover");
  const [covers, setCovers] = useState<Box[]>([]);
  const [crop, setCrop] = useState<Area>(whole);
  const [selected, setSelected] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => {
    let current = true;
    viewReceipt(id).then(
      (ticket) => current && setImage(ticket),
      () => current && setMessage("Couldn’t open this receipt."),
    );
    return () => {
      current = false;
    };
  }, [id, attempt]);

  const cropped = crop.width < 0.999 || crop.height < 0.999;
  const ready = ratio > 0 && (cropped || covers.length > 0);
  const active = mode === "crop" ? cropId : selected;
  const find = (box: string) =>
    box === cropId ? crop : covers.find((c) => c.id === box);
  const update = (box: string, next: Area) =>
    box === cropId
      ? setCrop(next)
      : setCovers((all) =>
          all.map((c) => (c.id === box ? { ...c, ...next } : c)),
        );
  const remove = (box: string) => {
    setCovers((all) => all.filter((c) => c.id !== box));
    setSelected(null);
  };
  function add(at: Area) {
    const box = "cover-" + ++made.current;
    setCovers((all) => [...all, { ...at, id: box }]);
    setSelected(box);
    return box;
  }
  function point(e: React.PointerEvent): Point {
    const r = board.current!.getBoundingClientRect();
    return {
      x: clamp((e.clientX - r.left) / r.width),
      y: clamp((e.clientY - r.top) / r.height),
    };
  }
  function down(e: React.PointerEvent) {
    if (e.button || held.current || !ratio || busy) return;
    const target = e.target as HTMLElement;
    const from = point(e);
    const corner = target.closest<HTMLElement>("[data-corner]")?.dataset.corner;
    const box = target.closest<HTMLElement>("[data-box]")?.dataset.box;
    const start = box && find(box);
    if (box && start) {
      if (box !== cropId) setSelected(box);
      const edge = corner ? corners[Number(corner)] : null;
      held.current = { id: box, from, start, edge };
    } else {
      if (mode === "crop" || covers.length >= maxCovers) return;
      // Draw a new box from this point.
      const drawn = { ...from, width: 0, height: 0 };
      held.current = {
        id: add(drawn),
        from,
        start: drawn,
        edge: { x: 1, y: 1 },
      };
    }
    board.current!.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const d = held.current;
    if (!d || !board.current!.hasPointerCapture(e.pointerId)) return;
    const now = point(e);
    if (!d.start.width)
      // A new box can grow in any direction.
      return update(
        d.id,
        reach({
          x: Math.min(d.from.x, now.x),
          y: Math.min(d.from.y, now.y),
          width: Math.abs(now.x - d.from.x),
          height: Math.abs(now.y - d.from.y),
        }),
      );
    const by = { x: now.x - d.from.x, y: now.y - d.from.y };
    const next = drag(d.start, d.edge, by, d.id === cropId ? 0.05 : 0.01);
    update(d.id, d.edge && d.id !== cropId ? reach(next) : next);
  }
  function up(e: React.PointerEvent) {
    const d = held.current;
    if (!d || !board.current!.hasPointerCapture(e.pointerId)) return;
    held.current = null;
    if (d.start.width) return;
    // A tap on the image is not a box.
    const drawn = point(e);
    if (
      Math.abs(drawn.x - d.from.x) < 0.01 ||
      Math.abs(drawn.y - d.from.y) < 0.005
    )
      remove(d.id);
  }
  function keys(e: React.KeyboardEvent) {
    const target = e.target as HTMLElement;
    const box = target.closest<HTMLElement>("[data-box]")?.dataset.box;
    const start = box && find(box);
    if (!box || !start) return;
    const step = e.shiftKey ? 0.05 : 0.01;
    const arrows: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const by = arrows[e.key];
    const corner = target.dataset.corner;
    if (by) {
      const edge = corner ? corners[Number(corner)] : null;
      update(box, drag(start, edge, by, box === cropId ? 0.05 : 0.01));
    } else if (
      (e.key === "Delete" || e.key === "Backspace") &&
      box !== cropId
    ) {
      remove(box);
      dialog.current?.focus();
    } else return;
    e.preventDefault();
  }
  async function save() {
    if (!image) return;
    setBusy(true);
    setMessage("Making it permanent…");
    const result = await editReceipt(id, {
      version: image.version,
      covers: covers.map(({ x, y, width, height }) => ({
        x,
        y,
        width,
        height,
      })),
      crop: cropped ? crop : null,
    }).catch(() => ({ error: "failed" as const }));
    setBusy(false);
    setSure(false);
    if ("error" in result) {
      if (result.error === "failed")
        return setMessage(
          "We couldn’t confirm that. Close this and check the image before sharing.",
        );
      if (result.error === "small")
        return setMessage("That crop is too small. Keep a bigger part.");
      // Old marks would land in the wrong place on a different image.
      setCovers([]);
      setCrop(whole);
      setSelected(null);
      setRatio(0);
      setImage(undefined);
      setAttempt((n) => n + 1);
      return setMessage("This receipt changed somewhere else. Mark it again.");
    }
    onDone(
      { width: result.width, height: result.height, cropped },
      result.originalDeleted
        ? "Done. The original is deleted."
        : "Done. Nobody can open the original here, but storage hasn’t deleted the file yet. We’ll keep trying.",
    );
  }
  const boxes: Box[] = mode === "crop" ? [{ ...crop, id: cropId }] : covers;
  // Outside the page, whose panels style their own headers and buttons.
  return createPortal(
    <dialog
      ref={dialog}
      className="marker"
      tabIndex={-1}
      aria-label={"Crop or cover " + label}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2>{mode === "crop" ? "Crop it." : "Cover it."}</h2>
        <button type="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </header>
      <div className="marker-space">
        <div
          ref={board}
          className="marker-board"
          data-mode={mode}
          style={{ "--ratio": ratio || 0.75 } as React.CSSProperties}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={keys}
        >
          {image && (
            <picture>
              <img
                key={image.url}
                src={image.url}
                alt={label}
                draggable={false}
                referrerPolicy="no-referrer"
                onLoad={(e) =>
                  setRatio(
                    e.currentTarget.naturalWidth /
                      e.currentTarget.naturalHeight,
                  )
                }
                onError={() => setMessage("Couldn’t open this receipt.")}
              />
            </picture>
          )}
          {mode === "crop" &&
            covers.map((c) => (
              <i key={c.id} className="marker-cover" style={place(c)} />
            ))}
          {cropped && (
            <i className="marker-shade">
              <i style={place(crop)} />
            </i>
          )}
          {ratio > 0 &&
            boxes.map((box, i) => (
              <div
                key={box.id}
                data-box={box.id}
                className={box.id === cropId ? "marker-crop" : "marker-cover"}
                data-active={box.id === active ? "" : undefined}
                style={place(box)}
              >
                <button
                  type="button"
                  aria-label={
                    box.id === cropId
                      ? "Part to keep. Arrow keys move it"
                      : "Box " + (i + 1) + ". Arrow keys move it"
                  }
                  onFocus={() => box.id !== cropId && setSelected(box.id)}
                />
                {box.id === active &&
                  corners.map((corner, n) => (
                    <button
                      key={corner.name}
                      type="button"
                      data-corner={n}
                      aria-label={"Resize from " + corner.name}
                      style={{
                        left: corner.x * 100 + "%",
                        top: corner.y * 100 + "%",
                      }}
                    />
                  ))}
              </div>
            ))}
        </div>
      </div>
      <footer>
        <p role="status">
          {message ||
            (sure
              ? "One last check."
              : mode === "crop"
                ? "Drag the corners around the part to keep."
                : "Drag across anything private. Check faces, names and numbers.")}
        </p>
        {sure ? (
          <div className="marker-sure">
            <p>
              This changes the image everywhere you’ve used it, including
              stories you’ve already shared. The original is deleted and can’t
              come back.
            </p>
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={save}
            >
              Yes, make it permanent
            </button>
            <button
              type="button"
              disabled={busy}
              autoFocus
              onClick={() => setSure(false)}
            >
              Keep marking
            </button>
          </div>
        ) : (
          <div className="marker-tools">
            <button
              type="button"
              aria-pressed={mode === "cover"}
              onClick={() => setMode("cover")}
            >
              Cover
            </button>
            <button
              type="button"
              aria-pressed={mode === "crop"}
              onClick={() => setMode("crop")}
            >
              Crop
            </button>
            {mode === "crop" ? (
              <button
                type="button"
                disabled={!cropped}
                onClick={() => setCrop(whole)}
              >
                Whole image
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!ratio || covers.length >= maxCovers}
                  onClick={() =>
                    add({ x: 0.3, y: 0.45, width: 0.4, height: 0.1 })
                  }
                >
                  Add a box
                </button>
                <button
                  type="button"
                  disabled={!selected}
                  onClick={() => selected && remove(selected)}
                >
                  Remove box
                </button>
              </>
            )}
            <button
              type="button"
              className="button"
              disabled={!ready}
              onClick={() => {
                setMessage("");
                setSure(true);
              }}
            >
              Save
              <Icon name="out" />
            </button>
          </div>
        )}
      </footer>
    </dialog>,
    document.body,
  );
}
