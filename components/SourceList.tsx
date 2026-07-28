"use client";

import { useEffect, useState } from "react";
import { formatRelativeTime } from "@/lib/format";
import type { SourceInfo } from "@/lib/sources/catalog";

interface SourceRow extends SourceInfo {
  enabled: boolean;
  upcoming: number;
  lastFetchedAt: string | null;
}

interface LocalFeedRow {
  id: string;
  city: string;
  url: string;
}

/** Every provider the app can pull from, whether it's on, and how fresh it is. */
export function SourceList() {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [localFeeds, setLocalFeeds] = useState<LocalFeedRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/sources");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to load sources.");
        setSources(data.sources ?? []);
        setLocalFeeds(data.localFeeds ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load sources.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <p className="px-5 py-6 text-sm text-neutral-500">Loading sources…</p>;
  }
  if (error) {
    return <p className="px-5 py-6 text-sm text-rose-400">{error}</p>;
  }

  const active = sources.filter((s) => s.enabled);
  const inactive = sources.filter((s) => !s.enabled);

  return (
    <div className="mx-auto max-w-md px-5 py-6">
      <p className="text-sm text-neutral-400">
        {active.length} of {sources.length} sources are on. Turn sources on or off
        with the <code className="text-neutral-300">ENABLED_SOURCES</code>{" "}
        environment variable.
      </p>

      <Section title="Active">
        {active.map((source) => (
          <SourceCard
            key={source.id}
            source={source}
            feeds={source.id === "feed" ? localFeeds : undefined}
          />
        ))}
        {active.length === 0 && (
          <p className="text-sm text-neutral-500">No sources are enabled.</p>
        )}
      </Section>

      {inactive.length > 0 && (
        <Section title="Available (off)">
          {inactive.map((source) => (
            <SourceCard key={source.id} source={source} />
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">
        {title}
      </h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function SourceCard({
  source,
  feeds,
}: {
  source: SourceRow;
  feeds?: LocalFeedRow[];
}) {
  return (
    <div className="rounded-2xl bg-neutral-900 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">{source.label}</h3>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            source.enabled
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-neutral-800 text-neutral-400"
          }`}
        >
          {source.enabled ? "On" : "Off"}
        </span>
      </div>

      <p className="mt-1.5 text-sm leading-snug text-neutral-400">
        {source.description}
      </p>

      {source.enabled && (
        <p className="mt-2.5 text-xs text-neutral-500">
          {source.upcoming} upcoming event{source.upcoming === 1 ? "" : "s"} cached
          {source.lastFetchedAt
            ? ` · updated ${formatRelativeTime(source.lastFetchedAt)}`
            : " · not synced yet"}
        </p>
      )}

      {source.requires && (
        <p className="mt-1.5 text-xs text-neutral-500">
          Requires <code className="text-neutral-400">{source.requires}</code>
        </p>
      )}

      {/* The "feed" source fans out to several city calendars — show them all,
          each linking to the raw .ics so it can be inspected directly. */}
      {feeds && feeds.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-neutral-800 pt-3">
          {feeds.map((feed) => (
            <li key={feed.id} className="flex items-center justify-between gap-2">
              <span className="truncate text-xs text-neutral-300">{feed.city}</span>
              <a
                href={feed.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-xs font-medium text-sky-400 underline underline-offset-2"
              >
                View feed ↗
              </a>
            </li>
          ))}
        </ul>
      )}

      {source.homepage && (
        <a
          href={source.homepage}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block text-xs font-medium text-sky-400 underline underline-offset-2"
        >
          Visit {source.label} ↗
        </a>
      )}
    </div>
  );
}
