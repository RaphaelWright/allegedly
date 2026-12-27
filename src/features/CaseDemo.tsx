"use client";
import { Icon } from "@/components/Icon";
import { useState } from "react";

const clues = [
  { by: "Mina", text: "“Working late tonight.”", tag: "HEARD" },
  { by: "Jo", text: "His jacket. Bea’s sofa.", tag: "SAW" },
  { by: "Bea", text: "Not my candle.", tag: "SAW" },
  { by: "Mina", text: "Surprise party?", tag: "HUNCH" },
];
// Each string's path and where its label sits, as percentages of the board.
const strings = [
  { path: "M26 9Q50 20 74 14", label: [50, 16], says: "Same night" },
  { path: "M74 14Q46 30 26 59", label: [38, 48], says: "Same sofa" },
  { path: "M26 59Q50 70 74 64", label: [50, 66], says: "Wait. Candles?" },
];

/** A made-up case. Each tap ties one more string. */
export default function CaseDemo() {
  const [tied, setTied] = useState(0);
  const done = tied === strings.length;
  return (
    <div className="case-demo">
      <div className="case-demo-board">
        {clues.map(({ by, text, tag }) => (
          <div key={text} className="case-demo-clue">
            <p>{text}</p>
            <small>
              {by} · {tag}
            </small>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {strings.slice(0, tied).map(({ path }) => (
            <path key={path} d={path} />
          ))}
        </svg>
        <div role="status">
          {strings.slice(0, tied).map(({ label: [x, y], says }) => (
            <em key={says} style={{ left: x + "%", top: y + "%" }}>
              {says}
            </em>
          ))}
          {done && <strong>It was his birthday.</strong>}
        </div>
      </div>
      <button className="button" onClick={() => setTied(done ? 0 : tied + 1)}>
        {done ? (
          <>
            Reopen the case
            <Icon name="restart" />
          </>
        ) : tied ? (
          "Tie another string"
        ) : (
          "Connect the dots"
        )}
      </button>
    </div>
  );
}
