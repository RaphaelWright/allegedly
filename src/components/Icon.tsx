const paths = {
  out: "M6 18 18 6M8 6h10v10",
  left: "M20 12H4m7-7-7 7 7 7",
  right: "M4 12h16m-7-7 7 7-7 7",
  up: "M12 20V4m-7 7 7-7 7 7",
  down: "M12 4v16m-7-7 7 7 7-7",
  restart: "M4 12a8 8 0 1 0 2.6-5.9M4 3v5h5",
  turn: "M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5",
  play: "M7 4v16l13-8z",
};

/**
 * Drawn arrows. Typed ones turn into emoji on some phones. Icons after words
 * bring their own space. Use `lead` before words and `alone` without any.
 */
export function Icon({
  name,
  lead,
  alone,
}: {
  name: keyof typeof paths;
  lead?: boolean;
  alone?: boolean;
}) {
  return (
    <svg
      className={"icon" + (alone ? " icon-alone" : lead ? " icon-lead" : "")}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
