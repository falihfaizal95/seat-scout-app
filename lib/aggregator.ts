import { PLATFORMS, platformSearchUrl } from "./platformLinks";
import { ALL_ADAPTERS, SEARCH_ADAPTERS } from "./adapters";
import type { NormalizedEvent, EventSearchParams } from "@/types/event";
import type { TicketListing, AggregatedTickets } from "@/types/ticket";
import { parseEventId } from "./utils";
import { livePrices, isSampleKey, parseName, pickEvent } from "./ticketsDev";

const squash = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");

/** "JOHN SUMMIT - CTRL ESCAPE TOUR" and "John Summit with Cassian" -> "johnsummit" */
const headliner = (name: string) => squash(name.split(/\s+(?:-|–|with|w\/|featuring|feat\.?|:)\s+|\s*\(/i)[0]);

const isShouting = (s: string) => /[A-Z]{3}/.test(s) && s === s.toUpperCase();
const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Same event on two sites: same city, start within 3 hours, and the same venue or headliner. */
function sameShow(a: NormalizedEvent, b: NormalizedEvent): boolean {
  const city = (s: string) => squash(s.replace(/\bft\.?\s/i, "fort ").replace(/\bst\.?\s/i, "saint "));
  if (a.source === b.source || city(a.city) !== city(b.city)) return false;
  const gap = Math.abs(new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
  if (!(gap <= 3 * 3_600_000)) return false;
  const va = squash(a.venue), vb = squash(b.venue);
  const venueMatch = !!va && !!vb && (va.includes(vb) || vb.includes(va));
  if (a.homeTeam || b.homeTeam) return venueMatch;
  return venueMatch && headliner(a.name) === headliner(b.name);
}

export async function searchEvents(params: EventSearchParams): Promise<NormalizedEvent[]> {
  const results = await Promise.allSettled(
    SEARCH_ADAPTERS.map((adapter) => adapter.searchEvents(params))
  );
  for (const r of results) if (r.status === "rejected") console.error("[Search]", String(r.reason));
  // An outage must not look like "no events found" (and get cached that way)
  if (results.every((r) => r.status === "rejected")) throw new Error("Every search source failed");
  const allEvents: NormalizedEvent[] = [];
  const seenIds = new Set<string>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const event of result.value) {
      if (seenIds.has(event.id) || /\bparking\b/i.test(event.name)) continue;
      seenIds.add(event.id);
      const twin = allEvents.find((e) => sameShow(e, event));
      if (twin) {
        // Keep the first listing, remember the other site's ID too
        twin.externalIds = { ...event.externalIds, ...twin.externalIds };
        twin.lowestPrice ??= event.lowestPrice;
        twin.imageUrl ??= event.imageUrl;
        if (isShouting(twin.name) && !isShouting(event.name)) twin.name = event.name;
        continue;
      }
      allEvents.push(event);
    }
  }

  // A show only one site sells still gets its tour artwork if another date has it
  const art = new Map<string, string>();
  for (const e of allEvents) if (e.imageUrl && !e.homeTeam) art.set(headliner(e.name), e.imageUrl);
  for (const e of allEvents) {
    if (!e.imageUrl && !e.homeTeam) e.imageUrl = art.get(headliner(e.name));
    if (isShouting(e.name)) e.name = titleCase(e.name);
  }

  // Ticket sites also return loose matches: "john summit" finds John Heffron at the
  // Summit City Comedy Club. Prefer events where every word is in the name or lineup,
  // then ones that also match on place ("hamilton new york"), then whatever we got.
  const words = params.query.toLowerCase().split(/\s+/).map(squash).filter(Boolean);
  const matching = (fields: (e: NormalizedEvent) => (string | undefined)[]) => allEvents.filter((e) => {
    const text = squash(fields(e).join(" "));
    return words.every((w) => text.includes(w));
  });
  const who = (e: NormalizedEvent) => [e.name, e.homeTeam, e.awayTeam, ...(e.performers ?? [])];
  const byName = matching(who);
  const exact = byName.length ? byName : matching((e) => [...who(e), e.venue, e.city]);

  return (exact.length ? exact : allEvents).sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
}

