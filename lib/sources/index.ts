/**
 * Source registry. Maps a source id to its implementation and exposes the set
 * enabled via ENABLED_SOURCES. New providers register themselves here and
 * everything downstream (sync, feed) picks them up automatically.
 */
import type { EventSource } from "@/lib/sources/types";
import { ENABLED_SOURCES } from "@/lib/config";
import { ticketmasterSource } from "@/lib/sources/ticketmaster";
import { seedSource } from "@/lib/sources/seed";
import { feedSource } from "@/lib/sources/feed";
import { seatgeekSource } from "@/lib/sources/seatgeek";
import { eventbriteSource } from "@/lib/sources/eventbrite";

const REGISTRY: Record<string, EventSource> = {
  [seedSource.id]: seedSource, // local fixture, no signup
  [feedSource.id]: feedSource, // iCal/RSS local calendars (Cedar Park, Leander, …)
  [seatgeekSource.id]: seatgeekSource, // free key
  [eventbriteSource.id]: eventbriteSource, // curated organizers
  [ticketmasterSource.id]: ticketmasterSource, // free key
  // predicthq: predicthqSource,     // later
};

/** The source implementations turned on by ENABLED_SOURCES config. */
export function getEnabledSources(): EventSource[] {
  return ENABLED_SOURCES.map((id) => {
    const source = REGISTRY[id];
    if (!source) {
      throw new Error(`Unknown source "${id}" in ENABLED_SOURCES.`);
    }
    return source;
  });
}
