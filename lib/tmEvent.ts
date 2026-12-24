/** Small rules shared by every place that reads Ticketmaster events. */
import { teamInfo } from "./teamLogos";

export interface TMStart { localDate?: string; localTime?: string; dateTime?: string }

/** When it starts, or null for things without a date (gift cards, open-ended tours). */
export function tmStart(start: TMStart): { eventDate: string; timeTBD?: true } | null {
  if (start.dateTime) return { eventDate: start.dateTime };
  if (!start.localDate) return null;
  if (start.localTime) return { eventDate: `${start.localDate}T${start.localTime}` };
  // 7 PM only keeps sorting and matching sensible; it's never shown as the time
  return { eventDate: `${start.localDate}T19:00:00`, timeTBD: true };
}

export const isUpcoming = (iso: string) => new Date(iso).getTime() > Date.now();

/** "HALF PRICE: Denver Broncos v Buffalo Bills" -> "Buffalo Bills at Denver Broncos" (home team is listed first). */
export function gameTitle(name: string, home?: string, away?: string): string {
  return teamInfo(home) && teamInfo(away) ? `${away} at ${home}` : name;
}

/** Search start time, rounded to the hour so requests can still be cached. */
export const thisHour = () => new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000).toISOString().replace(".000", "");
