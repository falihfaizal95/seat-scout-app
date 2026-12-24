"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { NormalizedEvent } from "@/types/event";
import EventCard, { EventCardSkeleton } from "@/components/events/EventCard";
import { matchProTeams } from "@/lib/proTeams";

const POPULAR = ["Lakers", "Yankees", "Cowboys", "Warriors"];

const FILTERS = [
  { id: "all",  label: "All" },
  { id: "home", label: "Home Games" },
  { id: "away", label: "Away Games" },
  { id: "soon", label: "Next 7 Days" },
];

function applyFilter(events: NormalizedEvent[], filter: string, query: string): NormalizedEvent[] {
  // "mavs" has to match "Dallas Mavericks", so compare full team names when we know them
  const names = matchProTeams(query).map((t) => t.name.toLowerCase());
  if (!names.length) names.push(query.toLowerCase());
  const isTeam = (team?: string) => names.some((n) => team?.toLowerCase().includes(n));
  const now = new Date();
  const in7 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  return events.filter((e) => {
    if (filter === "home") return isTeam(e.homeTeam);
    if (filter === "away") return isTeam(e.awayTeam);
    if (filter === "soon") {
      const d = new Date(e.eventDate);
      return d >= now && d <= in7;
    }
    return true;
  });
}

function SearchContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  // The address bar is the source of truth, so Back, Forward and shared links all work
  const q = searchParams.get("q")?.trim() ?? "";

  const [input,   setInput]   = useState(q);
  const [shownQ,  setShownQ]  = useState(q);
  const [filter,  setFilter]  = useState("all");
  const [attempt, setAttempt] = useState(0);
  const [result,  setResult]  = useState<{ key: string; events: NormalizedEvent[]; failed: boolean } | null>(null);

  if (q !== shownQ) {
    setShownQ(q);
    setInput(q);
    setFilter("all");
  }

  const key = `${attempt}|${q}`;
  useEffect(() => {
    if (!q) return;
    const ctrl = new AbortController();
    // Pro-team nicknames ("hawks") go to the exact-team search so college and
    // minor-league teams with the same nickname don't crowd out the pro team.
    const endpoint = matchProTeams(q).length ? "/api/search" : "/api/events/search";
    fetch(`${endpoint}?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json: { data?: NormalizedEvent[]; events?: NormalizedEvent[] }) =>
        setResult({ key, events: json.data ?? json.events ?? [], failed: false }))
      .catch(() => { if (!ctrl.signal.aborted) setResult({ key, events: [], failed: true }); });
    return () => ctrl.abort();
  }, [q, key]);

  const search = (text: string) => {
    const next = text.trim();
    if (!next) return;
    if (next === q) setAttempt((n) => n + 1);
    else router.push(`/search?q=${encodeURIComponent(next)}`, { scroll: false });
  };

  const searched = !!q;
  const current  = result?.key === key ? result : null;
  const loading  = searched && !current;
  const failed   = !!current?.failed;
  const events   = current?.events ?? [];
  const filtered = applyFilter(events, filter, q);
  // Home and away only mean something when the search is for a team
  const filters  = FILTERS.filter((f) =>
    (f.id !== "home" && f.id !== "away") || applyFilter(events, f.id, q).length > 0);

  return (
    <div style={{ background: "#0e0d18", minHeight: "100vh" }}>

      {/* Search bar area */}
      <div style={{ paddingTop: "100px", paddingBottom: 0, paddingLeft: "clamp(16px, 4vw, 48px)", paddingRight: "clamp(16px, 4vw, 48px)", maxWidth: "1300px", margin: "0 auto" }}>
        <form onSubmit={(e) => { e.preventDefault(); search(input); }}>
          <div
            style={{ display: "flex", alignItems: "center", background: "#1a1830", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px", overflow: "hidden", transition: "border-color 0.2s, box-shadow 0.2s" }}
            onFocusCapture={(e) => { (e.currentTarget as HTMLDivElement).style.borderColor = "rgba(124,108,255,0.5)"; (e.currentTarget as HTMLDivElement).style.boxShadow = "0 0 0 3px rgba(124,108,255,0.12)"; }}
            onBlurCapture={(e) => { (e.currentTarget as HTMLDivElement).style.borderColor = "rgba(255,255,255,0.1)"; (e.currentTarget as HTMLDivElement).style.boxShadow = "none"; }}
          >
            <span className="search-icon" style={{ padding: "0 20px 0 24px", color: "#7b799a", flexShrink: 0 }}>
              <Search size={20} />
            </span>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Search teams, artists or events"
              placeholder="Search teams, artists, events…"
              className="search-input"
              style={{ flex: 1, minWidth: 0, background: "none", border: "none", outline: "none", color: "#ffffff", fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif", fontSize: "1.1rem", padding: "22px 0", caretColor: "#7c6cff" }}
            />
            <button
              type="submit"
              className="search-btn"
              style={{ margin: "8px", padding: "16px 32px", background: "#7c6cff", color: "#ffffff", fontFamily: "var(--font-syne), 'Syne', sans-serif", fontWeight: 700, fontSize: "1rem", border: "none", borderRadius: "10px", cursor: "pointer", whiteSpace: "nowrap", letterSpacing: "0.02em", transition: "background 0.2s" }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = "#6a5ae0")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = "#7c6cff")}
            >
              <span className="search-btn-long">Search Deals →</span><span className="search-btn-short">Search</span>
            </button>
          </div>
        </form>

        {/* Popular tags */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "16px", flexWrap: "wrap" }}>
          <span style={{ color: "#7b799a", fontSize: "0.85rem", fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif" }}>Popular:</span>
          {POPULAR.map((tag) => (
            <button
              key={tag}
              onClick={() => search(tag)}
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", color: "#e8e6ff", fontSize: "0.82rem", fontWeight: 500, padding: "5px 14px", borderRadius: "20px", cursor: "pointer", fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif", transition: "background 0.2s" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.13)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.07)"; }}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div style={{ maxWidth: "1300px", margin: "0 auto", padding: "40px clamp(16px, 4vw, 48px) 100px", animation: "fadeUp 0.5s ease both" }}>

        {searched && !loading && !failed && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", marginBottom: "28px", flexWrap: "wrap" }}>
            <p style={{ fontSize: "0.95rem", color: "#7b799a", fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif" }}>
              <strong style={{ color: "#ffffff", fontWeight: 600 }}>{filtered.length} event{filtered.length === 1 ? "" : "s"}</strong> for &ldquo;{q}&rdquo;
            </p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {filters.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  style={{
                    background: filter === f.id ? "rgba(124,108,255,0.15)" : "rgba(255,255,255,0.06)",
                    border: `1px solid ${filter === f.id ? "rgba(124,108,255,0.4)" : "rgba(255,255,255,0.1)"}`,
                    color: filter === f.id ? "#a99fff" : "#7b799a",
                    fontSize: "0.8rem",
                    fontWeight: 500,
                    padding: "6px 14px",
                    borderRadius: "20px",
                    cursor: "pointer",
                    fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif",
                    transition: "all 0.2s",
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="search-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "16px" }}>
            {Array.from({ length: 8 }).map((_, i) => <EventCardSkeleton key={i} />)}
          </div>
        )}

        {failed && (
          <div style={{ textAlign: "center", padding: "80px 0" }}>
            <p style={{ color: "#ef4444", fontWeight: 600 }}>Search failed. Please try again.</p>
          </div>
        )}

        {!loading && searched && !failed && filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "80px 0" }}>
            <div style={{ fontSize: "4rem", marginBottom: "16px" }}>🔍</div>
            <h3 className="font-syne" style={{ fontSize: "1.3rem", fontWeight: 800, color: "#ffffff", marginBottom: "8px" }}>No events found</h3>
            <p style={{ color: "#7b799a", fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif" }}>
              Try a different search or filter.
            </p>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="search-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "16px", alignItems: "stretch" }}>
            {filtered.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}

        {!searched && !loading && (
          <div style={{ textAlign: "center", padding: "100px 0" }}>
            <div style={{ fontSize: "4.5rem", marginBottom: "20px" }}>🏙️</div>
            <h3 className="font-syne" style={{ fontSize: "1.6rem", fontWeight: 800, color: "#ffffff", marginBottom: "10px" }}>Search any event</h3>
            <p style={{ color: "#7b799a", fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif", maxWidth: "400px", margin: "0 auto" }}>
              Search for sports, concerts, theater, comedy, and more.
            </p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @media (max-width: 1100px) { .search-grid { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; } }
        @media (max-width: 800px)  { .search-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } }
        @media (max-width: 520px)  { .search-grid { grid-template-columns: minmax(0, 1fr) !important; } }
        .search-btn-short { display: none; }
        @media (max-width: 520px) {
          .search-icon  { padding: 0 8px 0 16px !important; }
          .search-input { font-size: 16px !important; padding: 16px 0 !important; }
          .search-btn   { margin: 6px !important; padding: 12px 16px !important; }
          .search-btn-long { display: none; }
          .search-btn-short { display: inline; }
        }
      `}</style>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div style={{ background: "#0e0d18", minHeight: "100vh", paddingTop: "120px", paddingLeft: "48px", paddingRight: "48px" }}>
        <div style={{ maxWidth: "1300px", margin: "0 auto" }}>
          <div style={{ height: "72px", background: "rgba(255,255,255,0.05)", borderRadius: "16px", marginBottom: "40px" }} />
          <div className="search-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "16px" }}>
            {Array.from({ length: 8 }).map((_, i) => <EventCardSkeleton key={i} />)}
          </div>
        </div>
      </div>
    }>
      <SearchContent />
    </Suspense>
  );
}
