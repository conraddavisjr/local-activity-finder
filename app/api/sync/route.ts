import { NextResponse, type NextRequest } from "next/server";
import { syncEvents } from "@/lib/ingest";

/**
 * POST /api/sync?max=200
 *
 * Pulls fresh events from all enabled sources into the cache. Useful to seed the
 * cache manually; the feed also calls this automatically when it runs dry.
 */
export async function POST(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const maxParam = searchParams.get("max");
  const maxResults = maxParam ? Number(maxParam) : undefined;

  try {
    const result = await syncEvents({ maxResults });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
