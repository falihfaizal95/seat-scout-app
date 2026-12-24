"use client";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { NormalizedEvent } from "@/types/event";
import EventCard, { EventCardSkeleton } from "@/components/events/EventCard";

const SPORT_CONFIG: Record<string, { label: string; classification: string; color: string; emoji: string }> = {
  nba: { label: "NBA",  classification: "NBA", color: "#f97316", emoji: "🏀" },
  nfl: { label: "NFL",  classification: "NFL", color: "#22c55e", emoji: "🏈" },
  mlb: { label: "MLB",  classification: "MLB", color: "#ef4444", emoji: "⚾" },
  nhl: { label: "NHL",  classification: "NHL", color: "#38bdf8", emoji: "🏒" },
};

export default function SportPage() {
  const params = useParams();
  const slug = (params?.sport as string)?.toLowerCase() ?? "";
  const config = SPORT_CONFIG[slug];

  const league = config?.classification;

  const [result, setResult] = useState<{ league: string; events: NormalizedEvent[]; failed: boolean } | null>(null);

  useEffect(() => {
    if (!league) return;
    const ctrl = new AbortController();
    fetch(`/api/search?classificationName=${league}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json) => setResult({ league, events: json.events ?? [], failed: false }))
      .catch(() => { if (!ctrl.signal.aborted) setResult({ league, events: [], failed: true }); });
    return () => ctrl.abort();
  }, [league]);

  const loading = result?.league !== league;
  const events  = loading ? [] : result?.events ?? [];
  const error   = !loading && result?.failed ? "Couldn't load games. Please refresh the page." : null;

  if (!config) {
    return (
      <div style={{ background: "#0e0d18", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <h1 className="font-syne" style={{ fontSize: "2rem", fontWeight: 900, color: "#ffffff", marginBottom: "12px" }}>Sport Not Found</h1>
          <Link href="/" style={{ color: "#7c6cff", fontFamily: "var(--font-dm-sans),'DM Sans',sans-serif" }}>← Back to Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#0e0d18", minHeight: "100vh" }}>
      <div style={{ padding: "clamp(100px,13vw,150px) clamp(20px,5vw,48px) clamp(50px,7vw,70px)", textAlign: "center", position: "relative", overflow: "hidden" }}>
        <div aria-hidden style={{ position: "absolute", top: "60px", left: "50%", transform: "translateX(-50%)", width: "700px", height: "400px", background: `radial-gradient(ellipse at center, ${config.color}22 0%, transparent 70%)`, pointerEvents: "none" }} />
        <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: `${config.color}18`, border: `1px solid ${config.color}44`, borderRadius: "30px", padding: "6px 18px", marginBottom: "28px", fontSize: "0.8rem", fontWeight: 700, color: config.color, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: "var(--font-syne),'Syne',sans-serif", position: "relative", zIndex: 1 }}>
          {config.emoji} Upcoming Games
        </div>
        <h1 style={{ fontFamily: "var(--font-syne),'Syne',sans-serif", fontWeight: 900, fontSize: "clamp(80px,18vw,180px)", lineHeight: 0.9, letterSpacing: "-0.04em", color: "#ffffff", textTransform: "uppercase", position: "relative", zIndex: 1 }}>
          {config.label}
        </h1>
        <p style={{ marginTop: "20px", color: "#8b89a8", fontSize: "1rem", position: "relative", zIndex: 1, fontFamily: "var(--font-dm-sans),'DM Sans',sans-serif" }}>
          {loading ? "Loading upcoming events…" : error ? "" : `${events.length} upcoming event${events.length !== 1 ? "s" : ""} found`}
        </p>
      </div>

      <div style={{ maxWidth: "1300px", margin: "0 auto", padding: "0 clamp(16px,4vw,48px) 100px" }}>
        {loading && (
          <div className="sport-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: "16px" }}>
            {Array.from({ length: 8 }).map((_, i) => <EventCardSkeleton key={i} />)}
          </div>
        )}
        {error && <div style={{ textAlign: "center", padding: "80px 0" }}><p style={{ color: "#ef4444" }}>{error}</p></div>}
        {!loading && !error && events.length === 0 && (
          <div style={{ textAlign: "center", padding: "80px 0" }}>
            <div style={{ fontSize: "4rem", marginBottom: "20px" }}>{config.emoji}</div>
            <h3 className="font-syne" style={{ fontSize: "1.5rem", fontWeight: 900, color: "#ffffff", textTransform: "uppercase", marginBottom: "10px" }}>No Upcoming Events</h3>
            <p style={{ color: "#8b89a8", fontFamily: "var(--font-dm-sans),'DM Sans',sans-serif", maxWidth: "360px", margin: "0 auto", lineHeight: 1.7 }}>There are no {config.label} events available right now. Check back soon.</p>
            <Link href="/search" style={{ display: "inline-block", marginTop: "28px", padding: "12px 28px", background: "#7c6cff", color: "#ffffff", fontFamily: "var(--font-syne),'Syne',sans-serif", fontWeight: 700, fontSize: "0.92rem", borderRadius: "30px", textDecoration: "none" }}>Search Events</Link>
          </div>
        )}
        {!loading && events.length > 0 && (
          <div className="sport-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: "16px" }}>
            {events.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 1100px) { .sport-grid { grid-template-columns: repeat(3,minmax(0,1fr)) !important; } }
        @media (max-width: 800px)  { .sport-grid { grid-template-columns: repeat(2,minmax(0,1fr)) !important; } }
        @media (max-width: 480px)  { .sport-grid { grid-template-columns: minmax(0,1fr) !important; } }
      `}</style>
    </div>
  );
}
