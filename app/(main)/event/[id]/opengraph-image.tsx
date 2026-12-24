import { getEventDetails } from "@/lib/eventDetails";
import { eventShareImage, SHARE_SIZE } from "@/lib/shareImage";
import { decodeId } from "@/lib/utils";

export const alt = "Event on SeatScout";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  return eventShareImage(await getEventDetails(decodeId((await params).id)));
}
