import { cache, Suspense } from "react";
import type { Metadata } from "next";
import { parseEventId } from "@/lib/utils";
import { gameTitle, tmStart } from "@/lib/tmEvent";
import EventPageClient, { type EventDetails } from "./EventPageClient";

const fetchDetails = cache(async (eventId: string): Promise<EventDetails> => {
  const { source, externalId } = parseEventId(eventId);
  if (source !== "tm" || !process.env.TICKETMASTER_API_KEY) return {};
  try {
    const res = await fetch(
      `https://app.ticketmaster.com/discovery/v2/events/${encodeURIComponent(externalId)}.json?apikey=${process.env.TICKETMASTER_API_KEY}`,
      { next: { revalidate: 300 }, signal: AbortSignal.timeout(6_000) }
    );
    if (!res.ok) return {};
    const e = await res.json();
    const [home, away] = (e._embedded?.attractions ?? []).map((a: { name: string }) => a.name);
    const venue = e._embedded?.venues?.[0];
    const start = tmStart(e.dates?.start ?? {});
    return {
      title: gameTitle(e.name, home, away),
      date: start?.eventDate,
      timeTBD: start?.timeTBD,
      location: [venue?.name, venue?.city?.name].filter(Boolean).join(", "),
      tmUrl: e.url,
    };
  } catch {
    return {};
  }
});

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const decode = (id: string) => { try { return decodeURIComponent(id); } catch { return id; } };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { title } = await searchParams;
  const name = (typeof title === "string" && title) || (await fetchDetails(decode((await params).id))).title;
  return name ? { title: `${name.slice(0, 120)} tickets | SeatScout` } : {};
}

export default async function EventPage({ params }: Props) {
  const details = await fetchDetails(decode((await params).id));
  return (
    <Suspense fallback={<div className="min-h-screen" style={{ background: "#0e0d18" }} />}>
      <EventPageClient details={details} />
    </Suspense>
  );
}
