import { NextRequest, NextResponse } from "next/server";
import { bestLandscape } from "@/lib/upcomingEvents";
import type { HomepageEvent } from "@/lib/upcomingEvents";
import { matchupBadges, teamInfo } from "@/lib/teamLogos";
import { gameTitle, thisHour, tmStart, type TMStart } from "@/lib/tmEvent";

const TM_KEY = process.env.TICKETMASTER_API_KEY || "";
const TM_BASE = "https://app.ticketmaster.com/discovery/v2";


function detectSport(home: string | undefined, genre: string): string {
  // A known pro team tells us the league for sure
  const league = teamInfo(home)?.league;
  if (league) return league;
  // College, minor-league and other sports keep their own name instead of being called NBA or MLB
  return genre && genre !== "Undefined" && genre !== "Miscellaneous" ? genre : "Sports";
}

async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      { headers: { "User-Agent": "SeatScout/1.0" }, next: { revalidate: 86_400 }, signal: AbortSignal.timeout(5_000) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.address?.city || data.address?.town || data.address?.county || null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  // About 1 km: close enough for a 75-mile search, and other sites never get the exact spot
  const coord = (k: string) => Math.round(parseFloat(searchParams.get(k) ?? "") * 100) / 100;
  const lat = coord("lat"), lng = coord("lng");

  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) {
    return NextResponse.json({ error: "lat and lng required" }, { status: 400 });
  }

  const city = await reverseGeocode(lat, lng);

  if (!TM_KEY) return NextResponse.json({ events: [], city });

  const startDT = thisHour();
  const endDT = new Date(new Date(startDT).getTime() + 30 * 86_400_000).toISOString().replace(".000", "");

  const url = new URL(`${TM_BASE}/events.json`);
  url.searchParams.set("apikey", TM_KEY);
  url.searchParams.set("classificationName", "sports");
  url.searchParams.set("latlong", `${lat},${lng}`);
  url.searchParams.set("radius", "75");
  url.searchParams.set("unit", "miles");
  url.searchParams.set("startDateTime", startDT);
  url.searchParams.set("endDateTime", endDT);
  url.searchParams.set("sort", "date,asc");
  url.searchParams.set("size", "50");

  try {
    const res = await fetch(url.toString(), { next: { revalidate: 900 }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return NextResponse.json({ events: [], city });

    const data = await res.json();
    const tmEvents: {
      id: string;
      name: string;
      dates: { start: TMStart };
      images?: { url: string; ratio?: string; width: number; height: number }[];
      priceRanges?: { min: number }[];
      url?: string;
      _embedded?: {
        venues?: { name: string; city?: { name: string }; state?: { stateCode: string } }[];
        attractions?: { name: string }[];
      };
      classifications?: { genre?: { name: string } }[];
    }[] = data._embedded?.events ?? [];

    const events: HomepageEvent[] = tmEvents.flatMap((ev) => {
      const start = tmStart(ev.dates.start);
      if (!start || new Date(start.eventDate).getTime() < Date.now() || (ev._embedded?.attractions?.length ?? 0) < 2) return []; // tours, parking, gift cards
      const venue = ev._embedded?.venues?.[0];
      const genre = ev.classifications?.[0]?.genre?.name ?? "";
      // Ticketmaster lists the home team first
      const [home, away] = (ev._embedded?.attractions ?? []).map((a) => a.name);
      const sport = detectSport(home, genre);
      const location = [venue?.name, venue?.city?.name, venue?.state?.stateCode].filter(Boolean).join(", ");
      return [{
        id: `tm_${ev.id}`,
        title: gameTitle(ev.name, home, away),
        isoDate: start.eventDate,
        timeTBD: start.timeTBD,
        location: location || "TBD",
        imageUrl: bestLandscape(ev.images),
        teams: matchupBadges(home, away),
        sport,
        tmUrl: ev.url,
        lowestPrice: ev.priceRanges?.[0]?.min,
      }];
    }).slice(0, 3);

    return NextResponse.json({ events, city });
  } catch {
    return NextResponse.json({ events: [], city });
  }
}
