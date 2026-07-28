import Link from "next/link";
import { InterestEditor } from "@/components/InterestEditor";
import { LastUpdated } from "@/components/LastUpdated";

export default function SettingsPage() {
  return (
    <main className="min-h-[100dvh] bg-neutral-950">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-neutral-800 bg-neutral-950/90 px-4 py-3 backdrop-blur">
        <Link
          href="/"
          aria-label="Back to feed"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-800 text-lg"
        >
          ←
        </Link>
        <h1 className="text-lg font-semibold">Settings</h1>
      </header>

      <div className="mx-auto max-w-md px-5 pt-6">
        <Link
          href="/settings/sources"
          className="flex items-center justify-between gap-3 rounded-2xl bg-neutral-900 px-4 py-4 transition hover:bg-neutral-800"
        >
          <span className="flex items-center gap-3">
            <span className="text-xl">📡</span>
            <span>
              <span className="block text-sm font-semibold text-white">
                Event sources
              </span>
              <span className="block text-xs text-neutral-400">
                See everywhere your events come from
              </span>
            </span>
          </span>
          <span className="text-neutral-500">›</span>
        </Link>

        <LastUpdated />
      </div>

      <InterestEditor />
    </main>
  );
}
