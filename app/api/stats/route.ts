import { NextResponse } from "next/server";
import { getCounts } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/config";

/** GET /api/stats -> { hearts, stars, dislikes } */
export async function GET() {
  try {
    const counts = await getCounts(LOCAL_USER_ID);
    return NextResponse.json(counts);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
