import type { TicketAdapter, NormalizedEvent, EventSearchParams, TicketListing } from "./types";
import { generateEventId } from "@/lib/utils";
import { isUpcoming } from "@/lib/tmEvent";

const BASE_URL = "https://api.seatgeek.com/2";
const CLIENT_ID = process.env.SEATGEEK_CLIENT_ID || "";

interface SGPerformer { name: string; image?: string; home_team?: boolean; away_team?: boolean; primary?: boolean }
interface SGVenue { name: string; city: string; state: string; country: string }
interface SGEvent {
  id: number; title: string; type: string; datetime_utc: string; datetime_local?: string; time_tbd?: boolean;
  performers: SGPerformer[]; venue: SGVenue;
  stats: { lowest_price?: number; average_price?: number };
  url: string; taxonomies?: Array<{ name: string }>;
}

/** SeatGeek's datetime_utc has no "Z", so browsers would read it as local time. */
const utc = (s: string) => (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`);

function mapSGSport(event: SGEvent): string {
  const type = (event.type || "").toLowerCase();
  if (/concert|music|festival/.test(type)) return "Concert";
  if (/theater|theatre|broadway|musical/.test(type)) return "Theatre";
  if (type.includes("comedy")) return "Comedy";
  // Exact league first, so college or minor-league games aren't called NBA/NHL
  const t = [type, ...(event.taxonomies?.map((x) => x.name.toLowerCase()) || [])];
  for (const league of ["nfl", "nba", "mlb", "nhl", "mls"]) if (t.includes(league)) return league.toUpperCase();
  if (t.some((x) => x.includes("ncaa") && x.includes("basketball"))) return "NCAAB";
  if (t.some((x) => x.includes("ncaa") && x.includes("football"))) return "NCAAF";
  if (t.some((x) => x.includes("basketball"))) return "Basketball";
  if (t.some((x) => x.includes("hockey"))) return "Hockey";
  if (t.some((x) => x.includes("football"))) return "Football";
  if (t.some((x) => x.includes("baseball"))) return "Baseball";
  if (t.some((x) => x.includes("soccer"))) return "Soccer";
  if (t.includes("theater")) return "Theatre";
  return "Other";
}

function mapEvent(e: SGEvent): NormalizedEvent {
  // Only sports have teams (SeatGeek flags them). Concerts list headliner + openers.
  const home = e.performers.find((p) => p.home_team);
  const away = e.performers.find((p) => p.away_team);
  const isGame = !!(home && away);
  const openers = isGame
    ? []
    : e.performers.filter((p) => !p.primary && !e.title.toLowerCase().includes(p.name.toLowerCase()));
  const sport = mapSGSport(e);
  return {
    id: generateEventId("sg", String(e.id)),
    name: openers.length ? `${e.title} with ${openers.map((p) => p.name).join(", ")}` : e.title,
    sport,
    segment: isGame ? "Sports" : sport === "Concert" ? "Music" : sport === "Other" ? "Other" : "Arts & Theatre",
    homeTeam: isGame ? home!.name : undefined,
    awayTeam: isGame ? away!.name : undefined,
    homeTeamLogo: isGame ? home!.image : undefined,
    awayTeamLogo: isGame ? away!.image : undefined,
    venue: e.venue.name,
    city: e.venue.city,
    state: e.venue.state,
    country: e.venue.country || "US",
    eventDate: utc(e.datetime_utc),
    // SeatGeek fills in a made-up time (3:30 AM) until the real one is known
    ...(e.time_tbd ? { timeTBD: true } : {}),
    lowestPrice: e.stats?.lowest_price,
    averagePrice: e.stats?.average_price,
    url: e.url,
    source: "seatgeek",
    externalIds: { seatgeek: String(e.id) },
  };
}

/** One event by its SeatGeek id, or null if it can't be found. */
export async function getSeatGeekEvent(externalId: string) {
  if (!CLIENT_ID) return null;
  const res = await fetch(
    `${BASE_URL}/events/${encodeURIComponent(externalId)}?client_id=${CLIENT_ID}`,
    { next: { revalidate: 300 }, signal: AbortSignal.timeout(6_000) }
  );
  if (!res.ok) return null;
  const e: SGEvent = await res.json();
  return { event: mapEvent(e), venueTime: e.datetime_local };
}

export const seatgeekAdapter: TicketAdapter = {
  platform: "seatgeek",

  async searchEvents(params: EventSearchParams): Promise<NormalizedEvent[]> {
    if (!CLIENT_ID) { console.warn("[SeatGeek] No client ID"); return []; }
    const url = new URL(`${BASE_URL}/events`);
    url.searchParams.set("client_id", CLIENT_ID);
    url.searchParams.set("q", params.query);
    url.searchParams.set("per_page", String(params.limit || 20));
    if (params.dateFrom) url.searchParams.set("datetime_utc.gte", `${params.dateFrom}T00:00:00`);
    if (params.dateTo)   url.searchParams.set("datetime_utc.lte", `${params.dateTo}T23:59:59`);
      const res = await fetch(url.toString(), { next: { revalidate: 300 }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`SeatGeek search: ${res.status}`);
      const data = await res.json();
      const events: SGEvent[] = data.events || [];
      // A cached list can be older than the event's start
      return events.map(mapEvent).filter((e) => isUpcoming(e.eventDate));
  },

  async getTickets(externalEventId: string): Promise<TicketListing[]> {
    if (!CLIENT_ID) return [];
    const url = new URL(`${BASE_URL}/listings`);
    url.searchParams.set("client_id", CLIENT_ID);
    url.searchParams.set("event_id", externalEventId);
    url.searchParams.set("per_page", "50");
    try {
      const res = await fetch(url.toString(), { next: { revalidate: 300 }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) {
        const eventUrl = new URL(`${BASE_URL}/events/${encodeURIComponent(externalEventId)}`);
        eventUrl.searchParams.set("client_id", CLIENT_ID);
        const eventRes = await fetch(eventUrl.toString(), { next: { revalidate: 300 }, signal: AbortSignal.timeout(10_000) });
        if (!eventRes.ok) return [];
        const e: SGEvent = await eventRes.json();
        if (!e.stats?.lowest_price) return [];
        return [{ id: `sg_${externalEventId}_0`, platform: "seatgeek" as const, eventId: generateEventId("sg", externalEventId), externalEventId, section: "Various", row: null, quantity: 2, pricePerTicket: e.stats.lowest_price, totalPrice: e.stats.lowest_price * 2, currency: "USD", buyUrl: e.url, listingFetchedAt: new Date(), isVerified: true, isMock: false }];
      }
      const data = await res.json();
      return (data.listings || []).slice(0, 30).map(
        (l: { id: number; section: string; row?: string; quantity: number; price: { amount: number } }, i: number) => ({
          id: `sg_${externalEventId}_${i}`,
          platform: "seatgeek" as const,
          eventId: generateEventId("sg", externalEventId),
          externalEventId,
          section: l.section || "General",
          row: l.row || null,
          quantity: l.quantity || 2,
          pricePerTicket: l.price?.amount || 0,
          totalPrice: (l.price?.amount || 0) * (l.quantity || 2),
          currency: "USD",
          buyUrl: `https://seatgeek.com/e/${externalEventId}`,
          listingFetchedAt: new Date(),
          isVerified: true,
          isMock: false,
        })
      );
    } catch (err) {
      console.error("[SeatGeek] getTickets error:", err);
      return [];
    }
  },
};
