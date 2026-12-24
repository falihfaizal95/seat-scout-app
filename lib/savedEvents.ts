"use client";
/** Events the visitor has hearted. Kept in their browser only, so no account is needed. */
import { useSyncExternalStore } from "react";
import type { HomepageEvent } from "./upcomingEvents";

/** What a card needs to show the event again. Never the price, which would go out of date. */
export type SavedEvent = Omit<HomepageEvent, "lowestPrice">;

const KEY = "seatscout_saved";
const listeners = new Set<() => void>();
let lastRaw: string | null = null;
let lastList: SavedEvent[] = [];

function parse(raw: string | null): SavedEvent[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter((e) => ["id", "title", "isoDate", "location", "sport"].every((k) => typeof e?.[k] === "string"));
  } catch {
    return [];
  }
}

function read(): SavedEvent[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastList = parse(raw);
  }
  return lastList;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange); // another tab saved something
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Saves or removes an event. Returns false if the browser wouldn't store it. */
export function toggleSaved(event: SavedEvent): boolean {
  const list = read();
  const next = list.some((e) => e.id === event.id) ? list.filter((e) => e.id !== event.id) : [...list, event];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((notify) => notify());
  return true;
}

/** The saved events, or null while the page is still loading (the server can't see them). */
export function useSavedEvents(): SavedEvent[] | null {
  return useSyncExternalStore<SavedEvent[] | null>(subscribe, read, () => null);
}
