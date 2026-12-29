import type { ViewedClue } from "@allegedly/contracts";
import { ClueVoice } from "./ClueVoice";
import { brief, mediaUrl } from "./clues";

/** The picture or voice note of an open clue, if it has one. */
export function ClueMedia({
  base,
  clue,
  alt,
}: {
  base: string;
  clue: ViewedClue;
  alt: string;
}) {
  if (clue.kind === "image")
    return (
      <picture className="case-media">
        <img src={mediaUrl(base, clue)} alt={alt} />
      </picture>
    );
  if (clue.kind === "voice")
    return <ClueVoice src={mediaUrl(base, clue)} label={brief(clue)} />;
  return null;
}
