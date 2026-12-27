"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="workstation">
      <h1>Something isn’t adding up.</h1>
      <p>Your file could not be loaded. Check your connection and try again.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
