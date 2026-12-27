const paths = {
  out: "M6 18 18 6M8 6h10v10",
  left: "M20 12H4m7-7-7 7 7 7",
  right: "M4 12h16m-7-7 7 7-7 7",
  restart: "M4 12a8 8 0 1 0 2.6-5.9M4 3v5h5",
  play: "M7 4v16l13-8z",
};

/**
 * Drawn arrows. Typed ones turn into emoji on some phones. Icons after words
 * bring their own space, and `lead` puts it on the other side.
 */
export function Icon({
  name,
  lead,
}: {
  name: keyof typeof paths;
  lead?: boolean;
}) {
  return (
    <svg
      className={"icon" + (lead ? " icon-lead" : "")}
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
