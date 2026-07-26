/**
 * Canonical domain types. Every event source normalizes INTO `CanonicalEvent`
 * so the feed, filters, and UI never care where an event came from.
 */

/** A source identifier, e.g. "ticketmaster". Kept as a string for extensibility. */
export type EventSourceId = string;

/**
 * The normalized shape of an event, independent of source.
 * `rawPayload` preserves the untouched upstream response so future AI analysis
 * has full text/context to work with without a re-fetch.
 */
export interface CanonicalEvent {
  /** Stable app id: `${source}:${sourceEventId}`. */
  id: string;
  source: EventSourceId;
  sourceEventId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  /** ISO 8601 start; always present (events without a start are dropped). */
  startsAt: string;
  /** ISO 8601 end, when the source provides one. Often null. */
  endsAt: string | null;
  venueName: string | null;
  city: string | null;
  stateCode: string | null;
  lat: number | null;
  lng: number | null;
  /** Deep link back to the source listing. */
  url: string | null;
  /** Untouched upstream payload, kept for future AI/enrichment. */
  rawPayload: unknown;
}

/** Positive interactions live together, typed. Dislikes get their own store. */
export type InteractionType = "heart" | "star";

/**
 * A frozen copy of exactly what the user saw on the card at interaction time.
 * Stored so history stays accurate even if the source later edits the event.
 */
export interface CardSnapshot {
  title: string;
  imageUrl: string | null;
  startsAt: string;
  venueName: string | null;
  city: string | null;
  description: string | null;
}

export interface Interaction {
  id: string;
  userId: string;
  eventId: string;
  type: InteractionType;
  /** Tags applied via the ⭐ love flow (free-form). */
  tags: string[];
  comment: string | null;
  cardSnapshot: CardSnapshot;
  createdAt: string;
}

export interface DislikedEvent {
  id: string;
  userId: string;
  eventId: string;
  cardSnapshot: CardSnapshot;
  createdAt: string;
}

export interface UserInterest {
  id: string;
  userId: string;
  tag: string;
  createdAt: string;
}

/** Build the canonical app id for an event from its source + source id. */
export function makeEventId(source: EventSourceId, sourceEventId: string): string {
  return `${source}:${sourceEventId}`;
}

/** Snapshot the card-facing fields of an event for durable interaction history. */
export function snapshotEvent(event: CanonicalEvent): CardSnapshot {
  return {
    title: event.title,
    imageUrl: event.imageUrl,
    startsAt: event.startsAt,
    venueName: event.venueName,
    city: event.city,
    description: event.description,
  };
}
