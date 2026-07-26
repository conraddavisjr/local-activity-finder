import { NextResponse, type NextRequest } from "next/server";
import { getFeed } from "@/lib/db";
import { syncEvents } from "@/lib/ingest";
import { LOCAL_USER_ID } from "@/lib/config";

/**
 * GET /api/feed?limit=25&refresh=1
 *
 * Returns unreviewed, filtered events soonest-first. Auto-syncs from the
 * source(s) when the cache is empty (first run) or when ?refresh=1 is passed.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const limit = Number(searchParams.get("limit") ?? 25);
  const refresh = searchParams.get("refresh") === "1";

  try {
    let events = await getFeed(LOCAL_USER_ID, { limit });

    let synced = false;
    if (events.length === 0 || refresh) {
      // Cache is dry (or a refresh was requested): pull fresh events, then re-read.
      await syncEvents();
      synced = true;
      events = await getFeed(LOCAL_USER_ID, { limit });
    }

    return NextResponse.json({ events, synced });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
