"use client";
import { useActionState, useState } from "react";
import { closeAccount } from "@/app/desk/actions";
import { rememberLeaving } from "./leaving";

const count = (n: number, one: string, many: string) =>
  n + " " + (n === 1 ? one : many);

export function DeleteAccount({
  username,
  gists = [],
  published = 0,
  receipts,
}: {
  username: string;
  /** IDs, so this browser can forget their unsaved edits. */
  gists?: string[];
  published?: number;
  receipts?: number;
}) {
  const [error, close, busy] = useActionState(closeAccount, "");
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === username;
  return (
    <details className="leave">
      <summary>Delete my account</summary>
      <h2>Burn the evidence?</h2>
      <p>This can’t be undone. We delete:</p>
      <ul>
        <li>Your profile, sign-in and username</li>
        <li>
          {/* The counts are missing when the account is suspended. */}
          {receipts === undefined
            ? "Every gist"
            : count(gists.length, "gist", "gists")}
          {published > 0 && ", " + published + " of them published"}, with every
          private link, vote and comment
        </li>
        <li>
          {receipts === undefined
            ? "Every receipt"
            : count(receipts, "receipt", "receipts")}
          , pictures and voice notes included
        </li>
        <li>
          Cases you opened, for everyone on them, and your clues and messages on
          other cases
        </li>
      </ul>
      <p>
        Friends lose access at once, but we can’t take back screenshots.
        Comments and votes you left on other people’s stories stay there, no
        longer tied to your account.
      </p>
      <form action={close} onSubmit={() => rememberLeaving(gists)}>
        <label>
          <span>
            Type your username, <b>{username}</b>, to confirm
          </span>
          <input
            name="username"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required={Boolean(username)}
          />
        </label>
        <button className="button" disabled={!matches || busy}>
          {busy ? "Shredding…" : "Delete everything"}
        </button>
        <p role="alert">{error}</p>
      </form>
    </details>
  );
}
