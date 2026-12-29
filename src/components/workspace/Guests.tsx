"use client";
import { guestCode } from "@allegedly/contracts";
import { useState } from "react";
import type { z } from "zod";
import type {
  guestInput,
  linkGuest,
  linkSettings,
  shareLink,
} from "@allegedly/contracts";
import { date } from "./device";

type Link = z.infer<typeof shareLink>;
type Settings = Required<z.infer<typeof linkSettings>>;

const options = [
  ["approval", "Ask me before letting anyone new in"],
  ["reactions", "Allow reaction stickers"],
  ["comments", "Allow comments"],
  ["watermark", "Mark each guest’s copy with their name and a code"],
] as const;
/** Read the switches back out of a form. */
export const switches = (form: FormData): Settings => ({
  approval: form.has("approval"),
  reactions: form.has("reactions"),
  comments: form.has("comments"),
  watermark: form.has("watermark"),
});
export function Switches({
  value = { approval: false, reactions: true, comments: true, watermark: true },
}: {
  value?: Settings;
}) {
  return (
    <fieldset className="share-switches">
      <legend>House rules</legend>
      {options.map(([name, label]) => (
        <label key={name}>
          <input type="checkbox" name={name} defaultChecked={value[name]} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

export function LinkSettings({
  link,
  busy,
  onSave,
}: {
  link: Link;
  busy: boolean;
  onSave: (settings: Settings) => void;
}) {
  return (
    <details>
      <summary>Change the rules</summary>
      <form
        onSubmit={(e) => {
          // Submitting by hand keeps the ticks. A form action resets them.
          e.preventDefault();
          onSave(switches(new FormData(e.currentTarget)));
        }}
      >
        <Switches value={link} />
        <p>
          Turning comments off hides the ones already there. Turning off
          approval lets in everyone who’s waiting. Marks can put people off
          sharing screenshots, but they can be cropped or edited out.
        </p>
        <button
          className="button"
          disabled={busy}
          aria-label={"Save the rules for " + link.label}
        >
          Save the rules
        </button>
      </form>
    </details>
  );
}

export function Guests({
  link,
  busy,
  device,
  onChange,
}: {
  link: Link;
  busy: boolean;
  device: boolean;
  onChange: (
    guest: string,
    status: z.infer<typeof guestInput>["status"],
    message: string,
  ) => void;
}) {
  const waiting = link.guests.filter((g) => g.status === "waiting").length;
  const hidden = link.guestCount - link.guests.length;
  // Decided once, so letting the last person in doesn’t fold the list away.
  const [open] = useState(waiting > 0);
  if (!link.guestCount) return null;
  const called = (guest: z.infer<typeof linkGuest>) =>
    guest.name ?? "Someone who hasn’t said";
  return (
    <details open={open}>
      <summary>
        Guests ({link.guestCount}){waiting > 0 && ", " + waiting + " waiting"}
      </summary>
      <ul className="guest-list">
        {link.guests.map((guest) => {
          const name = called(guest);
          const when = device ? date(guest.joinedAt) : "";
          return (
            <li key={guest.id} data-status={guest.status}>
              <strong>{name}</strong>
              <small>
                {
                  { in: "CAN WATCH", waiting: "WAITING", removed: "REMOVED" }[
                    guest.status
                  ]
                }
                {guest.comments > 0 &&
                  " · " +
                    guest.comments +
                    (guest.comments === 1 ? " COMMENT" : " COMMENTS")}
                {when && " · FIRST OPENED " + when}
                {link.watermark && " · CODE " + guestCode(guest.id)}
              </small>
              {guest.status !== "in" && (
                <button
                  type="button"
                  className="text-link"
                  disabled={busy}
                  aria-label={"Let in " + name + ", " + when}
                  onClick={() => onChange(guest.id, "in", name + " can watch.")}
                >
                  {guest.status === "waiting" ? "Let them in" : "Let back in"}
                </button>
              )}
              {guest.status !== "removed" && (
                <details>
                  <summary>
                    {guest.status === "waiting" ? "Turn away" : "Remove"}
                  </summary>
                  <p>
                    They can’t come back in this browser, and any votes,
                    stickers and comments they left are deleted. With the link
                    they could try again from another browser. To stop that, ask
                    for approval or turn the link off.
                  </p>
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy}
                    aria-label={"Remove " + name + ", " + when}
                    onClick={() =>
                      onChange(guest.id, "removed", name + " is off the list.")
                    }
                  >
                    {guest.status === "waiting"
                      ? "Yes, turn them away"
                      : "Yes, remove them"}
                  </button>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      {hidden > 0 && <p>And {hidden} more who opened it earlier.</p>}
      <p className="fine">
        Each browser counts as one guest. People choose their own names, so
        check with them if it matters.
      </p>
    </details>
  );
}
