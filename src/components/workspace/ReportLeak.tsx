"use client";
import { useState, useTransition } from "react";
import { reportLeak } from "@/app/desk/share-actions";
import { Icon } from "@/components/Icon";

/** For a creator who finds a copy of their story somewhere it shouldn’t be. */
export function ReportLeak({ id, device }: { id: string; device: boolean }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const [filed, setFiled] = useState<{ coded: boolean; whose?: string }>();
  function send(element: HTMLFormElement) {
    const form = new FormData(element);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    start(async () => {
      setError("");
      try {
        const result = await reportLeak(id, {
          place: text("place"),
          code: text("code") || null,
          details: text("details"),
          email: text("email") || null,
        });
        if ("error" in result) return setError(result.error);
        setFiled({
          coded: Boolean(text("code")),
          whose: result.guest
            ? (result.guest.name ?? "someone who hasn’t said their name")
            : undefined,
        });
      } catch {
        setError("That didn’t send. Check your connection and try again.");
      }
    });
  }
  return (
    <section className="paper-sheet" aria-labelledby="leak-heading">
      <h2 id="leak-heading">Somebody talked?</h2>
      {filed ? (
        <div role="status">
          <p>
            <b>Filed.</b> A person at Allegedly will read it. We won’t tell your
            guests.
          </p>
          {filed.whose ? (
            <p>
              That code belongs to <b>{filed.whose}</b>. Guests pick their own
              names and marks can be faked, so talk to them before you decide
              anything. You can remove them under Guests.
            </p>
          ) : (
            filed.coded && (
              <p>
                That code doesn’t match any of this story’s guests. Check it
                against the picture, or look for it under Guests.
              </p>
            )
          )}
          <button className="text-link" onClick={() => setFiled(undefined)}>
            Report another
          </button>
        </div>
      ) : (
        <details>
          <summary>Report a leak</summary>
          <p>
            Tell us if a screenshot of this story turned up somewhere it
            shouldn’t. We can act on accounts here that break the rules. We
            can’t remove posts from other apps, so report it there too.
          </p>
          <form
            onSubmit={(e) => {
              // By hand, so an error doesn’t clear what they wrote.
              e.preventDefault();
              send(e.currentTarget);
            }}
          >
            <label>
              Where did you see it?
              <input
                name="place"
                required
                maxLength={500}
                pattern=".*\S.*"
                title="A link, or the name of the app or group"
                placeholder="A link, or the app or group"
              />
            </label>
            <label>
              The code across the picture, if there is one
              <input
                name="code"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                placeholder="1A2B-3C4D"
              />
            </label>
            <label>
              Anything else we should know
              <textarea name="details" rows={3} maxLength={2000} />
            </label>
            <label>
              Your email, if you want a reply
              <input
                name="email"
                type="email"
                maxLength={254}
                autoComplete="email"
              />
              <small>We erase it from the report once we’ve closed it.</small>
            </label>
            <p className="leak-error" role="alert">
              {error}
            </p>
            <button className="button" disabled={busy || !device}>
              {busy ? "Sending…" : "Send the report"}
              <Icon name="out" />
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
