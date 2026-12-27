"use client";
import { Icon } from "@/components/Icon";
import { useActionState, useState } from "react";
import type { AuthState } from "@/app/(auth)/actions";

type Action = (state: AuthState, form: FormData) => Promise<AuthState>;

export function AuthForm({
  action,
  submit,
  fields,
  token,
  resend,
  notice,
}: {
  action: Action;
  submit: string;
  fields: ("email" | "password" | "new-password" | "code")[];
  token?: string;
  resend?: boolean;
  notice?: string;
}) {
  const [state, send, pending] = useActionState(action, { notice });
  const [shown, setShown] = useState(false);
  const fresh = fields.includes("new-password");
  return (
    <form action={send}>
      {token !== undefined && (
        <input type="hidden" name="token" value={token} />
      )}
      {fields.includes("email") && (
        <label>
          Email
          <input
            key={state.email}
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            defaultValue={state.email}
          />
        </label>
      )}
      {(fresh || fields.includes("password")) && (
        <div className="auth-password">
          <label>
            {fresh ? "Choose a password" : "Password"}
            <input
              name="password"
              type={shown ? "text" : "password"}
              autoComplete={fresh ? "new-password" : "current-password"}
              required
              minLength={fresh ? 10 : undefined}
              maxLength={128}
              aria-describedby={fresh ? "password-hint" : undefined}
            />
          </label>
          <button
            type="button"
            className="text-link"
            aria-pressed={shown}
            onClick={() => setShown(!shown)}
          >
            {shown ? "Hide" : "Show"} password
          </button>
          {fresh && <p id="password-hint">At least 10 characters.</p>}
        </div>
      )}
      {fields.includes("code") && (
        <label>
          6-digit code
          <input
            className="auth-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={7}
          />
        </label>
      )}
      <p role="alert" className="auth-error">
        {state.error}
      </p>
      <p role="status">{!state.error && state.notice}</p>
      <button className="button" disabled={pending}>
        {pending ? (
          "Checking the facts…"
        ) : (
          <>
            {submit}
            <Icon name="out" />
          </>
        )}
      </button>
      {resend && (
        <button
          className="text-link"
          name="intent"
          value="resend"
          formNoValidate
          disabled={pending}
        >
          Send it again
        </button>
      )}
    </form>
  );
}
