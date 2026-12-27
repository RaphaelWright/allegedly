import { type StoryDocument, type StoryElement } from "@allegedly/contracts";

/** One thing on a slide, in words an admin can read without the renderer. */
export type Exhibit =
  | { kind: "text" | "sticker"; text: string }
  | { kind: "hidden"; text: string; effect: string }
  | { kind: "person"; name: string; role: string }
  | { kind: "poll"; options: string[] }
  | { kind: "image"; asset: string; text: string }
  | { kind: "voice"; asset: string; title: string; text: string }
  | {
      kind: "drawing";
      text: string;
      width: number;
      height: number;
      strokes: { color: string; size: number; points: number[] }[];
    };

function exhibit(e: StoryElement): Exhibit[] {
  switch (e.type) {
    case "text":
      return [{ kind: "text", text: e.text }];
    case "sticker":
      return e.text ? [{ kind: "sticker", text: e.text }] : [];
    case "reveal":
      return [{ kind: "hidden", text: e.text, effect: e.effect }];
    case "character":
      return [{ kind: "person", name: e.name, role: e.role }];
    case "poll":
      return [{ kind: "poll", options: e.options.map((o) => o.label) }];
    case "image":
      return [{ kind: "image", asset: e.assetId, text: e.alt }];
    case "audio":
      return [
        {
          kind: "voice",
          asset: e.assetId,
          title: e.title,
          text: e.transcript,
        },
      ];
    case "drawing":
      return [
        {
          kind: "drawing",
          text: e.label,
          ...e.view,
          strokes: e.strokes.map(({ color, size, points }) => ({
            color,
            size,
            points,
          })),
        },
      ];
    case "shape":
      return [];
  }
}

/**
 * Everything a story says, slide by slide and from top to bottom. Hidden text
 * is included. Position, colour and overlap are lost.
 */
export const evidence = (story: StoryDocument) => ({
  title: story.title,
  slides: story.slides.map((slide, i) => ({
    number: i + 1,
    items: [...slide.elements]
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .flatMap(exhibit),
  })),
});
