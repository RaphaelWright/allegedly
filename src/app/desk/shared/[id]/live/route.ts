import { guestApi } from "@/lib/guest";
import { empty, relayTicket } from "@/lib/live";

export async function POST(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    return await relayTicket(await guestApi((await params).id, "live", {}));
  } catch {
    return empty(502);
  }
}
