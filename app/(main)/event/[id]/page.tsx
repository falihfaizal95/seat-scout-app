import { Suspense } from "react";
import type { Metadata } from "next";
import { getEventDetails } from "@/lib/eventDetails";
import { decodeId } from "@/lib/utils";
import EventPageClient from "./EventPageClient";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const id = decodeId((await params).id);
  const { title: event, when, location, teams, shareImage } = await getEventDetails(id);

  // The address bar can say anything, so it may name the browser tab but never a link preview
  if (!event) {
    const { title } = await searchParams;
    return typeof title === "string" && title ? { title: `${title.slice(0, 120)} tickets | SeatScout` } : {};
  }

  const title = `${event.slice(0, 120)} tickets | SeatScout`;
  const description = [when, location].filter(Boolean).join(" · ") || "Find this event on each ticket site.";
  const url = `/event/${encodeURIComponent(id)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: event, description, url, siteName: "SeatScout", type: "website",
      // Concerts and shows use their own artwork; games use the drawing in opengraph-image.tsx
      ...(shareImage && !teams ? { images: [{ url: shareImage, alt: event }] } : {}),
    },
    twitter: { card: "summary_large_image", title: event, description },
  };
}

export default async function EventPage({ params }: Props) {
  const details = await getEventDetails(decodeId((await params).id));
  return (
    <Suspense fallback={<div className="min-h-screen" style={{ background: "#0e0d18" }} />}>
      <EventPageClient details={details} />
    </Suspense>
  );
}
