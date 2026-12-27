"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Kiss } from "../Brand";

/** The one moment a link can be copied. Only its hash is kept. */
export function FreshLink({ label, url }: { label: string; url: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Copied. Go cause a scene.");
    } catch {
      setMessage("Couldn’t copy it. Press and hold the link instead.");
    }
  }
  async function share() {
    try {
      await navigator.share({ title: "You’ve been summoned.", url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        await copy();
    }
  }
  return (
    <div className="share-ticket">
      <Kiss />
      <strong>{label}</strong>
      <label>
        Private link
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <div className="share-actions">
        <button type="button" className="button" onClick={copy}>
          Copy link
        </button>
        {"share" in navigator && (
          <button type="button" className="button share-alt" onClick={share}>
            Share
            <Icon name="out" />
          </button>
        )}
      </div>
      <p role="status">{message}</p>
      <p>Send it now. For privacy, we can’t show this link again.</p>
    </div>
  );
}
