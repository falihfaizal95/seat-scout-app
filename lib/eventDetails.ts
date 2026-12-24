/** Looks up one event by its SeatScout id, so a bare /event/<id> link has everything it needs. */
import { cache } from "react";
import { getSeatGeekEvent } from "./adapters/seatgeek";
import { getTicketmasterEvent } from "./adapters/ticketmaster";
import { formatVenueTime } from "./eventDate";
import { matchupBadges, type TeamBadge } from "./teamLogos";
import { getEspnEvent } from "./upcomingEvents";
import { parseEventId } from "./utils";
import type { NormalizedEvent } from "@/types/event";

export interface EventDetails {
  title?: string;
  date?: string;
  timeTBD?: boolean;
  location?: string;
  sport?: string;
  imageUrl?: string;
  teams?: { home: TeamBadge; away: TeamBadge };
  tmUrl?: string;
  /** Date and time at the venue, for link previews (the server can't know the reader's time zone). */
  when?: string;
  /** The event's own artwork, small enough for message apps. */
  shareImage?: string;
}

const fromEvent = (e: NormalizedEvent): EventDetails => ({
  title: e.name,
  date: e.eventDate,
  timeTBD: e.timeTBD,
  location: [e.venue, e.city].filter(Boolean).join(", "),
  sport: e.sport,
  imageUrl: e.imageUrl,
  teams: matchupBadges(e.homeTeam, e.awayTeam),
});

/** Empty when the event can't be found or its source is down. */
export const getEventDetails = cache(async (eventId: string): Promise<EventDetails> => {
  const { source, externalId } = parseEventId(eventId);
  try {
    if (source === "tm") {
      const found = await getTicketmasterEvent(externalId);
      if (!found) return {};
      const { event, venueTime, shareImage } = found;
      return { ...fromEvent(event), tmUrl: event.url, shareImage, when: formatVenueTime(venueTime, event.timeTBD) };
    }
    if (source === "sg") {
      const found = await getSeatGeekEvent(externalId);
      if (!found) return {};
      return { ...fromEvent(found.event), when: formatVenueTime(found.venueTime, found.event.timeTBD) };
    }
    if (source === "espn") {
      const e = await getEspnEvent(externalId);
      if (!e) return {};
      // ESPN doesn't say which time zone the venue is in, so give Eastern and label it
      const eastern = new Date(e.isoDate).toLocaleString("sv-SE", { timeZone: "America/New_York" }).replace(" ", "T");
      const when = formatVenueTime(eastern);
      return {
        title: e.title, date: e.isoDate, location: e.location, sport: e.sport,
        imageUrl: e.imageUrl, teams: e.teams, tmUrl: e.tmUrl, when: when && `${when} ET`,
      };
    }
  } catch (err) {
    console.error("[eventDetails] lookup failed:", err instanceof Error ? err.message : err);
  }
  return {};
});
