import {
  clueTitle,
  corkboard,
  type Clue,
  type ViewedClue,
} from "@allegedly/contracts";

export const kindNames: Record<Clue["kind"], string> = {
  note: "Note",
  image: "Picture",
  voice: "Voice note",
  person: "Person",
};
/** A pinned file. base is the page's own path, for the squad or for viewers. */
export const mediaUrl = (base: string, clue: ViewedClue, small = false) =>
  base +
  "/media/" +
  clue.assetId +
  "?v=" +
  encodeURIComponent(clue.file ?? "") +
  (small ? "&size=small" : "");
export const openedLabel = (views: number) =>
  views === 0
    ? "Nobody has opened it yet."
    : "Opened " + (views === 1 ? "once." : views + " times.");
/** Enough of a clue to tell it apart in a list or a button name. */
export const brief = (clue: ViewedClue) => {
  const title = clueTitle(clue);
  return title.length > 50 ? title.slice(0, 49).trimEnd() + "…" : title;
};

const { width, height } = corkboard.card;
type Point = { x: number; y: number };
export const keepOn = ({ x, y }: Point): Point => ({
  x: Math.round(Math.min(Math.max(x, 0), corkboard.width - width)),
  y: Math.round(Math.min(Math.max(y, 0), corkboard.height - height)),
});
/** The empty spot closest to what is on screen. */
export function freeSpot(clues: Point[], near: Point): Point {
  const spots: Point[] = [];
  const step = { x: width + 20, y: height + 36 };
  for (let y = 24; y <= corkboard.height - height; y += step.y)
    for (let x = 16; x <= corkboard.width - width; x += step.x)
      spots.push({ x, y });
  const far = (p: Point) =>
    Math.hypot(p.x + width / 2 - near.x, p.y + height / 2 - near.y);
  return (
    spots
      .filter((p) =>
        clues.every(
          (c) =>
            Math.abs(c.x - p.x) >= width || Math.abs(c.y - p.y) >= height + 10,
        ),
      )
      .sort((a, b) => far(a) - far(b))[0] ??
    keepOn({ x: near.x - width / 2, y: near.y - height / 2 })
  );
}
