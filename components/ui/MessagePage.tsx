import Link from "next/link";

/** Full-page message used for missing pages and crashes. */
export default function MessagePage({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <h1 className="font-syne mb-3 text-[32px] font-[800] text-[var(--text-1)]">{title}</h1>
      <p className="mb-8 max-w-[420px] text-[15px] text-[var(--text-2)]">{body}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {children}
        <Link href="/search" className="font-syne rounded-[12px] bg-[var(--brand)] px-6 py-3 text-[15px] font-[700] text-white hover:bg-[var(--brand-light)]">Search events</Link>
        <Link href="/" className="font-syne rounded-[12px] border border-[var(--card-border)] px-6 py-3 text-[15px] font-[700] text-[var(--text-1)] hover:bg-[var(--card)]">Go home</Link>
      </div>
    </div>
  );
}
