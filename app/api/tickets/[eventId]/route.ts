import { NextRequest, NextResponse } from "next/server";
import { aggregateTickets } from "@/lib/aggregator";
import { getOrSet, ticketCacheKey } from "@/lib/cache";

export const maxDuration = 60;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await params;
  const sp = req.nextUrl.searchParams;
  const eventName = sp.get("name") ?? undefined;
  const date = sp.get("date") ?? "";
  const location = sp.get("location") ?? "";

  if (!eventId) {
    return NextResponse.json({ error: "Event ID required" }, { status: 400 });
  }

  try {
    const cacheKey = ticketCacheKey(eventId, eventName ?? "", date, location);
    const tickets = await getOrSet(cacheKey, () => aggregateTickets(eventId, eventName, date, location));
    return NextResponse.json({ data: tickets });
  } catch (err) {
    console.error("[API] tickets error:", err);
    return NextResponse.json({ error: "Failed to fetch tickets" }, { status: 500 });
  }
}
