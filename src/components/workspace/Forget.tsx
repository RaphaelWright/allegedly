"use client";
import { useEffect } from "react";
import { forgetLeaving } from "./leaving";

/** Clears what this browser still holds from a deleted account. */
export function Forget() {
  useEffect(() => void forgetLeaving(), []);
  return null;
}
