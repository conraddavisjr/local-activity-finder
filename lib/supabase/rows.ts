/**
 * Database row shapes (snake_case, as stored in Postgres) and mappers to/from
 * the camelCase canonical domain types. Keeping this translation in one place
 * means the rest of the app only ever sees canonical types.
 */
import type {
  CanonicalEvent,
  CardSnapshot,
  DislikedEvent,
  Interaction,
  InteractionType,
  UserInterest,
} from "@/lib/types";

export interface EventRow {
  id: string;
  source: string;
  source_event_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  starts_at: string;
  ends_at: string | null;
  venue_name: string | null;
  city: string | null;
  state_code: string | null;
  lat: number | null;
  lng: number | null;
  url: string | null;
  raw_payload: unknown;
  fetched_at?: string;
}

export interface InteractionRow {
  id: string;
  user_id: string;
  event_id: string;
  type: InteractionType;
  tags: string[];
  comment: string | null;
  card_snapshot: CardSnapshot;
  created_at: string;
}

export interface DislikedEventRow {
  id: string;
  user_id: string;
  event_id: string;
  card_snapshot: CardSnapshot;
  created_at: string;
}

export interface UserInterestRow {
  id: string;
  user_id: string;
  tag: string;
  created_at: string;
}

export function eventToRow(event: CanonicalEvent): EventRow {
  return {
    id: event.id,
    source: event.source,
    source_event_id: event.sourceEventId,
    title: event.title,
    description: event.description,
    image_url: event.imageUrl,
    starts_at: event.startsAt,
    ends_at: event.endsAt,
    venue_name: event.venueName,
    city: event.city,
    state_code: event.stateCode,
    lat: event.lat,
    lng: event.lng,
    url: event.url,
    raw_payload: event.rawPayload,
  };
}

export function rowToEvent(row: EventRow): CanonicalEvent {
  return {
    id: row.id,
    source: row.source,
    sourceEventId: row.source_event_id,
    title: row.title,
    description: row.description,
    imageUrl: row.image_url,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    venueName: row.venue_name,
    city: row.city,
    stateCode: row.state_code,
    lat: row.lat,
    lng: row.lng,
    url: row.url,
    rawPayload: row.raw_payload,
  };
}

export function rowToInteraction(row: InteractionRow): Interaction {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    type: row.type,
    tags: row.tags ?? [],
    comment: row.comment,
    cardSnapshot: row.card_snapshot,
    createdAt: row.created_at,
  };
}

export function rowToDisliked(row: DislikedEventRow): DislikedEvent {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    cardSnapshot: row.card_snapshot,
    createdAt: row.created_at,
  };
}

export function rowToInterest(row: UserInterestRow): UserInterest {
  return {
    id: row.id,
    userId: row.user_id,
    tag: row.tag,
    createdAt: row.created_at,
  };
}
