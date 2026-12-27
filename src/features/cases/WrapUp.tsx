"use client";
import { useState } from "react";
import {
  aesthetics,
  byTime,
  caseMoments,
  happenedLabel,
  maxMoments,
  tooLongForGist,
  type CaseBoard,
  type SpillBoard,
} from "@allegedly/contracts";
import { looks } from "../gistboard/looks";
import { brief, kindNames } from "./clues";

/** Choose which clues make the story, and how it looks. */
export function WrapUp({
  board,
  look,
  busy,
  onMake,
}: {
  board: CaseBoard;
  look: SpillBoard["template"];
  busy: boolean;
  onMake: (template: SpillBoard["template"], clues: string[]) => void;
}) {
  const [left, setLeft] = useState<string[]>([]);
  const [template, setTemplate] = useState(look);
  const chosen = board.clues.filter((c) => !left.includes(c.id));
  const moments = caseMoments(chosen, board.strings);
  const tooLong = tooLongForGist(moments);
  if (!board.clues.length)
    return <p>Pin a few clues first. Every story needs evidence.</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onMake(
          template,
          chosen.map((c) => c.id),
        );
      }}
    >
      <p>
        We put the clues in date order and add what your strings say. You can
        change anything before anyone sees it.
      </p>
      <fieldset className="case-choose">
        <legend>What makes the story?</legend>
        {byTime(board.clues).map((c) => (
          <label key={c.id}>
            <input
              type="checkbox"
              checked={!left.includes(c.id)}
              onChange={() =>
                setLeft((now) =>
                  now.includes(c.id)
                    ? now.filter((id) => id !== c.id)
                    : [...now, c.id],
                )
              }
            />
            <span>
              {brief(c)}
              <small>
                {kindNames[c.kind]}
                {c.happened && " · " + happenedLabel(c.happened)} · {c.by}
              </small>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className="case-sure">
        <legend>Pick a look</legend>
        {aesthetics.map((name) => (
          <label key={name}>
            <input
              type="radio"
              name="look"
              checked={template === name}
              onChange={() => setTemplate(name)}
            />
            <span>
              {name}
              <small>{looks[name]}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <p>
        Friends’ pictures and voice notes are copied into your Receipts. Check
        they’re happy with it, and swap real names for nicknames before you
        share.
      </p>
      <p className="case-error" role="alert">
        {tooLong &&
          "That’s " +
            moments.length +
            " moments, and a gist holds " +
            maxMoments +
            ". Leave a few clues out."}
      </p>
      <button
        className="button"
        disabled={busy || tooLong || chosen.length === 0}
      >
        {busy ? "Writing it up…" : "Turn it into a gist"}
      </button>
    </form>
  );
}
