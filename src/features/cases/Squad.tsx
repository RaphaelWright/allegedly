"use client";
import { useState } from "react";
import type { CaseBoard } from "@allegedly/contracts";
import {
  deleteCase,
  dismissMember,
  inviteSquad,
  leaveCase,
  renameCase,
  stopInvite,
} from "@/app/desk/case-actions";
import { date, useDevice } from "@/components/workspace/device";
import { FreshLink } from "@/components/workspace/FreshLink";

type Run = (work: () => Promise<{ error?: string }>) => Promise<boolean>;

export function Squad({
  board,
  busy,
  run,
}: {
  board: CaseBoard;
  busy: boolean;
  run: Run;
}) {
  const device = useDevice();
  const [link, setLink] = useState("");
  const me = board.members.find((m) => m.me);
  return (
    <>
      <ul className="case-squad">
        {board.members.map((m) => (
          <li key={m.id}>
            <strong>
              {m.name}
              {m.me && " (you)"}
            </strong>
            {m.lead && <small>LEAD DETECTIVE</small>}
            {board.lead && !m.me && (
              <details>
                <summary aria-label={"Remove " + m.name}>Remove</summary>
                <p>
                  They lose the board right away. What they pinned stays, and
                  the current invite stops working.
                  {board.viewing &&
                    " The viewing link still works for anyone who has it. Replace it under Share."}
                </p>
                <button
                  type="button"
                  className="text-link"
                  disabled={busy}
                  onClick={() => {
                    setLink("");
                    void run(() => dismissMember(board.id, m.id));
                  }}
                >
                  Yes, take {m.name} off the case
                </button>
              </details>
            )}
          </li>
        ))}
      </ul>
      {board.lead ? (
        <>
          {link && (
            <div className="share">
              <FreshLink label="Detective invite" url={link} />
            </div>
          )}
          <p>
            Anyone with the invite can join with an account, up to 12 people. It
            works for 7 days.
          </p>
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const result = await inviteSquad(board.id);
                if ("error" in result) return result;
                setLink(window.location.origin + "/desk/join/" + result.token);
                return {};
              })
            }
          >
            {board.inviteUntil ? "Replace the invite" : "Invite the girls"}
          </button>
          {board.inviteUntil && (
            <p>
              An invite is open{device && " until " + date(board.inviteUntil)}.{" "}
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => {
                  setLink("");
                  void run(() => stopInvite(board.id));
                }}
              >
                Turn it off
              </button>
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const title = new FormData(e.currentTarget).get("title");
              void run(() => renameCase(board.id, String(title)));
            }}
          >
            <label>
              Case name
              <input
                name="title"
                defaultValue={board.title}
                maxLength={120}
                required
              />
            </label>
            <button className="text-link" disabled={busy}>
              Save the name
            </button>
          </form>
          <details>
            <summary>Delete this case</summary>
            <p>
              The board, its strings and the chat go for everyone. Gists you
              already made from it stay, and so do files in your Receipts.
            </p>
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() => run(() => deleteCase(board.id))}
            >
              Yes, delete it for everyone
            </button>
          </details>
        </>
      ) : (
        me && (
          <details>
            <summary>Leave this case</summary>
            <p>
              What you pinned stays on the board. Take it down first if you’d
              rather it didn’t.
            </p>
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() => run(() => leaveCase(board.id, me.id))}
            >
              Yes, I’m out
            </button>
          </details>
        )
      )}
    </>
  );
}
