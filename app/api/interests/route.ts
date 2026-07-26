import { NextResponse, type NextRequest } from "next/server";
import { addInterest, getInterests, removeInterest } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/config";

/** GET /api/interests -> { interests: string[] } */
export async function GET() {
  try {
    const interests = await getInterests(LOCAL_USER_ID);
    return NextResponse.json({ interests: interests.map((i) => i.tag) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/interests  Body: { tag } -> adds, returns full list */
export async function POST(request: NextRequest) {
  try {
    const { tag } = (await request.json()) as { tag?: string };
    if (!tag?.trim()) {
      return NextResponse.json({ error: "`tag` is required." }, { status: 400 });
    }
    const interests = await addInterest(LOCAL_USER_ID, tag);
    return NextResponse.json({ interests: interests.map((i) => i.tag) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** DELETE /api/interests?tag=hiking -> removes, returns full list */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tag = searchParams.get("tag");
    if (!tag) {
      return NextResponse.json(
        { error: "`tag` query param is required." },
        { status: 400 },
      );
    }
    const interests = await removeInterest(LOCAL_USER_ID, tag);
    return NextResponse.json({ interests: interests.map((i) => i.tag) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
