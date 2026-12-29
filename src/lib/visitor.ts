import "server-only";
import { headers } from "next/headers";

/**
 * The visitor's IP address. Cloudflare sets its own header and overwrites any
 * copy a visitor sends. The first entry of x-forwarded-for can be made up, so
 * it is only used where Cloudflare is not in front, such as on localhost.
 */
export async function visitorAddress() {
  const list = await headers();
  return (
    list.get("cf-connecting-ip")?.trim() ||
    list.get("x-forwarded-for")?.split(",")[0].trim() ||
    undefined
  );
}
/** Tells the API who is asking, so one visitor cannot use up everyone's limit. */
export async function visitorHeaders(): Promise<Record<string, string>> {
  const key = process.env.WEB_KEY;
  if (!key) return {};
  const address = await visitorAddress();
  return { "X-Web-Key": key, ...(address && { "X-Visitor": address }) };
}
