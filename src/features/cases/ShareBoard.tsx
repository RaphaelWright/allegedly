"use client";
import { useState } from "react";
import type { CaseBoard } from "@allegedly/contracts";
import { shareBoard, unshareBoard } from "@/app/desk/case-actions";
import { openedLabel } from "./clues";
import { FreshLink } from "@/components/workspace/FreshLink";

/** The lead's link for people who should see the board but not work on it. */
export function ShareBoard({
  board,
  busy,
  run,
}: {
  board: CaseBoard;
  busy: boolean;
  run: (work: () => Promise<{ error?: string }>) => Promise<boolean>;
}) {
  const [link, setLink] = useState("");
  const make = () =>
    void run(async () => {
      const result = await shareBoard(board.id);
      if ("error" in result) return result;
      setLink(window.location.origin + "/b/" + result.token);
      return {};
    });
  return (
    <>
      <p>
        Anyone with the link can look, no account needed. They see every clue
        and string, and new ones as you pin them. They can’t change anything.
      </p>
      <p>The chat, and who pinned what, stay with the squad.</p>
      {link && (
        <div className="share">
          <FreshLink key={link} label="Just looking" url={link} />
        </div>
      )}
      {board.viewing ? (
        <>
          {board.views !== null && (
            <p>
              <b className="case-name" role="status">
                {openedLabel(board.views)}
              </b>
              Reloading doesn’t count again, but your own visits do. We don’t
              track who it was.
            </p>
          )}
          <details>
            <summary>Replace the link</summary>
            <p>
              The old link stops working right away, and the count starts over.
            </p>
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={make}
            >
              Yes, make a new one
            </button>
          </details>
          <button
            type="button"
            className="text-link"
            disabled={busy}
            onClick={() => {
              setLink("");
              void run(() => unshareBoard(board.id));
            }}
          >
            Turn the link off
          </button>
        </>
      ) : (
        <>
          <p>
            Check it for full names, numbers and addresses first. The link can
            be passed on, and people can take screenshots.
          </p>
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={make}
          >
            Make a viewing link
          </button>
        </>
      )}
      <p className="case-small">
        Want help instead? Invite people from the squad list.
      </p>
    </>
  );
}
