import { useSyncExternalStore } from "react";

/** Taller than any browser toolbar, shorter than any on-screen keyboard. */
const least = 150;

function subscribe(change: () => void) {
  const view = window.visualViewport;
  view?.addEventListener("resize", change);
  return () => view?.removeEventListener("resize", change);
}
function isOpen() {
  const view = window.visualViewport;
  if (!view) return false;
  // Zooming in also shrinks the visible height, so undo the zoom first.
  const visible = view.height * view.scale;
  return document.documentElement.clientHeight - visible > least;
}
/**
 * True while an on-screen keyboard covers part of the page. Phones move bars
 * fixed to the bottom when the page scrolls behind the keyboard.
 */
export const useKeyboard = () =>
  useSyncExternalStore(subscribe, isOpen, () => false);
