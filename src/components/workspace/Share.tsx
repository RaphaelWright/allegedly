"use client";
import { Icon } from "@/components/Icon";
import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { z } from "zod";
import type { linkInput, sharing } from "@allegedly/contracts";
import {
  changeGuest,
  changeLink,
  createLink,
  publishGist,
  turnOffLink,
  unpublishGist,
} from "@/app/desk/share-actions";
import { Kiss } from "../Brand";
import { date, Guests, LinkSettings, Switches, switches } from "./Guests";

const failed = "That didn’t go through. Check your connection and try again.";
// Dates and native sharing depend on the visitor's device, so both wait until
// the page is running there.
const useDevice = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

/** The one moment a link can be copied. Only its hash is kept. */
function FreshLink({ label, url }: { label: string; url: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Copied. Go cause a scene.");
    } catch {
      setMessage("Couldn’t copy it. Press and hold the link instead.");
    }
  }
  async function share() {
    try {
      await navigator.share({ title: "You’ve been summoned.", url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        await copy();
    }
  }
  return (
    <div className="share-ticket">
      <Kiss />
      <strong>{label}</strong>
      <label>
        Private link
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <div className="share-actions">
        <button type="button" className="button" onClick={copy}>
          Copy link
        </button>
        {"share" in navigator && (
          <button type="button" className="button share-alt" onClick={share}>
            Share
            <Icon name="out" />
          </button>
        )}
      </div>
      <p role="status">{message}</p>
      <p>Send it now. For privacy, we can’t show this link again.</p>
    </div>
  );
}

export function Share({
  id,
  sharing: state,
}: {
  id: string;
  sharing: z.infer<typeof sharing>;
}) {
  const router = useRouter();
  const device = useDevice();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const [fresh, setFresh] = useState<{ label: string; url: string }>();
  const live = Boolean(state.publishedAt);
  const [done, setDone] = useState("");
  const run = (work: () => Promise<{ error?: string }>, message = "") =>
    start(async () => {
      setError("");
      setDone("");
      try {
        const result = await work();
        if (result.error) setError(result.error);
        else setDone(message);
        router.refresh();
      } catch {
        setError(failed);
      }
    });
  function add(element: HTMLFormElement) {
    const form = new FormData(element);
    const days = Number(form.get("days"));
    const label = String(form.get("label")).trim();
    run(async () => {
      const result = await createLink(id, {
        label,
        pin: String(form.get("pin")) || null,
        days: (days || null) as z.infer<typeof linkInput>["days"],
        ...switches(form),
      });
      if ("error" in result) return result;
      setFresh({
        label,
        url: window.location.origin + "/g/" + result.token,
      });
      // Only now. Clearing it after a failure would drop the house rules.
      element.reset();
      return {};
    });
  }
  return (
    <div className="share">
      <h1>Summon the girls.</h1>
      <p className="share-title">{state.title}</p>
      <a className="text-link" href={"/desk/gists/" + id + "/responses"}>
        What the girls said
        <Icon name="out" />
      </a>
      <section className="paper-sheet" aria-labelledby="publish-heading">
        {live && <span className="approved">Published</span>}
        <h2 id="publish-heading">
          {live
            ? state.changed
              ? "Unfortunately, there’s more."
              : "It’s out there."
            : "Ready to go to print?"}
        </h2>
        <p>
          {live
            ? state.changed
              ? "Your draft has changed. Friends still see the published version until you publish again. Votes and reactions start over on slides you changed."
              : "Friends with a working link see this version. Changes to your draft stay private until you publish again."
            : "Publishing saves a fixed copy of your slides. Nobody can open it until you send them a private link."}
        </p>
        {live && device && <small>Published {date(state.publishedAt!)}</small>}
        {(!live || state.changed) && (
          <button
            className="button"
            disabled={busy}
            onClick={() => run(() => publishGist(id, state.revision))}
          >
            {live ? "Publish the changes" : "Publish it"}
            <Icon name="out" />
          </button>
        )}
        {live && (
          <details>
            <summary>Unpublish</summary>
            <p>
              Every link stops working straight away. Links you haven’t turned
              off work again if you republish.
            </p>
            <button
              className="text-link"
              disabled={busy}
              onClick={() => {
                setFresh(undefined);
                run(() => unpublishGist(id));
              }}
            >
              Yes, unpublish it
            </button>
          </details>
        )}
      </section>
      <p className="share-error" role="alert">
        {error}
      </p>
      <p className="share-done" role="status">
        {done}
      </p>
      {live && (
        <section aria-labelledby="links-heading">
          <h2 id="links-heading">Private links</h2>
          {fresh && <FreshLink key={fresh.url} {...fresh} />}
          <form
            className="paper-sheet share-new"
            onSubmit={(e) => {
              e.preventDefault();
              add(e.currentTarget);
            }}
          >
            <label>
              Who’s it for?
              <input
                name="label"
                required
                maxLength={60}
                placeholder="The group chat"
              />
            </label>
            <label>
              PIN, if you want one
              <input
                name="pin"
                inputMode="numeric"
                autoComplete="off"
                pattern="[0-9]{4,8}"
                title="4 to 8 digits"
                maxLength={8}
                placeholder="4 to 8 digits"
              />
            </label>
            <label>
              Stops working
              <select name="days" defaultValue="7">
                <option value="1">After a day</option>
                <option value="7">After a week</option>
                <option value="30">After 30 days</option>
                <option value="">When I turn it off</option>
              </select>
            </label>
            <Switches />
            {/* Sent too early, the browser would put the PIN in the address. */}
            <button className="button" disabled={busy || !device}>
              Make a link
              <Icon name="out" />
            </button>
          </form>
          <ul className="share-links">
            {state.links.map((link) => (
              <li key={link.id} data-status={link.status}>
                <strong>{link.label}</strong>
                <small>
                  {
                    { on: "WORKING", off: "TURNED OFF", expired: "EXPIRED" }[
                      link.status
                    ]
                  }
                  {link.hasPin && " · PIN"}
                  {link.status === "on" &&
                    link.expiresAt &&
                    device &&
                    " · UNTIL " + date(link.expiresAt)}
                </small>
                <Guests
                  link={link}
                  busy={busy}
                  device={device}
                  onChange={(guest, status, message) =>
                    run(() => changeGuest(id, guest, status), message)
                  }
                />
                {link.status === "on" && (
                  <LinkSettings
                    link={link}
                    busy={busy || !device}
                    onSave={(settings) =>
                      run(
                        () => changeLink(id, link.id, settings),
                        "Saved for " + link.label + ".",
                      )
                    }
                  />
                )}
                {link.status === "on" && (
                  <details>
                    <summary>Turn off</summary>
                    <p>
                      It stops working for everyone who has it. You can’t turn
                      it back on.
                    </p>
                    <button
                      className="text-link"
                      disabled={busy}
                      aria-label={"Turn off the link for " + link.label}
                      onClick={() => {
                        if (fresh?.label === link.label) setFresh(undefined);
                        run(() => turnOffLink(id, link.id));
                      }}
                    >
                      Yes, turn it off
                    </button>
                  </details>
                )}
              </li>
            ))}
          </ul>
          <p className="fine">
            People on the same link see each other’s comments, but not the other
            links’. Vote totals are shared across all of them. Anyone with a
            working link (and its PIN) can open this gist, and they can still
            take screenshots. Scratch and envelope reveals are for drama, not
            secrecy. Leave out real names and numbers.
          </p>
        </section>
      )}
    </div>
  );
}