const SOURCE_TO_PLATFORM: Record<string, string> = {
  tm: "ticketmaster",
  sg: "seatgeek",
};

/**
 * Find this exact event on Ticketmaster and SeatGeek: same date and same teams
 * (or headliner and city). Taking the first keyword hit showed other games' prices.
 */
async function findOnSites(name: string, date: string, location: string): Promise<NormalizedEvent[]> {
  const t = new Date(date).getTime();
  if (!name || Number.isNaN(t)) return [];
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const params = { query: parseName(name).search, dateFrom: day(t - 86_400_000), dateTo: day(t + 86_400_000), limit: 50 };
  const found = await Promise.allSettled(SEARCH_ADAPTERS.map((a) => a.searchEvents(params)));
  return found.flatMap((r) => {
    if (r.status === "rejected") { console.warn("[Aggregator]", String(r.reason)); return []; }
    const candidates = r.value.map((event) => ({
      event, name: event.name, eventDateUtc: event.eventDate,
      venue: { name: event.venue, city: event.city },
      performers: [{ name: event.homeTeam }, { name: event.awayTeam }],
    }));
    return pickEvent(candidates, { name, date, location })?.event ?? [];
  });
}

export async function aggregateTickets(eventId: string, eventName?: string, date = "", location = ""): Promise<AggregatedTickets> {
  const { source, externalId } = parseEventId(eventId);
  const platform = SOURCE_TO_PLATFORM[source];

  let allListings: TicketListing[] = [];

  // Real listings from every site at once, when that source is switched on
  const live = await livePrices(eventId, { name: eventName ?? "", date, location });

  const urls: Partial<Record<string, string>> = { ...live?.urls };

  if (live?.listings.length) {
    allListings = live.listings;
  } else {
    const twins = await findOnSites(eventName ?? "", date, location);
    const ids = new Map<string, string>(twins.map((e) => [e.source, parseEventId(e.id).externalId]));
    if (platform) ids.set(platform, externalId);
    for (const e of twins) if (e.url) urls[e.source] ??= e.url;

    const results = await Promise.all(
      ALL_ADAPTERS.map((a) => (ids.has(a.platform) ? a.getTickets(ids.get(a.platform)!) : []))
    );
    // Prices are shown and compared in dollars
    allListings = results.flat().filter((l) => l.pricePerTicket > 0 && l.currency === "USD");
  }

  const sorted = allListings.sort((a, b) => a.pricePerTicket - b.pricePerTicket);
  const prices = sorted.map((l) => l.pricePerTicket).filter((p) => p > 0);
  const lowestPrice = prices.length > 0 ? Math.min(...prices) : null;
  const averagePrice = live?.averagePrice != null
    ? live.averagePrice
    : prices.length > 0
    ? Math.round((prices.reduce((a, b) => a + b, 0) / prices.length) * 100) / 100
    : null;
  const platformsAvailable = [...new Set(sorted.map((l) => l.platform))];

  // A link for every site: the real event page where we have one, otherwise a search for the event
  const links = PLATFORMS.map((p) => ({
    platform: p,
    url: sorted.find((l) => l.platform === p)?.buyUrl ?? urls[p] ?? platformSearchUrl(p, eventName),
    live: platformsAvailable.includes(p),
  }));

  const hasLive = !!live?.listings.length;
  return {
    eventId, eventName, listings: sorted, links, lowestPrice, averagePrice, platformsAvailable,
    fetchedAt: hasLive && live.checkedAt ? new Date(live.checkedAt) : new Date(),
    feesIncluded: hasLive,
    isSample: hasLive && isSampleKey,
    fromCache: false,
  };
}
