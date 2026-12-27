import { useSyncExternalStore } from "react";

export const date = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
/**
 * False until the page is running on the visitor's device. Dates and native
 * sharing depend on it, so both wait.
 */
export const useDevice = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
