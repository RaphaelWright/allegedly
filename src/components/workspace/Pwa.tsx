"use client";
import { useEffect } from "react";
import "./install";
import { keepUp } from "./push";

/** Starts the service worker and keeps this browser's push address current. */
export function Pwa() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(keepUp)
      // The Desk works without it, and the next visit tries again.
      .catch(() => {});
  }, []);
  return null;
}
