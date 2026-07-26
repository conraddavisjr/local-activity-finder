import Link from "next/link";
import { InterestEditor } from "@/components/InterestEditor";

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
        <h1 className="text-lg font-semibold">Profile &amp; interests</h1>
      </header>
      <InterestEditor />
    </main>
  );
}
