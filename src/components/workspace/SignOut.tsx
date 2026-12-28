"use client";
import { logout } from "@/app/desk/actions";
import { turnOff } from "./push";

/** Whoever uses this browser next should not get this person's news. */
export function SignOut() {
  return (
    <form
      action={async () => {
        await turnOff();
        await logout();
      }}
    >
      <button className="text-link">Sign out</button>
    </form>
  );
}
