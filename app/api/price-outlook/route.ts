import { NextRequest, NextResponse } from "next/server";
import { priceHistory } from "@/lib/ticketsDev";
import { dailyMove, MIN_DAYS } from "@/lib/priceOutlook";

export const maxDuration = 60;

/** How much this event's price has been moving, from prices we recorded. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  try {
    const points = await priceHistory({
      name: sp.get("name") ?? "", date: sp.get("date") ?? "", location: sp.get("location") ?? "",
    });
    return NextResponse.json({ data: { daysRecorded: points.length, daysNeeded: MIN_DAYS, dailyMove: dailyMove(points) } });
  } catch (err) {
    console.error("[API] price-outlook error:", err);
    return NextResponse.json({ error: "Failed to load price history" }, { status: 502 });
  }
}
