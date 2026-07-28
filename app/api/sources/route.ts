import { NextResponse } from "next/server";
import { getSourceStats } from "@/lib/db";
import { SOURCE_CATALOG } from "@/lib/sources/catalog";
import { ENABLED_SOURCES, LOCAL_FEEDS } from "@/lib/config";

/**
 * GET /api/sources
 *
 * Everything the settings screen needs to answer "where is my data coming
 * from, and is it fresh?" — one row per known source with its on/off state and
 * cache stats, the individual local calendar feeds, and the overall
 * last-updated timestamp.
 *
 * Only ever reports WHETHER a credential is configured, never its value.
 */
export async function GET() {
  try {
    const { bySource, lastUpdatedAt } = await getSourceStats();

    const sources = SOURCE_CATALOG.map((info) => {
      const stats = bySource[info.id];
      return {
        ...info,
        enabled: ENABLED_SOURCES.includes(info.id),
        upcoming: stats?.upcoming ?? 0,
        lastFetchedAt: stats?.lastFetchedAt ?? null,
      };
    });

    return NextResponse.json({
      sources,
      // The "feed" source fans out to these calendars; list them so it's clear
      // which cities are actually being polled.
      localFeeds: LOCAL_FEEDS.map((f) => ({
        id: f.id,
        city: f.city,
        url: f.url,
      })),
      lastUpdatedAt,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
