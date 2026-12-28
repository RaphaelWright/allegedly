import { z } from "zod";
import { spillBoard, type SpillBoard } from "@allegedly/contracts";

const prefix = "allegedly:unsent-board:";
const snapshot = z.object({ revision: z.number().int().positive(), board: spillBoard });

/** A separate copy per tab lets concurrent authors resolve server conflicts normally. */
export function boardRecovery(id: string) {
  const key = prefix + id;
  let lastWrite: string | null = null;
  return {
    read() {
      try {
        lastWrite = sessionStorage.getItem(key);
        if (!lastWrite) return;
        const result = snapshot.safeParse(JSON.parse(lastWrite));
        if (result.success) return result.data;
        sessionStorage.removeItem(key);
      } catch {
        // Storage can be disabled or cleared while the page is open.
      }
    },
    keep(revision: number, board: SpillBoard) {
      try {
        const value = JSON.stringify({ revision, board });
        sessionStorage.setItem(key, value);
        lastWrite = value;
      } catch {
        // Server autosave remains available if tab storage is full.
      }
    },
    forget() {
      try {
        // A delayed save must not erase edits from a newer mount.
        if (lastWrite !== null && sessionStorage.getItem(key) === lastWrite)
          sessionStorage.removeItem(key);
        lastWrite = null;
      } catch {
        // Tab storage is optional.
      }
    },
  };
}

export function clearBoardRecovery() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
  } catch {
    // Storage is unavailable.
  }
}
