"use client";
import { useRef, useState } from "react";
import { removeAvatar, saveAvatar } from "@/app/desk/avatar-actions";

const side = 480;
const unreadable = "Couldn’t read that picture. Try a JPEG, PNG or WebP.";

/** Crop to a square on the device, so a big photo is a small upload. */
async function square(file: File) {
  const photo = await createImageBitmap(file);
  try {
    const edge = Math.min(photo.width, photo.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const draw = canvas.getContext("2d");
    if (!draw || !edge) throw new Error("No picture");
    // JPEG has no transparency, so it would otherwise turn black.
    draw.fillStyle = "white";
    draw.fillRect(0, 0, side, side);
    draw.drawImage(
      photo,
      (photo.width - edge) / 2,
      (photo.height - edge) / 2,
      edge,
      edge,
      0,
      0,
      side,
      side,
    );
    return canvas.toDataURL("image/jpeg", 0.88).split(",")[1];
  } finally {
    photo.close();
  }
}

export function PhotoPicker({ has }: { has: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(work: () => Promise<string>, doing: string) {
    setBusy(true);
    setMessage(doing);
    try {
      setMessage(await work());
    } catch {
      setMessage("That didn’t go through. Check your connection and try again.");
    }
    setBusy(false);
  }
  const upload = (file: File) =>
    run(async () => {
      const image = await square(file).catch(() => null);
      if (!image) return unreadable;
      const { error } = await saveAvatar({ mime: "image/jpeg", image });
      return error ? unreadable : "Looking good.";
    }, "Developing your photo…");
  return (
    <div className="staff-picker">
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        aria-label="Profile picture"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      <button
        type="button"
        className="text-link"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {has ? "Change photo" : "Add a photo"}
      </button>
      {has && (
        <button
          type="button"
          className="text-link"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await removeAvatar();
              return "Photo removed.";
            }, "Removing your photo…")
          }
        >
          Remove
        </button>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
