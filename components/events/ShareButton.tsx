"use client";
import { useEffect, useState } from "react";
import { Check, Share2 } from "lucide-react";

/** Opens the share sheet on phones and copies the link on computers. */
export default function ShareButton({ title, path }: { title: string; path?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 3_000);
    return () => clearTimeout(timer);
  }, [status]);

  const share = async () => {
    const url = path ? new URL(path, window.location.origin).href : window.location.href;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return; // they closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      className="flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-white/10 bg-white/[0.06] px-4 text-[14px] font-[600] text-white transition-colors hover:bg-white/[0.12]"
    >
      {status === "copied" ? <Check size={18} aria-hidden /> : <Share2 size={18} aria-hidden />}
      <span aria-live="polite">
        {status === "copied" ? "Link copied" : status === "failed" ? "Copy it from the address bar" : "Share"}
      </span>
    </button>
  );
}
