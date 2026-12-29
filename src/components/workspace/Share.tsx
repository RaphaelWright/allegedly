"use client";
import { legal } from "@/app/(legal)/legal";
import { Icon } from "@/components/Icon";
import { useState, useTransition } from "react";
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
import { date, useDevice } from "./device";
import { FreshLink } from "./FreshLink";
import { ReportLeak } from "./ReportLeak";
import { Guests, LinkSettings, Switches, switches } from "./Guests";

const failed = "That didn’t go through. Check your connection and try again.";
/** Why the story is gone. Never says who reported it, or that anyone did. */
function TakenDown({ message }: { message: string }) {
  return (
    <section className="paper-sheet" aria-labelledby="down-heading">
      <span className="approved">Taken down</span>
      <h2 id="down-heading">We pulled this one.</h2>
      <p>
        Someone at Allegedly took this story down because it breaks the{" "}
        <a href="/terms" target="_blank">
          house rules
        </a>
        . Every link to it has stopped working, and it can’t be published again.
        Your draft is still here.
      </p>
      <blockquote>{message}</blockquote>
      <p>
        Think we got it wrong? Email{" "}
        <a href={"mailto:" + legal.contact}>{legal.contact}</a>.
      </p>
    </section>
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
  const live = Boolean(state.publishedAt) && !state.takenDown;
  const [done, setDone] = useState("");
  const [activity, setActivity] = useState("");
  function run(label: string, work: () => Promise<{ error?: string }>, message = "") {
    setActivity(label);
    setError("");
    setDone("");
    start(async () => {
      try {
        const result = await work();
        if (result.error) setError(result.error);
        else setDone(message);
        router.refresh();
      } catch {
        setError(failed);
      }
    });
  }
  function add(element: HTMLFormElement) {
    const form = new FormData(element);
    const days = Number(form.get("days"));
    const label = String(form.get("label")).trim();
    run("Creating private link…", async () => {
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
      <h1>{state.takenDown ? "Off the record." : "Summon the girls."}</h1>
      <p className="share-title">{state.title}</p>
      <a className="text-link" href={"/desk/gists/" + id + "/responses"}>
        What the girls said
        <Icon name="out" />
      </a>
      {state.takenDown ? (
        <TakenDown message={state.takenDown.message} />
      ) : (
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
          {live && device && (
            <small>Published {date(state.publishedAt!)}</small>
          )}
          {(!live || state.changed) && (
            <button
              className="button"
              disabled={busy}
              onClick={() => run("Publishing…", () => publishGist(id, state.revision))}
            >
              {busy && activity === "Publishing…" ? activity : live ? "Publish the changes" : "Publish it"}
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
                  run("Unpublishing…", () => unpublishGist(id));
                }}
              >
                Yes, unpublish it
              </button>
            </details>
          )}
        </section>
      )}
      <p className="share-error" role="alert">
        {error}
      </p>
      <p className="share-done" role="status">
        {busy ? activity : done}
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
              {busy && activity === "Creating private link…" ? activity : "Make a link"}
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
                    run("Updating guest access…", () => changeGuest(id, guest, status), message)
                  }
                />
                {link.status === "on" && (
                  <LinkSettings
                    link={link}
                    busy={busy || !device}
                    onSave={(settings) =>
                      run(
                        "Saving link rules…",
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
                        run("Turning off link…", () => turnOffLink(id, link.id));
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
            take screenshots. A marked copy shows whose it was, unless someone
            edits the mark out or saves a picture on its own. Scratch and envelope reveals are for drama, not
            secrecy. Leave out real names and numbers.
          </p>
        </section>
      )}
      {/* Still here once it is unpublished, which is often what comes first. */}
      {state.links.length > 0 && <ReportLeak id={id} device={device} />}
    </div>
  );
}
