"use client";
import { useEffect, useState } from "react";
import { useDevice } from "./device";
import { isApplePhone, isInstalled, useInstall } from "./install";
import { canPush, subscription, turnOff, turnOn } from "./push";
import "./alerts.css";

type State = "checking" | "on" | "off" | "blocked" | "unsupported";

/** `invite` shows only the offer, and nothing once it has been answered. */
export function Alerts({
  pushKey,
  invite,
}: {
  pushKey: string | null;
  invite?: boolean;
}) {
  const device = useDevice();
  const install = useInstall();
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let over = false;
    const check = async (): Promise<State> => {
      if (!canPush()) return "unsupported";
      if (Notification.permission === "denied") return "blocked";
      return (await subscription().catch(() => null)) ? "on" : "off";
    };
    void check().then((found) => {
      if (!over) setState(found);
    });
    return () => {
      over = true;
    };
  }, []);

  async function change(key: string) {
    setBusy(true);
    setError("");
    try {
      if (state === "on") {
        await turnOff();
        setState("off");
      } else if (await turnOn(key)) setState("on");
      else
        setState(Notification.permission === "denied" ? "blocked" : "off");
    } catch {
      setError("That didn’t go through. Check your connection and try again.");
    }
    setBusy(false);
  }

  if (!device) return null;
  // An iPhone only allows notifications from the Home Screen.
  const addFirst = isApplePhone() && !isInstalled();
  const button = pushKey !== null && (state === "on" || state === "off") && (
    <button
      className="button"
      disabled={busy}
      onClick={() => void change(pushKey)}
    >
      {busy
        ? "One second…"
        : state === "on"
          ? "Turn off notifications"
          : "Turn on notifications"}
    </button>
  );

  if (invite)
    return state === "off" && button ? (
      <aside className="alerts">
        <p>Want to know the second someone reacts?</p>
        {button}
        <p role="alert">{error}</p>
      </aside>
    ) : null;

  return (
    <section className="alerts" aria-labelledby="alerts-title">
      <h2 id="alerts-title">Keep us close</h2>
      {addFirst ? (
        <p>
          Tap your browser’s <b>Share</b> button, then{" "}
          <b>Add to Home Screen</b>. Open Allegedly from there to turn on
          notifications.
        </p>
      ) : (
        install && (
          <button className="button plain" onClick={() => void install()}>
            Install the app
          </button>
        )
      )}
      {pushKey !== null && !addFirst && (
        <>
          <p>
            {state === "on"
              ? "This device hears about comments, votes, replies, cases and friends at the door."
              : state === "blocked"
                ? "Notifications are blocked for Allegedly. Allow them in your browser or phone settings, then come back."
                : state === "unsupported"
                  ? "This browser can’t show notifications. Try Chrome, Firefox or Safari."
                  : "Hear about comments, votes, replies, cases and friends at the door."}
          </p>
          {button}
          <small>
            They never show titles, names or what anyone said, so your lock
            screen can’t snitch.
          </small>
        </>
      )}
      <p role="alert">{error}</p>
    </section>
  );
}
