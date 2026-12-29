"use client";
import { useState } from "react";

/** Your picture, or your initial when there is none or it won’t load. */
export function Avatar({
  name,
  version,
}: {
  name: string | null;
  version: string | null;
}) {
  const [failed, setFailed] = useState("");
  if (!version || failed === version) return <span>{name?.slice(0, 1)}</span>;
  return (
    <picture>
      <img
        src={"/desk/avatar?v=" + version}
        alt=""
        draggable={false}
        onError={() => setFailed(version)}
      />
    </picture>
  );
}
