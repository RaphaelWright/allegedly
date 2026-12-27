export function Wordmark() {
  return (
    <svg
      className="wordmark"
      viewBox="0 0 1000 235"
      role="img"
      aria-label="Allegedly."
    >
      <text x="12" y="178" textLength="965" lengthAdjust="spacingAndGlyphs">
        Allegedly.
      </text>
    </svg>
  );
}
export function Kiss() {
  return (
    <svg className="kiss" viewBox="0 0 76 47" aria-hidden="true">
      <path
        fill="#d51d46"
        d="M2 24Q11 24 21 9Q28 0 36 11Q47 -2 56 9L74 19Q63 39 46 43Q22 49 2 24Z"
      />
      <path
        fill="#faf6ed"
        d="M6 24Q24 22 34 20Q40 22 45 18Q55 17 69 20Q52 21 40 26Q27 28 6 24Z"
      />
      <g stroke="#f87c94" strokeWidth="1.5">
        <path d="m19 15 3 4m5-10 3 8m19-10-2 7m12-2-3 5m-39 11 5 5m6-6 4 10m9-12-1 11m10-15-3 11m12-15-3 6" />
      </g>
    </svg>
  );
}
export function Spark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={"spark " + className}
      viewBox="0 0 80 80"
      aria-hidden="true"
    >
      <path
        d="M42 3Q40 37 72 43Q43 41 34 77Q37 44 6 37Q37 39 42 3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Arrow() {
  return (
    <svg className="scribble-arrow" viewBox="0 0 110 70" aria-hidden="true">
      <path
        d="M4 8C74 -3 47 60 30 43S65 14 95 53m-16-3 18 6-2-19"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
