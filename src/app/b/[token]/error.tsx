"use client";
import "../../g/guest.css";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="guest guest-gone">
      <h1>Something isn’t adding up.</h1>
      <p>We couldn’t fetch the board. Check your connection.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
