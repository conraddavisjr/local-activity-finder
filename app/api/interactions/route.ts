import { NextResponse, type NextRequest } from "next/server";
import { recordDislike, recordInteraction } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/config";
import type { CanonicalEvent } from "@/lib/types";

type Action = "heart" | "star" | "dislike";

interface Body {
  type: Action;
  event: CanonicalEvent;
  tags?: string[];
  comment?: string | null;
}

/**
 * POST /api/interactions
 * Body: { type: "heart"|"star"|"dislike", event, tags?, comment? }
 *
 * Hearts/stars go to `interactions`; dislikes go to the separate, never-deleted
 * `disliked_events` store. Each carries a snapshot of the card as shown.
 */
export async function POST(request: NextRequest) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body?.event?.id || !body?.type) {
    return NextResponse.json(
      { error: "Body must include `type` and `event`." },
      { status: 400 },
    );
  }

  try {
    if (body.type === "dislike") {
      await recordDislike({ userId: LOCAL_USER_ID, event: body.event });
      return NextResponse.json({ ok: true, type: "dislike" });
    }

    if (body.type === "heart" || body.type === "star") {
      const interaction = await recordInteraction({
        userId: LOCAL_USER_ID,
        event: body.event,
        type: body.type,
        tags: body.tags,
        comment: body.comment,
      });
      return NextResponse.json({ ok: true, interaction });
    }

    return NextResponse.json(
      { error: `Unknown interaction type "${body.type}".` },
      { status: 400 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
