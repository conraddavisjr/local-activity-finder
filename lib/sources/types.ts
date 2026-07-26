/**
 * The `EventSource` seam. Every provider (Ticketmaster today; Eventbrite,
 * PredictHQ, Gmail, Calendar later) implements this one interface and returns
 * already-normalized `CanonicalEvent`s. Adding a source never touches the feed,
 * filters, DB, or UI.
 */
import type { CanonicalEvent, EventSourceId } from "@/lib/types";

export interface FetchEventsParams {
  /** Center point for geo search. */
  home: { lat: number; lng: number };
  /** Search radius in miles. */
  radiusMiles: number;
  /** US state code to constrain results (e.g. "TX"). */
  stateCode: string;
  /** Earliest start time to return. */
  startFrom: Date;
  /** Soft cap on how many events to pull this run. */
  maxResults?: number;
}

export interface EventSource {
  readonly id: EventSourceId;
  fetchEvents(params: FetchEventsParams): Promise<CanonicalEvent[]>;
}
