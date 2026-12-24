"use client";
import { useEffect } from "react";
import MessagePage from "@/components/ui/MessagePage";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <MessagePage title="Something went wrong" body="Sorry about that. Please try again.">
      <button onClick={reset} className="font-syne rounded-[12px] border border-[var(--card-border)] px-6 py-3 text-[15px] font-[700] text-[var(--text-1)] hover:bg-[var(--card)]">Try again</button>
    </MessagePage>
  );
}
