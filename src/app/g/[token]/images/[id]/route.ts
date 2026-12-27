import { z } from "zod";
import { guestApi } from "@/lib/guest";

/** Pass one image through. The API checks the guest again on every request. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ token: string; id: string }> },
) {
  const { token, id } = await params;
  const headers = { "Cache-Control": "private, no-store" };
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404, headers });
  try {
    const image = await guestApi(token, "images/" + id);
    if (!image.ok) {
      // Read the short error body. Cancelling it here never settles.
      await image.text();
      return new Response(null, {
        status: image.status < 500 ? 404 : 502,
        headers,
      });
    }
    const length = image.headers.get("content-length");
    return new Response(image.body, {
      headers: {
        ...headers,
        "Content-Type": "image/webp",
        ...(length && { "Content-Length": length }),
      },
    });
  } catch {
    return new Response(null, { status: 502, headers });
  }
}
