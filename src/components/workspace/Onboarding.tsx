"use client";
import { Icon } from "@/components/Icon";
import { useActionState, useState } from "react";
import { aesthetics } from "@allegedly/contracts";
import { completeProfile } from "@/app/desk/actions";
import { Wordmark, Kiss } from "../Brand";

export function Onboarding() {
  const [step, setStep] = useState(1);
  const [result, submit, pending] = useActionState(completeProfile, "");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const current = result === "saved" ? 4 : step;
  return (
    <main className="workstation intake">
      <Wordmark />
      <section className="paper-sheet">
        <small>PERSONNEL FILE · 0{current} / 04</small>
        <Kiss />
        <h1>
          {
            [
              "Welcome to the department.",
              "What should we call you?",
              "What’s your type?",
              "Officially cleared for gist.",
            ][current - 1]
          }
        </h1>
        {current === 1 && (
          <button className="button" onClick={() => setStep(2)}>
            Open my file
            <Icon name="out" />
          </button>
        )}
        {current === 2 && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setStep(3);
            }}
          >
            <label>
              Display name
              <input
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
              />
            </label>
            <label>
              Username
              <input
                required
                pattern="[A-Za-z0-9_]{3,24}"
                title="3–24 letters, numbers or underscores"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </label>
            <button className="button">
              Choose my look
              <Icon name="out" />
            </button>
          </form>
        )}
        {current === 3 && (
          <form action={submit}>
            <input type="hidden" name="displayName" value={name} />
            <input type="hidden" name="username" value={username} />
            <fieldset>
              <legend>Choose your storytelling aesthetic</legend>
              {aesthetics.map((a, i) => (
                <label key={a}>
                  <input
                    required
                    type="radio"
                    name="aesthetic"
                    value={a}
                    defaultChecked={i === 0}
                  />
                  {a}
                </label>
              ))}
            </fieldset>
            <label className="agree">
              <input type="checkbox" name="agreed" required />
              <span>
                I’m 18 or over, I agree to the{" "}
                <a href="/terms" target="_blank">
                  terms
                </a>{" "}
                and I’ve read the{" "}
                <a href="/privacy" target="_blank">
                  privacy notice
                </a>
                .
              </span>
            </label>
            {result && <p role="alert">{result}</p>}
            <button type="button" onClick={() => setStep(2)}>
              Edit my name
            </button>
            <button disabled={pending} className="button">
              {pending ? "Filing…" : "Stamp my file"}
            </button>
          </form>
        )}
        {current === 4 && (
          <>
            <strong className="approved">Approved</strong>
            <a className="button" href="/desk">
              Open my Desk
              <Icon name="out" />
            </a>
          </>
        )}
      </section>
    </main>
  );
}
