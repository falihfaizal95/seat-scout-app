"use client";
import { useState } from "react";
import { Heart } from "lucide-react";
import { toggleSaved, useSavedEvents, type SavedEvent } from "@/lib/savedEvents";
import { cn } from "@/lib/utils";

/** A heart that saves an event. `onCard` is the round version that sits on a picture. */
export default function SaveButton({ event, onCard, className }: { event: SavedEvent; onCard?: boolean; className?: string }) {
  const saved = !!useSavedEvents()?.some((e) => e.id === event.id);
  const [failed, setFailed] = useState(false);

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={onCard ? `Save ${event.title}` : undefined}
        onClick={() => setFailed(!toggleSaved(event))}
        className={cn(
          "group/save flex items-center justify-center transition-colors",
          onCard
            ? "size-11 rounded-full text-white"
            : "min-h-[44px] gap-2 rounded-[12px] border border-white/10 bg-white/[0.06] px-4 text-[14px] font-[600] text-white hover:bg-white/[0.12]"
        )}
      >
        {/* On a card the circle is smaller than the 44px tap area, so it stays off the logos */}
        <span className={onCard ? "flex size-[34px] items-center justify-center rounded-full border border-white/15 bg-black/60 backdrop-blur-[6px] group-hover/save:bg-black/85" : ""}>
          <Heart size={onCard ? 16 : 18} className={saved ? "fill-[#ff5a7a] text-[#ff5a7a]" : ""} aria-hidden />
        </span>
        {!onCard && (saved ? "Saved" : "Save")}
      </button>
      {failed && (
        <p role="alert" className={cn("absolute top-full z-10 mt-2 w-[180px] rounded-[10px] bg-[#2a1620] p-2.5 text-[12px] leading-snug text-[#ffb3c1]", onCard ? "right-0" : "left-0")}>
          Your browser wouldn&apos;t save this. Check that site data is allowed.
        </p>
      )}
    </div>
  );
}
