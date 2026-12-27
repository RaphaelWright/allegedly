"use client";
import { useEffect } from "react";
export default function Observer() {
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) =>
          e.target.classList.toggle("in-view", e.isIntersecting),
        ),
      { threshold: 0.15 },
    );
    document
      .querySelectorAll(".ticker,.chat,.steps")
      .forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, []);
  return null;
}
