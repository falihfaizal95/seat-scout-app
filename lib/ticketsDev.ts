/**
 * Live prices from tickets.dev: one request ("capture") returns every listing
 * for one event on one marketplace, and costs one capture from the plan.
 *
 * Off unless TICKETS_DEV_KEY is set. Three things keep this honest and cheap:
 *  - An event is only used if its date and its teams (or headliner and city) match.
 *  - Results are shared between visitors for CACHE_SECONDS.
 *  - No new captures once TICKETS_DEV_DAILY_CAP is reached for the day.
 *
 * tickets.dev keeps every capture and reading them back is free, so past
 * captures are also our price history.
 */
import { unstable_cache } from "next/cache";
import type { Platform, TicketListing } from "@/types/ticket";
import type { PricePoint } from "./priceOutlook";

const BASE = process.env.TICKETS_DEV_BASE_URL || "https://api.tickets.dev";
const KEY = process.env.TICKETS_DEV_KEY || "";
const DAILY_CAP = Number(process.env.TICKETS_DEV_DAILY_CAP) || 30;

/** tk_test_ keys return made-up sample data, which must never reach the live site. */
export const isSampleKey = KEY.startsWith("tk_test");
export const ticketsDevEnabled = !!KEY && !(isSampleKey && process.env.VERCEL_ENV === "production");

const CACHE_SECONDS = 6 * 3600;
const COMPARE: Platform[] = ["stubhub", "seatgeek", "vividseats", "tickpick", "ticketmaster"];
/** History follows one marketplace, so price moves aren't just differences between sites. */
const TRACK: Platform = "stubhub";
const LISTINGS_PER_SITE = 12;
const DAY = 86_400_000;

export interface EventQuery { name: string; date: string; location?: string }

interface TDSource { marketplace: string; eventId: string; url: string }
/** What we need to know about another site's event to tell if it's the same one. */
export interface MatchableEvent {
  name: string;
  eventDateUtc: string | null;
  venue?: { name?: string; city?: string | null };
  performers?: { name?: string }[];
}
interface TDEvent extends MatchableEvent { sources?: TDSource[] }
interface TDListing {
  listingId: string; section?: string; row?: string; quantity?: number;
  sellableQuantities?: string; totalPrice?: number; listingNotes?: string; group?: string;
}
interface TDSnapshot { capturedAt: string; currency: string; eventDateUtc?: string; listings?: TDListing[] }
interface TDCapture { requestId: string; status: string; source: string | null; url: string | null; eventId: string | null; completedAt: string }

