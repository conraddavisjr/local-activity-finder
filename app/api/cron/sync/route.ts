import { NextResponse, type NextRequest } from "next/server";
import { syncEvents } from "@/lib/ingest";

/**
 * GET /api/cron/sync — routine ingestion, invoked by Vercel Cron (see vercel.json).
 *
 * Security: if CRON_SECRET is set, the request must carry
 * `Authorization: Bearer <CRON_SECRET>` (Vercel Cron adds this automatically when
 * the env var is present). If CRON_SECRET is unset, it runs open — fine for local
 * dev, but set the secret in production.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const result = await syncEvents();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
