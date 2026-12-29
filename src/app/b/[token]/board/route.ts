import { boardApi } from "@/lib/board";
import { empty, relay } from "@/lib/live";

/** The board as it is now, for a page that heard something changed. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    return await relay(await boardApi((await params).token));
  } catch {
    return empty(502);
  }
}
