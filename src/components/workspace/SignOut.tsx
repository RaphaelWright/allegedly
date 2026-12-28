"use client";
import { clearBoardRecovery } from "@/features/gistboard/recovery";
import { SubmitButton } from "@/components/workspace/SubmitButton";
import { logout } from "@/app/desk/actions";
import { turnOff } from "./push";

/** Whoever uses this browser next should not get this person's news. */
export function SignOut() {
  return (
    <form
      action={async () => {
        await turnOff();
        clearBoardRecovery();
        await logout();
      }}
    >
      <SubmitButton className="text-link" pendingLabel="Signing out…">Sign out</SubmitButton>
    </form>
  );
}
