import { guestApi } from "@/lib/guest";
import { empty, relay } from "@/lib/live";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    return await relay(await guestApi((await params).id, "social"));
  } catch {
    return empty(502);
  }
}
