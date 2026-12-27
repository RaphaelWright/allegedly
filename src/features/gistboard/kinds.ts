import type { Moment } from "@allegedly/contracts";

export type Kind = Moment["type"];
export type BoardFile = { id: string; label: string; kind: "image" | "voice" };

/** What each kind of moment is called, and the nudge that suggests it. */
export const kinds: Record<
  Kind,
  { name: string; add: string; idea: string; hint: string }
> = {
  text: {
    name: "Text",
    add: "Text",
    idea: "Set the scene",
    hint: "Where were you, and what was the vibe?",
  },
  image: {
    name: "Picture",
    add: "Picture",
    idea: "Drop the screenshot",
    hint: "Put it right where it happened.",
  },
  voice: {
    name: "Voice note",
    add: "Voice note",
    idea: "Say it with your chest",
    hint: "Some parts need the tone of voice.",
  },
  cast: {
    name: "The cast",
    add: "People",
    idea: "Introduce someone",
    hint: "So nobody asks “wait, who’s that?”",
  },
  twist: {
    name: "Plot twist",
    add: "Plot twist",
    idea: "Hide a plot twist",
    hint: "They scratch or open it to find out.",
  },
  poll: {
    name: "Vote",
    add: "Vote",
    idea: "Ask the girls",
    hint: "Let them give the verdict.",
  },
};
export const kindOrder = Object.keys(kinds) as Kind[];

export function blank(
  type: Exclude<Kind, "image" | "voice">,
  id: string,
): Moment {
  const point = { id, when: "" };
  if (type === "cast")
    return { ...point, type, people: [{ name: "", role: "" }] };
  if (type === "poll")
    return { ...point, type, question: "", options: ["", ""] };
  return { ...point, type, text: "" };
}
