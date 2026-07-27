/**
 * Ingestion orchestrator: pull from every enabled source, keep only events that
 * pass the V1 rules, and upsert them into the cache. Shared by the /api/sync
 * route and by the feed's auto-refresh when the cache runs dry.
 */
import { getEnabledSources } from "@/lib/sources";
import { upsertEvents } from "@/lib/db";
import { passesAllFilters } from "@/lib/filters";
import { FILTER_RULES, HOME_LOCATION } from "@/lib/config";
import type { CanonicalEvent } from "@/lib/types";

export interface SyncResult {
  fetched: number;
  eligible: number;
  upserted: number;
  bySource: Record<string, number>;
  errors: Record<string, string>;
}

export async function syncEvents(
  opts: { maxResults?: number } = {},
): Promise<SyncResult> {
  const sources = getEnabledSources();
  const now = new Date();

  const all: CanonicalEvent[] = [];
  const bySource: Record<string, number> = {};
  const errors: Record<string, string> = {};

  // Fetch all sources in parallel, isolating failures so one bad source (a down
  // feed, a missing key) never sinks the whole sync.
  await Promise.all(
    sources.map(async (source) => {
      try {
        const events = await source.fetchEvents({
          home: { lat: HOME_LOCATION.lat, lng: HOME_LOCATION.lng },
          radiusMiles: FILTER_RULES.radiusMiles,
          stateCode: FILTER_RULES.stateCode,
          startFrom: now,
          maxResults: opts.maxResults,
        });
        bySource[source.id] = events.length;
        all.push(...events);
      } catch (err) {
        errors[source.id] = err instanceof Error ? err.message : String(err);
        bySource[source.id] = 0;
        console.error(`[ingest] source "${source.id}" failed:`, err);
      }
    }),
  );

  // Only cache events that actually pass the V1 rules — the cache stays clean so
  // the feed query doesn't have to over-fetch to compensate.
  const eligible = all.filter((e) => passesAllFilters(e, { now }));
  const upserted = await upsertEvents(eligible);

  return {
    fetched: all.length,
    eligible: eligible.length,
    upserted,
    bySource,
    errors,
  };
}
