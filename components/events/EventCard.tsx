"use client";
import { Calendar, MapPin, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { NormalizedEvent } from "@/types/event";
import EventImage from "@/components/events/EventImage";
import { matchupBadges } from "@/lib/teamLogos";
import { formatEventDate } from "@/lib/eventDate";

function segmentDotColor(segment?: string): string {
  switch (segment) {
    case "Music":          return "#3b82f6";
    case "Arts & Theatre": return "#eab308";
    case "Comedy":         return "#f97316";
    default:               return "#ef4444";
  }
}

export default function EventCard({ event }: { event: NormalizedEvent }) {
  const label = event.sport || event.segment || "Event";
  const dotColor = segmentDotColor(event.segment);
  // The event page needs these to find the same event on other sites
  const details = new URLSearchParams({
    title: event.name,
    date: event.eventDate,
    location: [event.venue, event.city].filter(Boolean).join(", "),
    sport: event.sport ?? "",
    ...(event.timeTBD ? { tbd: "1" } : {}),
    ...(event.imageUrl ? { image: event.imageUrl } : {}),
  });
  const hasTeams = event.homeTeam && event.awayTeam;

  const when = formatEventDate(event.eventDate, event.timeTBD);

  return (
    <Link href={`/event/${encodeURIComponent(event.id)}?${details}`} className="group search-card-link">
      <div
        className="search-card-inner"
        onMouseEnter={(e) => {
          const el = e.currentTarget as HTMLDivElement;
          el.style.borderColor = "rgba(255,255,255,0.16)";
          el.style.transform = "translateY(-3px)";
          el.style.boxShadow = "0 12px 36px rgba(0,0,0,0.45)";
        }}
        onMouseLeave={(e) => {
          const el = e.currentTarget as HTMLDivElement;
          el.style.borderColor = "rgba(255,255,255,0.07)";
          el.style.transform = "translateY(0)";
          el.style.boxShadow = "none";
        }}
      >
        {/* Banner */}
        <div style={{ width: "100%", aspectRatio: "16/9", position: "relative", overflow: "hidden", background: "#1a1830", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <EventImage src={event.imageUrl} alt={event.name} teams={matchupBadges(event.homeTeam, event.awayTeam)} emoji="🎟️" accent="#7c6cff" />
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 30% 40%, rgba(255,255,255,0.04) 0%, transparent 60%)" }} />
          <div style={{ position: "absolute", top: "10px", left: "10px", display: "flex", alignItems: "center", gap: "5px", background: "rgba(0,0,0,0.55)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "4px 9px", fontSize: "0.7rem", fontWeight: 600, color: "#ffffff", letterSpacing: "0.03em" }}>
            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
            {label}
          </div>
          {!!event.lowestPrice && (
            <div style={{ position: "absolute", bottom: "10px", right: "10px", background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: "6px", padding: "3px 9px", fontSize: "0.75rem", fontWeight: 700, color: "#22c55e" }}>
              From ${Math.round(event.lowestPrice)}
            </div>
          )}
        </div>

        {/* Body */}
        <div style={{ padding: "14px 16px 16px", display: "flex", flexDirection: "column", flex: 1 }}>
          {hasTeams ? (
            <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginBottom: "8px", flexWrap: "wrap" }}>
              {/* Away team first, matching the logo order (away @ home) */}
              <span className="font-syne" style={{ fontWeight: 800, fontSize: "1rem", color: "#ffffff", lineHeight: 1.1 }}>{event.awayTeam}</span>
              <span style={{ fontSize: "0.7rem", fontWeight: 600, color: "#7b799a", letterSpacing: "0.08em", textTransform: "uppercase" }}>at</span>
              <span className="font-syne" style={{ fontWeight: 800, fontSize: "1rem", color: "#ffffff", lineHeight: 1.1 }}>{event.homeTeam}</span>
            </div>
          ) : (
            <h3 className="font-syne" style={{ fontWeight: 800, fontSize: "1rem", color: "#ffffff", marginBottom: "8px", lineHeight: 1.2, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {event.name}
            </h3>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginBottom: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "#7b799a" }}>
              <Calendar size={12} style={{ opacity: 0.6, flexShrink: 0 }} />
              {when ? `${when.date} · ${when.time}` : "Date TBD"}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "#7b799a" }}>
              <MapPin size={12} style={{ opacity: 0.6, flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{event.venue}{event.city ? `, ${event.city}` : ""}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
            <span style={{ fontSize: "0.78rem", color: "#7b799a" }}>{event.source === "seatgeek" ? "SeatGeek" : "Ticketmaster"}</span>
            <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#a99fff", display: "flex", alignItems: "center", gap: "4px", transition: "gap 0.2s" }}>
              View Deals <ArrowRight size={13} />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function EventCardSkeleton() {
  return (
    <div style={{ background: "#13121f", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "14px", overflow: "hidden" }}>
      <div style={{ width: "100%", aspectRatio: "16/9", background: "rgba(255,255,255,0.05)" }} />
      <div style={{ padding: "14px 16px 16px" }}>
        <div style={{ height: "16px", background: "rgba(255,255,255,0.06)", borderRadius: "4px", marginBottom: "8px", width: "80%" }} />
        <div style={{ height: "12px", background: "rgba(255,255,255,0.04)", borderRadius: "4px", marginBottom: "6px", width: "60%" }} />
        <div style={{ height: "12px", background: "rgba(255,255,255,0.04)", borderRadius: "4px", width: "70%" }} />
      </div>
    </div>
  );
}
