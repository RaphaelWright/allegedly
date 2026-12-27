"use client";
import { useActionState } from "react";
import { joinCase } from "@/app/desk/case-actions";
import { Icon } from "@/components/Icon";

export function JoinCase({ token }: { token: string }) {
  const [error, join, busy] = useActionState(joinCase, "");
  return (
    <form action={join}>
      <input type="hidden" name="token" value={token} />
      <p className="case-error" role="alert">
        {error}
      </p>
      <button className="button" disabled={busy}>
        I’m on it
        <Icon name="out" />
      </button>
    </form>
  );
}
