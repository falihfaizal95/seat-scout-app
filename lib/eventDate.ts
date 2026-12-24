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
