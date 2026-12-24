"use client";
import Link from "next/link";
import { Heart } from "lucide-react";
import HomepageEventCard from "./HomepageEventCard";
import LocalEventDate from "@/components/ui/LocalEventDate";
import { toggleSaved, useSavedEvents, type SavedEvent } from "@/lib/savedEvents";

/** Soonest first, with anything that started over 6 hours ago split off. */
function split(events: SavedEvent[]) {
  const cutoff = Date.now() - 6 * 3_600_000;
  const at = (e: SavedEvent) => new Date(e.isoDate).getTime();
  const sorted = [...events].sort((a, b) => at(a) - at(b));
  return { upcoming: sorted.filter((e) => !(at(e) < cutoff)), past: sorted.filter((e) => at(e) < cutoff).reverse() };
}

export default function SavedEventsList() {
  const events = useSavedEvents();
  if (!events) return <div className="h-[420px] rounded-[20px] border border-[var(--card-border)] bg-[var(--card)] shimmer" />;

  const { upcoming, past } = split(events);
  return (
    <>
      {!upcoming.length && (
        <div className="rounded-[20px] border border-dashed border-white/10 px-6 py-16 text-center">
          <Heart size={32} className="mx-auto mb-4 text-[#8b89a8]" aria-hidden />
          <p className="font-syne text-[18px] font-[800] text-white">
            {past.length ? "Nothing coming up" : "No saved events yet"}
          </p>
          <p className="mt-2 text-[14px] text-[#8b89a8]">Tap the heart on any event to keep it here.</p>
          <Link href="/search" className="font-syne mt-6 inline-flex min-h-[44px] items-center rounded-[12px] bg-[#7c6cff] px-6 text-[14px] font-[700] text-white hover:opacity-90">
            Find events
          </Link>
        </div>
      )}

      {!!upcoming.length && (
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {upcoming.map((event) => <HomepageEventCard key={event.id} event={event} />)}
        </div>
      )}

      {!!past.length && (
        <section className="mt-14">
          <h2 className="font-syne mb-4 text-[18px] font-[800] text-white">Already happened</h2>
          <ul className="flex flex-col gap-2">
            {past.map((event) => (
              <li key={event.id} className="flex items-center justify-between gap-4 rounded-[14px] border border-white/[0.07] px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-[600] text-white">{event.title}</p>
                  <p className="text-[12px] text-[#8b89a8]"><LocalEventDate isoDate={event.isoDate} timeTBD={event.timeTBD} /></p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSaved(event)}
                  aria-label={`Remove ${event.title}`}
                  className="min-h-[44px] shrink-0 px-2 text-[13px] font-[600] text-[#a99fff] hover:text-white"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
