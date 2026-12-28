import { useSyncExternalStore } from "react";

/** Chrome's own event. Other browsers leave adding an app to their menus. */
type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> };

let offer: InstallEvent | null = null;
const watchers = new Set<() => void>();
const set = (next: InstallEvent | null) => {
  offer = next;
  for (const changed of watchers) changed();
};
// Sent once, soon after a page loads, so listen before any button exists.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    set(event as InstallEvent);
  });
  window.addEventListener("appinstalled", () => set(null));
}

/** Opens the browser's install question. Null when it has none to ask. */
export function useInstall() {
  const ready = useSyncExternalStore(
    (changed) => {
      watchers.add(changed);
      return () => watchers.delete(changed);
    },
    () => offer,
    () => null,
  );
  return (
    ready &&
    (async () => {
      // Each offer works once.
      set(null);
      await ready.prompt();
    })
  );
}
export const isInstalled = () =>
  matchMedia("(display-mode: standalone)").matches ||
  ("standalone" in navigator && navigator.standalone === true);
/** iPads say they are Macs, but no Mac has a touch screen. */
export const isApplePhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
