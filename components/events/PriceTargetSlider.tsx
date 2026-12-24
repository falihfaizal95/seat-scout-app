"use client";
import { useEffect, useMemo, useState } from "react";
import { chanceOfReaching, recommendedTarget } from "@/lib/priceOutlook";

interface Outlook { daysRecorded: number; daysNeeded: number; dailyMove: number | null }

interface Props {
  /** Today's lowest real price */
  currentPrice: number;
  eventName: string;
  date: string;
  location: string;
}

const FONT_BODY = "var(--font-dm-sans), 'DM Sans', sans-serif";
const MUTED = "#8b89a8";

/** Rounded to 5%: the estimate isn't precise enough to show more. */
function chanceLabel(chance: number): string {
  if (chance < 0.05) return "Under 5%";
  if (chance > 0.95) return "Over 95%";
  return `About ${Math.round(chance * 20) * 5}%`;
}

export default function PriceTargetSlider({ currentPrice, eventName, date, location }: Props) {
  const [outlook, setOutlook] = useState<Outlook | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/price-outlook?${new URLSearchParams({ name: eventName, date, location })}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => { if (!cancelled) setOutlook(j.data); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [eventName, date, location]);

  const max = Math.ceil(currentPrice);
  const min = Math.max(1, Math.floor(currentPrice / 2));
  const daysLeft = (new Date(date).getTime() - now) / 86_400_000;
  const move = outlook?.dailyMove ?? null;
  const recommended = useMemo(
    () => (move ? recommendedTarget(currentPrice, move, daysLeft, min) : null),
    [move, currentPrice, daysLeft, min]
  );

  // Nothing useful to wait for
  if (!(daysLeft > 0) || max - min < 2) return null;

  const target = picked ?? recommended ?? Math.round(currentPrice * 0.9);
  const saving = Math.max(0, currentPrice - target);
  const chance = move != null ? chanceOfReaching(target, currentPrice, move, daysLeft) : null;
  const at = (price: number) => `${((price - min) / (max - min)) * 100}%`;

  return (
    <section aria-label="Target price" style={{ background: "#13121f", border: "1px solid rgba(124,108,255,0.25)", borderRadius: "16px", padding: "22px", fontFamily: FONT_BODY }}>
      <h2 className="font-syne" style={{ fontWeight: 800, fontSize: "1rem", color: "#fff" }}>Should you wait for a lower price?</h2>
      <p style={{ fontSize: "0.82rem", color: MUTED, marginTop: "4px" }}>
        Slide to a price you&apos;d be happy with. The lowest right now is ${Math.round(currentPrice)}.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px", margin: "20px 0 18px" }}>
        {[
          { label: "Your target", value: `$${target}`, color: "#fff" },
          { label: "You'd save", value: `$${Math.round(saving)}`, color: "#22c55e" },
          { label: "Chance", value: chance != null ? chanceLabel(chance) : "—", color: "#a99fff" },
        ].map((s) => (
          <div key={s.label}>
            <div style={{ fontSize: "0.75rem", color: MUTED }}>{s.label}</div>
            <div className="font-syne" style={{ fontWeight: 800, fontSize: "clamp(1rem, 4vw, 1.4rem)", color: s.color, marginTop: "4px" }}>{s.value}</div>
          </div>
        ))}
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={target}
        onChange={(e) => setPicked(Number(e.target.value))}
        aria-label="Target price per ticket"
        aria-valuetext={`$${target}${chance != null ? `, ${chanceLabel(chance)} chance` : ""}`}
        style={{ width: "100%", height: "28px", margin: 0, accentColor: "#7c6cff", cursor: "pointer" }}
      />
      {recommended != null && (
        <div style={{ position: "relative", height: "26px", margin: "0 8px" }}>
          <button
            type="button"
            onClick={() => setPicked(recommended)}
            style={{ position: "absolute", left: `clamp(70px, ${at(recommended)}, calc(100% - 70px))`, transform: "translateX(-50%)", background: "none", border: "none", color: "#22c55e", fontSize: "0.78rem", fontWeight: 700, whiteSpace: "nowrap", cursor: "pointer", padding: "4px" }}
          >
            ▲ Best balance: ${recommended}
          </button>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", color: MUTED }}>
        <span>Bigger savings</span>
        <span>Better odds</span>
      </div>

      <p style={{ fontSize: "0.78rem", color: MUTED, marginTop: "14px", lineHeight: 1.5 }}>
        {move != null && outlook
          ? `An estimate, not a promise. It's based on how much this event's lowest price moved over ${outlook.daysRecorded} days we recorded.`
          : outlook
            ? `We don't show odds until we've recorded ${outlook.daysNeeded} days of real prices for this event. So far: ${outlook.daysRecorded}.`
            : failed
              ? "Price history couldn't be loaded, so there are no odds to show right now."
              : "Loading price history…"}
      </p>
    </section>
  );
}
