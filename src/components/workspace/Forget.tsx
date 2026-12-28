"use client";
import { useEffect } from "react";
import { forgetLeaving } from "./leaving";
import { turnOff } from "./push";

/** Clears what this browser still holds from a deleted account. */
export function Forget() {
  useEffect(() => {
    void forgetLeaving();
    void turnOff();
  }, []);
  return null;
}
