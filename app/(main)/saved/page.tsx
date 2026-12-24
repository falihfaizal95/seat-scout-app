import type { Metadata } from "next";
import SavedEventsList from "@/components/events/SavedEventsList";

export const metadata: Metadata = {
  title: "Saved events | SeatScout",
  description: "The events you've saved in this browser.",
};

export default function SavedPage() {
  return (
    <div className="mx-auto min-h-screen max-w-[1200px] px-5 pb-20 pt-[120px] sm:px-8">
      <h1 className="font-syne text-[32px] font-[900] tracking-[-0.02em] text-white sm:text-[44px]">Saved events</h1>
      <p className="mb-10 mt-2 text-[14px] text-[#8b89a8]">
        Kept in this browser only. They won&apos;t show up on your other devices.
      </p>
      <SavedEventsList />
    </div>
  );
}
