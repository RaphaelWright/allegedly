import { recovery } from "@/features/editor/recovery";

const key = "allegedly-leaving";

/** Note which gists are about to be deleted. This tab only. */
export function rememberLeaving(gists: string[]) {
  try {
    sessionStorage.setItem(key, JSON.stringify(gists));
  } catch {
    // Without storage there are no unsaved edits to forget either.
  }
}
/** Drop their unsaved edits from this browser, once they are gone for good. */
export async function forgetLeaving() {
  try {
    const gists: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (Array.isArray(gists))
      await Promise.all(gists.map((id) => recovery.forget(String(id))));
    sessionStorage.removeItem(key);
  } catch {
    // Nothing was kept.
  }
}
