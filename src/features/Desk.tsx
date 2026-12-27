"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useRef, useState } from "react";
const tools = [
  "Screenshot annotations",
  "Voice note narration",
  "Scratch-to-reveal",
  "Secret envelopes",
  "Interactive polls",
  "Reaction stickers",
  "Plot twists",
  "Story updates",
];
export default function Desk() {
  const [item, setItem] = useState(0),
    [active, setActive] = useState(false);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(
    () => () => {
      if (speech.current) window.speechSynthesis?.cancel();
    },
    [],
  );
  const before = [
    "Dinner for one?",
    "Listen to Mina’s note",
    "Silver scratch card",
    "For your eyes only",
    "Believe the cousin story?",
    "Choose a reaction",
    "Everything seemed normal.",
    "Episode 01 · The dinner",
  ];
  const after = [
    "Two forks. Circled in red.",
    "“Girl, there were two forks.”",
    "Table for two.",
    "You’ve been summoned to brunch.",
    "Your vote · Absolutely not.",
    "THE AUDACITY",
    "Until the second receipt fell out.",
    "Episode 02 · Someone called back.",
  ];
  const action = [
    "Mark the receipt",
    "Play voice note",
    "Reveal receipt",
    "Open envelope",
    "Vote absolutely not",
    "React",
    "Turn the page",
    "Read the update",
  ];
  function select(i: number) {
    if (speech.current) window.speechSynthesis.cancel();
    setItem(i);
    setActive(false);
  }
  function interact() {
    setActive(!active);
    if (item === 1 && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      if (!active) {
        speech.current = new SpeechSynthesisUtterance(
          "Girl, there were two forks.",
        );
        window.speechSynthesis.speak(speech.current);
      }
    }
  }
  return (
    <div className="desk">
      <div className="tools">
        {tools.map((t, i) => (
          <button key={t} aria-pressed={i === item} onClick={() => select(i)}>
            {t}
            <Icon name="out" />
          </button>
        ))}
      </div>
      <div className={"desk-sample sample-" + item}>
        <small>FROM MINA’S DESK</small>
        <strong key={String(active) + item}>
          {active ? after[item] : before[item]}
        </strong>
        <button className="button" onClick={interact}>
          {active ? (
            <>
              Reset
              <Icon name="restart" />
            </>
          ) : (
            action[item]
          )}
        </button>
      </div>
    </div>
  );
}
