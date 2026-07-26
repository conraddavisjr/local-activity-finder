/**
 * Source registry. Maps a source id to its implementation and exposes the set
 * enabled via ENABLED_SOURCES. New providers register themselves here and
 * everything downstream (sync, feed) picks them up automatically.
 */
import type { EventSource } from "@/lib/sources/types";
import { ENABLED_SOURCES } from "@/lib/config";
import { ticketmasterSource } from "@/lib/sources/ticketmaster";
import { seedSource } from "@/lib/sources/seed";

const REGISTRY: Record<string, EventSource> = {
  [seedSource.id]: seedSource, // local fixture, no signup — default for dev
  [ticketmasterSource.id]: ticketmasterSource,
  // seatgeek: seatgeekSource,       // future real source
  // eventbrite: eventbriteSource,   // later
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
