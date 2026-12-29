"use client";
import { useState } from "react";
import { maxAtOnce, uploadReceipts, type Filed } from "./upload";
import "./picture-upload.css";

/** Choose up to ten pictures, then watch them being filed. */
export function PictureUpload({
  label,
  room = maxAtOnce,
  onBusy,
  onFiled,
}: {
  label: string;
  /** How many more this place can hold. */
  room?: number;
  onBusy?: (busy: boolean) => void;
  /** Every picture that made it, and what to say about any that didn’t. */
  onFiled: (files: Filed[], error: string) => void;
}) {
  const [at, setAt] = useState<{
    share: number;
    done: number;
    count: number;
  } | null>(null);
  const [message, setMessage] = useState("");
  const most = Math.min(maxAtOnce, room);
  async function upload(files: File[]) {
    if (!files.length) return;
    if (files.length > most)
      return setMessage(
        `That’s ${files.length} pictures. ${
          most < maxAtOnce
            ? `There’s only room for ${most} more here.`
            : `Choose up to ${most} at a time.`
        }`,
      );
    const count = files.length;
    setMessage("");
    setAt({ share: 0, done: 0, count });
    onBusy?.(true);
    const { filed, error } = await uploadReceipts(files, (share, done) =>
      setAt({ share, done, count }),
    );
    setAt(null);
    onBusy?.(false);
    setMessage(error);
    if (filed.length) onFiled(filed, error);
  }
  const doing =
    at &&
    (at.count === 1
      ? "Filing your picture…"
      : `Filing ${at.count} pictures. ${at.done} done.`);
  const percent = at ? Math.floor(at.share * 100) : 0;
  return (
    <div className="picture-upload">
      <label>
        {label}
        <input
          type="file"
          multiple={most > 1}
          accept="image/jpeg,image/png,image/webp"
          disabled={!!at}
          onChange={(e) => {
            // Copied first, because clearing the input empties its list.
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void upload(files);
          }}
        />
      </label>
      {most > 1 && (
        <small>
          Up to {most} at a time. JPEG, PNG or WebP, 8 MiB each.
        </small>
      )}
      {at && (
        <div className="picture-progress">
          <progress max={100} value={percent} aria-label="Upload progress" />
          <b aria-hidden="true">{percent}%</b>
        </div>
      )}
      <p role="status">{doing ?? message}</p>
    </div>
  );
}
