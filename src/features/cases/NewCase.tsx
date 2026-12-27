"use client";
import { useActionState } from "react";
import { openCase } from "@/app/desk/case-actions";
import { Icon } from "@/components/Icon";

export function NewCase() {
  const [error, open, busy] = useActionState(openCase, "");
  return (
    <form action={open}>
      <label>
        Name the case
        <input
          name="title"
          maxLength={120}
          placeholder="The mystery of the second phone"
          required
        />
      </label>
      <p className="case-error" role="alert">
        {error}
      </p>
      <button className="button" disabled={busy}>
        Open the case
        <Icon name="out" />
      </button>
    </form>
  );
}
