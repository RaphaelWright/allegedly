"use client";
import { useState } from "react";
import "./receipt-thumb.css";

/** A small print of a filed picture. Its name shows only if it won’t load. */
export function ReceiptThumb({
  id,
  label,
  version = 0,
}: {
  id: string;
  label: string;
  /** Changes with the file, so a cover or crop replaces the old print. */
  version?: number;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="receipt-thumb">{label}</span>;
  return (
    <picture className="receipt-thumb">
      <img
        src={"/desk/receipts/" + id + "/small?v=" + version}
        alt={label}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
      />
    </picture>
  );
}
