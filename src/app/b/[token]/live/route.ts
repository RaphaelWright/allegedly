import { boardApi } from "@/lib/board";
import { empty, relayTicket } from "@/lib/live";

export async function POST(
  _: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    return await relayTicket(
      await boardApi((await params).token, "/live", "POST"),
    );
  } catch {
    return empty(502);
  }
}
