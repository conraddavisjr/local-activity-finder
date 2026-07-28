import { NextResponse, type NextRequest } from "next/server";
import { getFeed } from "@/lib/db";
import { syncEvents } from "@/lib/ingest";
import { LOCAL_USER_ID } from "@/lib/config";
import { parseDays } from "@/lib/filters";

/**
 * GET /api/feed?limit=25&refresh=1&days=0,6
 *
 * Returns unreviewed, filtered events soonest-first. Auto-syncs from the
 * source(s) when the cache is empty (first run) or when ?refresh=1 is passed.
 *
 * `days` is a day-of-week filter (0 = Sunday … 6 = Saturday). It's applied to
 * the query rather than in the browser so narrowing to, say, Saturdays still
 * searches the whole cache instead of just the page already on screen.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const limit = Number(searchParams.get("limit") ?? 25);
  const refresh = searchParams.get("refresh") === "1";
  const days = parseDays(searchParams.get("days"));

  try {
    let events = await getFeed(LOCAL_USER_ID, { limit, days });

    let synced = false;
    if (refresh) {
      // A refresh was explicitly requested: pull fresh events, then re-read.
      await syncEvents();
      synced = true;
      events = await getFeed(LOCAL_USER_ID, { limit, days });
    } else if (events.length === 0 && !days) {
      // Cache looks dry on an UNFILTERED read, so this is a genuine cold start.
      // With a day filter active, zero results usually just means "nothing on
      // those days" — re-syncing there would make every chip tap hit the APIs.
      await syncEvents();
      synced = true;
      events = await getFeed(LOCAL_USER_ID, { limit, days });
    }

    return NextResponse.json({ events, synced });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
