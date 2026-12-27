const paths = {
  desk: "M2 11 12 3l10 8 M5 10v11h5v-7h4v7h5V10",
  gists: "M7 3h13v14 M4 7h13v14H4z",
  inbox: "M2 5h20v14H2z M2 6l10 8L22 6",
  profile: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M3 21c0-9 18-9 18 0z",
  bell: "M5 15c2-2 0-9 6-10V3h2v2c6 1 4 8 6 10l2 3H3z M10 21h4",
};
export function StationIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
