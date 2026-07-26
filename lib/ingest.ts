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
}

export async function syncEvents(
  opts: { maxResults?: number } = {},
): Promise<SyncResult> {
  const sources = getEnabledSources();
  const now = new Date();

  const all: CanonicalEvent[] = [];
  const bySource: Record<string, number> = {};

  for (const source of sources) {
    const events = await source.fetchEvents({
      home: { lat: HOME_LOCATION.lat, lng: HOME_LOCATION.lng },
      radiusMiles: FILTER_RULES.radiusMiles,
      stateCode: FILTER_RULES.stateCode,
      startFrom: now,
      maxResults: opts.maxResults,
    });
    bySource[source.id] = events.length;
    all.push(...events);
  }

  // Only cache events that actually pass the V1 rules — the cache stays clean so
  // the feed query doesn't have to over-fetch to compensate.
  const eligible = all.filter((e) => passesAllFilters(e, { now }));
  const upserted = await upsertEvents(eligible);

  return {
    fetched: all.length,
    eligible: eligible.length,
    upserted,
    bySource,
  };
}
