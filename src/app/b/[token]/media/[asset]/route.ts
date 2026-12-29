import { z } from "zod";
import { boardApi } from "@/lib/board";
import { noMedia, passMedia } from "@/lib/media";

/** One pinned picture or voice note. The API checks the link on every request. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string; asset: string }> },
) {
  const { token, asset } = await params;
  if (!z.uuid().safeParse(asset).success) return noMedia(404);
  const small = new URL(request.url).searchParams.get("size") === "small";
  try {
    const media = await boardApi(
      token,
      "/media/" + asset + (small ? "?size=small" : ""),
    );
    if (!media.ok) {
      // Read the short error body. Cancelling it here never settles.
      await media.text();
      return noMedia(media.status);
    }
    return passMedia(media);
  } catch {
    return noMedia(502);
  }
}
