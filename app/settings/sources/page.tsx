import Link from "next/link";
import { SourceList } from "@/components/SourceList";

export default function SourcesPage() {
  return (
    <main className="min-h-[100dvh] bg-neutral-950">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-neutral-800 bg-neutral-950/90 px-4 py-3 backdrop-blur">
        <Link
          href="/settings"
          aria-label="Back to settings"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-800 text-lg"
        >
          ←
        </Link>
        <h1 className="text-lg font-semibold">Event sources</h1>
      </header>
      <SourceList />
    </main>
  );
}
