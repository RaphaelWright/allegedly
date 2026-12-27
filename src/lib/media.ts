import "server-only";

const headers = { "Cache-Control": "private, no-store" };
export const noMedia = (status: number) =>
  new Response(null, { status: status < 500 ? 404 : 502, headers });

/** Pass a private file from the API to the browser. */
export function passMedia(media: Response) {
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
}
