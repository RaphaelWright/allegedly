import { z } from "zod";
import { guestApi } from "@/lib/guest";

/** Pass one image or voice note through. The API checks the guest again on every request. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ token: string; id: string }> },
) {
  const { token, id } = await params;
  const headers = { "Cache-Control": "private, no-store" };
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404, headers });
  try {
    const media = await guestApi(token, "media/" + id);
    if (!media.ok) {
      // Read the short error body. Cancelling it here never settles.
      await media.text();
      return new Response(null, {
        status: media.status < 500 ? 404 : 502,
        headers,
      });
    }
    const length = media.headers.get("content-length");
    return new Response(media.body, {
      headers: {
        ...headers,
        // Never let a browser guess that a file is a page.
        "X-Content-Type-Options": "nosniff",
        "Content-Type":
          media.headers.get("content-type") ?? "application/octet-stream",
        ...(length && { "Content-Length": length }),
      },
    });
  } catch {
    return new Response(null, { status: 502, headers });
  }
}
