"use client";
import { useSyncExternalStore } from "react";
import { formatEventDate } from "@/lib/eventDate";

const noop = () => () => {};

/**
 * The server doesn't know the viewer's time zone, so the date is only written
 * in the browser. Rendering it on the server made React report a mismatch.
 */
export default function LocalEventDate({ isoDate, timeTBD }: { isoDate: string; timeTBD?: boolean }) {
  const inBrowser = useSyncExternalStore(noop, () => true, () => false);
  if (!inBrowser) return <span>&nbsp;</span>;
  const when = formatEventDate(isoDate, timeTBD, "long");
  return <span>{when ? `${when.date} · ${when.time}` : "Date TBD"}</span>;
}
