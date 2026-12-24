/** Event date and time in the viewer's time zone, or null if the date is unusable. */
export function formatEventDate(iso: string, timeTBD = false, month: "short" | "long" = "short") {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return null;
  return {
    date: d.toLocaleDateString("en-US", {
      ...(month === "short" ? { weekday: "short" as const } : {}), month, day: "numeric", year: "numeric",
    }),
    time: timeTBD ? "Time TBD" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
  };
}

/** "Fri, Jan 30, 2027 · 8:30 PM" from a venue-local time like "2027-01-30T20:30:00". */
export function formatVenueTime(local?: string, timeTBD = false): string | undefined {
  const d = new Date(`${local}Z`);
  if (!local || Number.isNaN(d.getTime())) return undefined;
  const date = d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const time = d.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
  return `${date} · ${timeTBD ? "Time TBD" : time}`;
}
