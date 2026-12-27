"use client";
import { useRouter } from "next/navigation";
import { useLive } from "@/features/live";

/** Keeps a creator's page current. What they are typing stays put. */
export function Live() {
  const router = useRouter();
  useLive(
    "/desk/live",
    async () => {
      // A refresh that fails replaces the whole page, along with anything half
      // typed. Ask first, and leave the page alone if anything is down.
      const up = await fetch("/desk/live", { cache: "no-store" }).catch(
        () => null,
      );
      if (up?.ok) router.refresh();
    },
    60000,
  );
  return null;
}
