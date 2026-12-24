import { SHARE_SIZE, siteShareImage } from "@/lib/shareImage";

export const alt = "SeatScout";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return siteShareImage();
}
