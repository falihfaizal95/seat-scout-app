"use client";
import { useCallback, useEffect, useState } from "react";
import { MapPin, X } from "lucide-react";
import RefreshEventsButton from "@/components/ui/RefreshEventsButton";
import HomepageEventCard from "./HomepageEventCard";
import type { HomepageEvent } from "@/lib/upcomingEvents";

const LS_KEY = "seatscout_loc";
type Status = "idle" | "loading" | "done" | "denied" | "failed";

interface Props {
  initialEvents: HomepageEvent[];
}

export default function NearbyEventsSection({ initialEvents }: Props) {
  const [nearby, setNearby] = useState<{ events: HomepageEvent[]; city: string | null } | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [showModal, setShowModal] = useState(false);

  const locate = useCallback(() => {
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        localStorage.setItem(LS_KEY, "granted");
        setStatus("loading");
        try {
          const res = await fetch(`/api/events/nearby?lat=${coords.latitude.toFixed(2)}&lng=${coords.longitude.toFixed(2)}`);
          if (!res.ok) throw new Error(String(res.status));
          const json = await res.json();
          setNearby({ events: json.events ?? [], city: json.city ?? null });
          setStatus("done");
        } catch {
          setStatus("failed");
        }
      },
      (err) => {
        localStorage.removeItem(LS_KEY);
        // Only "permission denied" is a refusal; a timeout is worth trying again
        setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "failed");
      },
      { timeout: 10_000, maximumAge: 600_000 }
    );
  }, []);

  // Someone who said yes before doesn't have to click again
  useEffect(() => {
    if (navigator.geolocation && localStorage.getItem(LS_KEY) === "granted") locate();
  }, [locate]);

  useEffect(() => {
    if (!showModal) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setShowModal(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showModal]);

  const showingNearby = !!nearby?.events.length;
  const events = showingNearby ? nearby.events : initialEvents;
  const place = nearby?.city ?? "you";
  const message =
    status === "denied" ? "Location access is off, so here are popular games instead. You can turn it on in your browser settings."
    : status === "failed" ? "We couldn't find your location. Please try again."
    : status === "done" && !showingNearby ? `No games near ${place} in the next 30 days. Here are popular ones instead.`
    : null;

  return (
    <div>
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(6px)" }}
          onClick={() => setShowModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Find events near you"
            className="relative w-full max-w-sm rounded-[24px] p-8"
            style={{ background: "#13121f", border: "1px solid rgba(124,106,247,0.25)", boxShadow: "0 24px 64px rgba(0,0,0,0.5)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowModal(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-full p-1.5 text-[var(--text-3)] transition-colors hover:text-[var(--text-1)]"
            >
              <X size={16} />
            </button>

            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-[16px]" style={{ background: "rgba(124,106,247,0.15)", border: "1px solid rgba(124,106,247,0.3)" }}>
              <MapPin size={24} style={{ color: "#a99fff" }} />
            </div>

            <h2 className="font-syne mb-2 text-[20px] font-[800] text-[var(--text-1)]">
              Find events near you
            </h2>
            <p className="mb-6 text-[14px] leading-relaxed text-[var(--text-3)]">
              SeatScout will use your location to show upcoming games and events in your area. We only use your approximate area and never store it.
            </p>

            <button
              onClick={() => { setShowModal(false); if (navigator.geolocation) locate(); else setStatus("failed"); }}
              className="font-syne mb-3 flex w-full items-center justify-center gap-2 rounded-[12px] py-[14px] text-[15px] font-[700] text-white transition-all hover:opacity-90"
              style={{ background: "linear-gradient(135deg, #7c6cff 0%, #5b4fe8 100%)" }}
            >
              <MapPin size={15} /> Allow location access
            </button>
            <button
              onClick={() => setShowModal(false)}
              className="w-full rounded-[12px] py-[12px] text-[14px] font-[600] text-[var(--text-3)] transition-colors hover:text-[var(--text-1)]"
            >
              Not now
            </button>
          </div>
        </div>
      )}

      {!showingNearby && status !== "loading" && status !== "done" && (
        <div className="mb-10 flex justify-center">
          <button
            onClick={() => setShowModal(true)}
            className="font-syne inline-flex items-center gap-3 rounded-[14px] bg-[var(--brand)] px-8 py-4 text-[15px] font-[700] text-white transition-all hover:bg-[var(--brand-light)] hover:shadow-[0_8px_24px_rgba(124,106,247,0.35)]"
          >
            📍 See events near your location
          </button>
        </div>
      )}

      {message && (
        <p role="status" className="mb-6 text-center text-[13px] text-[var(--text-2)]">{message}</p>
      )}

      {showingNearby && (
        <p className="mb-6 text-center text-[14px] text-[var(--text-2)]">
          Showing games near <span className="font-[700] text-[var(--text-1)]">{place}</span>
        </p>
      )}

      {status === "loading" ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[420px] rounded-[20px] border border-[var(--card-border)] bg-[var(--card)] shimmer" />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {events.map((event) => (
            <HomepageEventCard key={event.id} event={event} />
          ))}
        </div>
      )}

      {!events.length && status !== "loading" && (
        <p className="text-center text-[14px] text-[var(--text-2)]">We couldn&apos;t load games right now. Try searching instead.</p>
      )}

      {!showingNearby && status !== "loading" && (
        <div className="mb-6 mt-10 text-center md:mb-10 md:mt-[60px]">
          <RefreshEventsButton />
        </div>
      )}
    </div>
  );
}
