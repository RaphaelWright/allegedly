import { boardApi } from "@/lib/board";
import { empty } from "@/lib/live";

/** Count one opening. Sent by the page, because link previews also load it. */
export async function POST(
  _: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const response = await boardApi((await params).token, "/open", "POST");
    await response.text();
    return empty(response.ok ? 204 : response.status < 500 ? 404 : 502);
  } catch {
    return empty(502);
  }
}
