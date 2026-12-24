import { unstable_cache } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { matchProTeams } from "@/lib/proTeams";
import { teamInfo } from "@/lib/teamLogos";
import { gameTitle, isUpcoming, thisHour, tmStart, type TMStart } from "@/lib/tmEvent";

// Team and league searches: exact pro team ("hawks") or one league's games.
// Everything else goes through /api/events/search.

const TM_BASE = "https://app.ticketmaster.com/discovery/v2";
const LEAGUES = ["NBA", "NFL", "MLB", "NHL"];
const MAX_RESULTS = 20;

interface TMAttr { name: string; images?: Array<{ url: string; width: number; height: number }> }
interface TMRawEvent {
  id: string; name: string; url: string;
  dates: { start: TMStart; status?: { code?: string } };
  images?: Array<{ url: string; ratio?: string; width: number; height: number }>;
  priceRanges?: Array<{ min: number; max: number }>;
  classifications?: Array<{ segment?: { name: string }; genre?: { name: string }; subGenre?: { name: string } }>;
  _embedded?: {
    venues?: Array<{ name: string; city?: { name: string }; state?: { stateCode: string }; country?: { countryCode: string } }>;
    attractions?: TMAttr[];
  };
}
interface TMPage { _embedded?: { events?: TMRawEvent[] }; page?: { totalPages?: number } }

function bestAttrImage(attr: TMAttr | undefined): string | undefined {
  return [...(attr?.images ?? [])].sort((a, b) => b.width * b.height - a.width * a.height)[0]?.url;
}

function toEvent(e: TMRawEvent) {
  const start = tmStart(e.dates.start);
  const [home, away] = e._embedded?.attractions ?? [];
  // Fewer than two teams means a tour, gift card, parking or club pass, not a game
  if (!start || !isUpcoming(start.eventDate) || e.dates.status?.code === "cancelled" || !home || !away) return null;
  const venue = e._embedded?.venues?.[0];
  const cl = e.classifications?.[0];
  const segment = cl?.segment?.name ?? "Sports";
  const genre = cl?.genre?.name ?? "";
  const range = e.priceRanges?.[0];
  return {
    id: `tm_${e.id}`, name: gameTitle(e.name, home.name, away.name), rawName: e.name,
    sport: teamInfo(home.name)?.league ?? (genre || segment), segment, league: genre,
    homeTeam: home.name, awayTeam: away.name,
    homeTeamLogo: teamInfo(home.name)?.logo ?? bestAttrImage(home),
    awayTeamLogo: teamInfo(away.name)?.logo ?? bestAttrImage(away),
    venue: venue?.name ?? "TBD", city: venue?.city?.name ?? "",
    state: venue?.state?.stateCode, country: venue?.country?.countryCode ?? "US",
    ...start,
    imageUrl: e.images?.find((i) => i.ratio === "16_9" && i.width > 500)?.url,
    lowestPrice: range?.min,
    averagePrice: range ? (range.min + range.max) / 2 : undefined,
    url: e.url, source: "ticketmaster", externalIds: { ticketmaster: e.id },
  };
}
type Game = NonNullable<ReturnType<typeof toEvent>>;

/** Ticketmaster lists some games twice ("HALF PRICE: ...", "Luxury & Suites: ..."). Keep the plain one. */
function uniqueGames(raw: TMRawEvent[]): Game[] {
  const games = new Map<string, Game>();
  for (const e of raw) {
    const g = toEvent(e);
    if (!g) continue;
    const key = `${[g.homeTeam, g.awayTeam].sort().join("|")}|${g.eventDate.slice(0, 10)}`;
    const have = games.get(key);
    if (!have || (have.rawName.includes(":") && !g.rawName.includes(":"))) games.set(key, g);
  }
  return [...games.values()].sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
}

async function fetchTM(params: Record<string, string>): Promise<TMPage> {
  const url = new URL(`${TM_BASE}/events.json`);
  const all = {
    apikey: process.env.TICKETMASTER_API_KEY ?? "", segmentName: "Sports", sort: "date,asc", startDateTime: thisHour(), ...params,
  };
  for (const [k, v] of Object.entries(all)) url.searchParams.set(k, v);
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Ticketmaster: ${res.status}`);
  return res.json();
}

/** Cached as the finished list: Ticketmaster's raw pages are too big for the cache. */
const findGames = unstable_cache(
  async (q: string, league: string) => {
    let raw: TMRawEvent[] = [];
    if (!league) {
      const perTeam = await Promise.all(matchProTeams(q).map(async (t) => {
        const d = await fetchTM({ keyword: t.name, classificationName: t.league, size: "50" });
        return (d._embedded?.events ?? []).filter((e) => e._embedded?.attractions?.some((a) => a.name === t.name));
      }));
      raw = perTeam.flat();
    } else {
      // A league search also returns minor leagues, tours and gift cards, so page
      // through (Ticketmaster allows 1,000 results) until there are enough real games.
      for (let p = 0; p < 5 && uniqueGames(raw).length < MAX_RESULTS; p++) {
        const d = await fetchTM({ size: "200", page: String(p), classificationName: league });
        raw.push(...(d._embedded?.events ?? []).filter((e) => e.classifications?.[0]?.subGenre?.name === league));
        if (p + 1 >= (d.page?.totalPages ?? 0)) break;
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    return uniqueGames(raw).slice(0, MAX_RESULTS).map(({ rawName, ...e }) => e);
  },
  ["games-v1"],
  { revalidate: 300 }
);

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const league = req.nextUrl.searchParams.get("classificationName") ?? "";

  if (league ? !LEAGUES.includes(league) : !matchProTeams(q).length) {
    return NextResponse.json({ error: "Search for a pro team or league" }, { status: 400 });
  }
  if (!process.env.TICKETMASTER_API_KEY) {
    return NextResponse.json({ error: "Ticketmaster API key not configured" }, { status: 500 });
  }

  try {
    const events = await findGames(league ? "" : q, league);
    return NextResponse.json({ events, total: events.length }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[/api/search]", String(err));
    return NextResponse.json({ error: "Search failed" }, { status: 502 });
  }
}
