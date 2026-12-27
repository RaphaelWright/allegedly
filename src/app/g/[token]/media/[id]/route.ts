import { guestMedia } from "@/lib/guest";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ token: string; id: string }> },
) {
  const { token, id } = await params;
  return guestMedia(token, id);
}