async function td<T>(path: string, params: Record<string, string> = {}, timeoutMs = 15_000): Promise<T> {
  const url = new URL(`${BASE}/v1/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { "x-api-key": KEY }, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(`tickets.dev ${path}: ${res.status} ${body?.error?.code ?? ""}`);
  }
  return res.json();
}

// ── Matching our event to theirs ─────────────────────────────────────────────

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** The names that must all appear in a matching event, and what to search for. */
export function parseName(name: string) {
  const clean = name.replace(/^(nba|nhl|mlb|nfl|mls)[^:]*:\s*/i, "").replace(/\s*game\s+\d+\s*$/i, "");
  const sides = clean.split(/\s+(?:at|vs?\.?|@)\s+/i);
  if (sides.length === 2) {
    return { isGame: true, search: sides[1], must: sides.map((s) => norm(s).split(" ").pop() ?? "") };
  }
  const headliner = clean.split(/\s+(?:-|–|with|w\/|featuring|feat\.?)\s+|\s*[(:]/i)[0];
  return { isGame: false, search: headliner, must: [norm(headliner)] };
}

export function pickEvent<T extends MatchableEvent>(events: T[], q: EventQuery): T | null {
  const { isGame, must } = parseName(q.name);
  const when = new Date(q.date).getTime();
  if (Number.isNaN(when) || must.some((m) => !m)) return null;
  const place = norm(q.location ?? "");
  const gap = (e: T) => Math.abs(new Date(e.eventDateUtc ?? NaN).getTime() - when);
  return events
    .filter((e) => {
      if (!(gap(e) <= DAY / 2)) return false;
      const text = ` ${norm([e.name, ...(e.performers ?? []).map((p) => p.name ?? "")].join(" "))} `;
      if (!must.every((m) => text.includes(` ${m} `))) return false;
      if (isGame) return true;
      // The same show can play two cities on one night
      const city = norm(e.venue?.city ?? ""), venue = norm(e.venue?.name ?? "");
      return !!place && ((!!city && place.includes(city)) || (!!venue && place.includes(venue)));
    })
    .sort((a, b) => gap(a) - gap(b))[0] ?? null;
}

const findSources = unstable_cache(
  async (name: string, date: string, location: string): Promise<TDSource[]> => {
    const t = new Date(date).getTime();
    const data = await td<{ events?: TDEvent[] }>("events", {
      query: parseName(name).search,
      from: new Date(t - DAY).toISOString(),
      to: new Date(t + DAY).toISOString(),
      pageSize: "25",
    });
    return pickEvent(data.events ?? [], { name, date, location })?.sources ?? [];
  },
  ["td-sources-v1"],
  { revalidate: 86_400 }
);

async function sourcesFor(q: EventQuery): Promise<TDSource[]> {
  if (!ticketsDevEnabled || !q.name || Number.isNaN(new Date(q.date).getTime())) return [];
  return findSources(q.name, q.date, q.location ?? "");
}

// ── Captures ─────────────────────────────────────────────────────────────────

/** Listings a pair can actually buy, priced per ticket with fees, cheapest first. */
function usable(snap: TDSnapshot): TDListing[] {
  if (snap.currency !== "USD") return [];
  return (snap.listings ?? [])
    .filter((l) => (l.totalPrice ?? 0) > 0 && !/parking/i.test(`${l.section} ${l.group} ${l.listingNotes}`))
    .filter((l) => (l.sellableQuantities ? l.sellableQuantities.split(",").map((n) => n.trim()).includes("2") : (l.quantity ?? 0) >= 2))
    .sort((a, b) => a.totalPrice! - b.totalPrice!);
}

async function capturesLeftToday(): Promise<number> {
  const from = new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString();
  let used = 0;
  let cursor: string | null = null;
  do {
    const page: { captures: TDCapture[]; next: string | null } =
      await td("history/captures", { status: "success", from, pageSize: "100", ...(cursor ? { cursor } : {}) });
    used += page.captures.length;
    cursor = page.next;
  } while (cursor && used < DAILY_CAP);
  return Math.max(0, DAILY_CAP - used);
}

interface SiteResult { platform: Platform; url: string; capturedAt: string; count: number; sum: number; cheapest: TDListing[] }

const compareSites = unstable_cache(
  async (sources: TDSource[]): Promise<SiteResult[]> => {
    const left = await capturesLeftToday();
    const targets = COMPARE.flatMap((p) => sources.find((s) => s.marketplace === p) ?? []).slice(0, left);
    if (!targets.length) throw new Error("tickets.dev: daily cap reached or no supported site");
    const done = await Promise.allSettled(
      targets.map(async (s): Promise<SiteResult> => {
        const snap = await td<TDSnapshot>(`capture/${s.marketplace}`, { url: s.url }, 50_000);
        const list = usable(snap);
        return {
          platform: s.marketplace as Platform, url: s.url, capturedAt: snap.capturedAt,
          count: list.length, sum: list.reduce((n, l) => n + l.totalPrice!, 0), cheapest: list.slice(0, LISTINGS_PER_SITE),
        };
      })
    );
    for (const r of done) if (r.status === "rejected") console.warn("[tickets.dev]", String(r.reason));
    const ok = done.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (!ok.length) throw new Error("tickets.dev: every capture failed"); // thrown so it isn't cached
    return ok;
  },
  ["td-compare-v1"],
  { revalidate: CACHE_SECONDS }
);

export interface LivePrices {
  listings: TicketListing[];
  averagePrice: number | null;
  /** This event's page on every marketplace that lists it. */
  urls: Partial<Record<string, string>>;
  checkedAt: string | null;
}

export async function livePrices(eventId: string, q: EventQuery): Promise<LivePrices | null> {
  try {
    const sources = await sourcesFor(q);
    if (!sources.length) return null;
    const urls = Object.fromEntries(sources.map((s) => [s.marketplace, s.url]));
    let sites: SiteResult[] = [];
    if (new Date(q.date).getTime() > Date.now()) {
      sites = await compareSites(sources).catch((err) => { console.warn("[tickets.dev]", String(err)); return []; });
    }
    const count = sites.reduce((n, s) => n + s.count, 0);
    return {
      urls,
      checkedAt: sites.map((s) => s.capturedAt).sort()[0] ?? null,
      averagePrice: count ? Math.round((sites.reduce((n, s) => n + s.sum, 0) / count) * 100) / 100 : null,
      listings: sites.flatMap((s) =>
        s.cheapest.map((l) => ({
          id: `td_${s.platform}_${l.listingId}`,
          platform: s.platform,
          eventId,
          externalEventId: l.listingId,
          section: l.section || l.group || "General",
          row: l.row && !/^row$/i.test(l.row) ? l.row : null,
          quantity: l.quantity ?? 2,
          pricePerTicket: l.totalPrice!,
          totalPrice: l.totalPrice! * 2,
          currency: "USD",
          buyUrl: s.url,
          listingFetchedAt: new Date(s.capturedAt),
          isVerified: true,
          isMock: isSampleKey,
        }))
      ),
    };
  } catch (err) {
    console.warn("[tickets.dev]", String(err));
    return null;
  }
}

// ── History ──────────────────────────────────────────────────────────────────

/** A past capture never changes, so its lowest price is cached for good. */
const pastLowest = unstable_cache(
  async (requestId: string): Promise<{ at: string; price: number | null; eventDate: string | null }> => {
    const c = await td<{ completedAt: string; snapshot: TDSnapshot | null }>(`history/captures/${requestId}`);
    return {
      at: c.completedAt,
      price: c.snapshot ? usable(c.snapshot)[0]?.totalPrice ?? null : null,
      eventDate: c.snapshot?.eventDateUtc ?? null,
    };
  },
  ["td-past-v1"],
  { revalidate: false }
);

const captureList = unstable_cache(
  async (eventId: string) =>
    (await td<{ captures: TDCapture[] }>("history/captures", { status: "success", source: TRACK, eventId, pageSize: "100" })).captures,
  ["td-list-v1"],
  { revalidate: 3600 }
);

/** One lowest price per day for this event, oldest first. */
export async function priceHistory(q: EventQuery): Promise<PricePoint[]> {
  const source = (await sourcesFor(q)).find((s) => s.marketplace === TRACK);
  if (!source) return [];
  const perDay = new Map<string, TDCapture>();
  for (const c of await captureList(source.eventId)) {
    const day = c.completedAt.slice(0, 10);
    if (!perDay.has(day)) perDay.set(day, c); // newest first, so this is the day's last
  }
  const points = await Promise.all([...perDay.values()].slice(0, 45).map((c) => pastLowest(c.requestId)));
  return points
    .flatMap((p) => (p.price ? [{ at: p.at, price: p.price }] : []))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Daily job: re-check upcoming events people have looked at, so their history
 * keeps growing. Uses at most half the daily cap; longest-tracked events first.
 */
export async function trackPrices(): Promise<{ tracked: number; failed: number; skipped: number }> {
  if (!ticketsDevEnabled) return { tracked: 0, failed: 0, skipped: 0 };
  const from = new Date(Date.now() - 3 * DAY).toISOString();
  const seen = new Map<string, { latest: TDCapture; days: number }>();
  let cursor: string | null = null;
  for (let page = 0; page < 10; page++) {
    const res: { captures: TDCapture[]; next: string | null } =
      await td("history/captures", { status: "success", source: TRACK, from, pageSize: "100", ...(cursor ? { cursor } : {}) });
    for (const c of res.captures) {
      if (!c.eventId || !c.url) continue;
      const s = seen.get(c.eventId);
      if (s) s.days++; else seen.set(c.eventId, { latest: c, days: 1 });
    }
    if (!(cursor = res.next)) break;
  }

  const budget = Math.min(Math.ceil(DAILY_CAP / 2), await capturesLeftToday());
  const due: TDCapture[] = [];
  let skipped = 0;
  for (const { latest } of [...seen.values()].sort((a, b) => b.days - a.days)) {
    const { eventDate } = await pastLowest(latest.requestId);
    if (!eventDate || new Date(eventDate).getTime() < Date.now()) continue;
    if (due.length < budget) due.push(latest); else skipped++;
  }
  const done = await Promise.allSettled(due.map((c) => td(`capture/${TRACK}`, { url: c.url! }, 50_000)));
  const failed = done.filter((r) => r.status === "rejected").length;
  return { tracked: done.length - failed, failed, skipped };
}
