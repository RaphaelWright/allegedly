"use client";
import { startTransition, useActionState } from "react";
import { reportReasons } from "@allegedly/contracts";
import { reportStory } from "@/app/g/[token]/report/actions";
import { legal } from "@/app/(legal)/legal";

const focus = (node: HTMLElement | null) => node?.focus();
const Mail = () => <a href={"mailto:" + legal.contact}>{legal.contact}</a>;

export function ReportForm({ token }: { token: string }) {
  const [state, send, busy] = useActionState(reportStory.bind(null, token), {});
  if (state.done)
    return (
      <section className="tip-off">
        <p className="seal-stamp">Received</p>
        <h1 ref={focus} tabIndex={-1}>
          Thank you for telling us.
        </h1>
        <p>
          A person will read this. We won’t tell whoever made the story that you
          reported it. If you left an email address, we’ll reply there.
        </p>
        <p>
          If someone is in immediate danger, contact your local emergency
          services. You can close this page.
        </p>
      </section>
    );
  return (
    <form
      className="tip-off"
      // Not an action prop: React would clear what they wrote after an error.
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => send(form));
      }}
    >
      <p className="seal-stamp">In confidence</p>
      <h1>Report this story.</h1>
      <p>
        We won’t tell the person who made it. If someone is in immediate danger,
        contact your local emergency services first.
      </p>
      <fieldset>
        <legend>What’s wrong?</legend>
        {Object.entries(reportReasons).map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="reason" value={value} required />
            {label}
          </label>
        ))}
      </fieldset>
      <label className="tip-off-field">
        Anything that helps us find it, such as which slide
        <textarea name="details" rows={4} maxLength={2000} />
        <small>
          Please describe intimate pictures rather than sending them.
        </small>
      </label>
      <label className="tip-off-check">
        <input type="checkbox" name="aboutMe" />
        This story is about me
      </label>
      <label className="tip-off-field">
        Your email, if you want a reply
        <input name="email" type="email" maxLength={254} autoComplete="email" />
        <small>We erase it from the report once we’ve closed it.</small>
      </label>
      <p role="alert">{state.error}</p>
      <button className="button" disabled={busy}>
        {busy ? "Sending…" : "Send the report"}
      </button>
      <p>
        Rather write to us? <Mail />
      </p>
    </form>
  );
}
