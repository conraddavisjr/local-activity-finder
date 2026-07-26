/**
 * Repository layer: the only place that talks to Supabase. API routes call
 * these functions; they never build queries themselves. Everything in/out is a
 * canonical domain type.
 */
import { getSupabase } from "@/lib/supabase/server";
import {
  eventToRow,
  rowToEvent,
  rowToInterest,
  type EventRow,
  type UserInterestRow,
} from "@/lib/supabase/rows";
import type {
  CanonicalEvent,
  Interaction,
  InteractionType,
  UserInterest,
} from "@/lib/types";
import { snapshotEvent } from "@/lib/types";
import { passesAllFilters } from "@/lib/filters";
import { FILTER_RULES } from "@/lib/config";

/** Upsert normalized events into the cache. Returns how many were written. */
export async function upsertEvents(events: CanonicalEvent[]): Promise<number> {
  if (events.length === 0) return 0;
  const supabase = getSupabase();
  const rows = events.map(eventToRow);
  const { error } = await supabase.from("events").upsert(rows, { onConflict: "id" });
  if (error) throw new Error(`upsertEvents failed: ${error.message}`);
  return rows.length;
}

/** Ensure a single event exists in the cache (satisfies interaction FKs). */
async function ensureEventCached(event: CanonicalEvent): Promise<void> {
  await upsertEvents([event]);
}

/** Event ids the user has already reviewed (liked, loved, or disliked). */
async function getReviewedEventIds(userId: string): Promise<Set<string>> {
  const supabase = getSupabase();
  const [interactions, dislikes] = await Promise.all([
    supabase.from("interactions").select("event_id").eq("user_id", userId),
    supabase.from("disliked_events").select("event_id").eq("user_id", userId),
  ]);
  if (interactions.error) throw new Error(interactions.error.message);
  if (dislikes.error) throw new Error(dislikes.error.message);

  const ids = new Set<string>();
  for (const r of interactions.data ?? []) ids.add(r.event_id as string);
  for (const r of dislikes.data ?? []) ids.add(r.event_id as string);
  return ids;
}

/**
 * The feed: unreviewed, future, in-state events from cache, with the precise
 * radius + late-night rules applied in JS, ordered soonest-first.
 *
 * V1 ordering is pure date order (no recommendation ranking yet) — but because
 * this is the single choke point for "what to show", swapping in a ranker later
 * is a one-function change.
 */
export async function getFeed(
  userId: string,
  opts: { limit?: number } = {},
): Promise<CanonicalEvent[]> {
  const limit = opts.limit ?? 25;
  const supabase = getSupabase();
  const nowIso = new Date().toISOString();

  // Pull a generous candidate window; SQL handles future + state + ordering,
  // JS applies radius + late-night (haversine / local-hour) precisely.
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .gt("starts_at", nowIso)
    .eq("state_code", FILTER_RULES.stateCode)
    .order("starts_at", { ascending: true })
    .limit(500);
  if (error) throw new Error(`getFeed failed: ${error.message}`);

  const reviewed = await getReviewedEventIds(userId);
  const now = new Date();

  const feed: CanonicalEvent[] = [];
  for (const row of (data ?? []) as EventRow[]) {
    if (reviewed.has(row.id)) continue;
    const event = rowToEvent(row);
    if (passesAllFilters(event, { now })) {
      feed.push(event);
      if (feed.length >= limit) break;
    }
  }
  return feed;
}

/** Record a heart or star. Upserts so re-tapping updates rather than duplicates. */
export async function recordInteraction(input: {
  userId: string;
  event: CanonicalEvent;
  type: InteractionType;
  tags?: string[];
  comment?: string | null;
}): Promise<Interaction> {
  await ensureEventCached(input.event);
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("interactions")
    .upsert(
      {
        user_id: input.userId,
        event_id: input.event.id,
        type: input.type,
        tags: input.tags ?? [],
        comment: input.comment ?? null,
        card_snapshot: snapshotEvent(input.event),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,event_id" },
    )
    .select()
    .single();
  if (error) throw new Error(`recordInteraction failed: ${error.message}`);

  return {
    id: data.id,
    userId: data.user_id,
    eventId: data.event_id,
    type: data.type,
    tags: data.tags ?? [],
    comment: data.comment,
    cardSnapshot: data.card_snapshot,
    createdAt: data.created_at,
  };
}

/** Record a thumbs-down. Stored separately and never deleted. */
export async function recordDislike(input: {
  userId: string;
  event: CanonicalEvent;
}): Promise<void> {
  await ensureEventCached(input.event);
  const supabase = getSupabase();

  const { error } = await supabase.from("disliked_events").upsert(
    {
      user_id: input.userId,
      event_id: input.event.id,
      card_snapshot: snapshotEvent(input.event),
    },
    { onConflict: "user_id,event_id", ignoreDuplicates: true },
  );
  if (error) throw new Error(`recordDislike failed: ${error.message}`);
}

/** All interest tags for a user, alphabetical. */
export async function getInterests(userId: string): Promise<UserInterest[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("user_interests")
    .select("*")
    .eq("user_id", userId)
    .order("tag", { ascending: true });
  if (error) throw new Error(`getInterests failed: ${error.message}`);
  return (data as UserInterestRow[]).map(rowToInterest);
}

/** Add an interest tag (no-op if it already exists). */
export async function addInterest(
  userId: string,
  tag: string,
): Promise<UserInterest[]> {
  const supabase = getSupabase();
  const normalized = tag.trim().toLowerCase();
  if (normalized) {
    const { error } = await supabase
      .from("user_interests")
      .upsert(
        { user_id: userId, tag: normalized },
        { onConflict: "user_id,tag", ignoreDuplicates: true },
      );
    if (error) throw new Error(`addInterest failed: ${error.message}`);
  }
  return getInterests(userId);
}

/** Remove an interest tag. */
export async function removeInterest(
  userId: string,
  tag: string,
): Promise<UserInterest[]> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("user_interests")
    .delete()
    .eq("user_id", userId)
    .eq("tag", tag);
  if (error) throw new Error(`removeInterest failed: ${error.message}`);
  return getInterests(userId);
}

/** Interaction tallies for the profile screen. */
export async function getCounts(
  userId: string,
): Promise<{ hearts: number; stars: number; dislikes: number }> {
  const supabase = getSupabase();
  const count = (q: { count: number | null }) => q.count ?? 0;

  const [hearts, stars, dislikes] = await Promise.all([
    supabase
      .from("interactions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("type", "heart"),
    supabase
      .from("interactions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("type", "star"),
    supabase
      .from("disliked_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
  ]);

  return {
    hearts: count(hearts),
    stars: count(stars),
    dislikes: count(dislikes),
  };
}
