import { guestMedia } from "@/lib/guest";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string; asset: string }> },
) {
  const { id, asset } = await params;
  return guestMedia(id, asset);
}
