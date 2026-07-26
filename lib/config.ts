/**
 * App-wide configuration and hard-coded V1 rules.
 *
 * V1 is single-user and single-source, but every value here is written so the
 * "NOT in V1" list stays cheap to add later:
 *   - LOCAL_USER_ID threads a user_id through all data so multi-user/auth is a
 *     migration, not a redesign.
 *   - The filter constants live in one place so a future recommendation engine
 *     can re-rank without touching ingestion.
 *   - Source config is env-driven (SOURCE_* / *_API_URL) so adding Eventbrite,
 *     PredictHQ, Gmail, Calendar, etc. is configuration, not new plumbing.
 */

/** Placeholder user id for the single-user V1. Replace with real auth ids later. */
export const LOCAL_USER_ID = "conrad";

/** Home base: Leander, TX. All distance filtering is measured from here. */
export const HOME_LOCATION = {
  label: "Leander, TX",
  lat: 30.5788,
  lng: -97.8531,
} as const;

/** Hard-coded V1 content filter rules. */
export const FILTER_RULES = {
  /** Only events within this many miles of HOME_LOCATION. */
  radiusMiles: 15,
  /** Only events in this US state. */
  stateCode: "TX",
  /**
   * Proxy for "no late-night events". Most event APIs return a reliable START
   * time but rarely a usable END time, so V1 excludes anything that STARTS at or
   * after this local hour (24h). We still store raw start/end times, so this can
   * be tightened to a true end-time rule once a source provides end times.
   */
  latestStartHour: 20, // 8:00 PM
} as const;

/** Interest tags a brand-new profile is seeded with (Conrad can edit these). */
export const DEFAULT_INTEREST_TAGS = [
  "family-friendly",
  "toddlers",
  "food",
  "adventure",
  "hiking",
  "art",
  "farmers markets",
] as const;

/**
 * Which event source(s) power the feed. Defaults to the local "seed" fixture so
 * the app runs with zero external API keys; set ENABLED_SOURCES to a real source
 * (e.g. "ticketmaster", "seatgeek") — or a comma-separated blend — when ready.
 */
export const ENABLED_SOURCES = (process.env.ENABLED_SOURCES ?? "seed")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/** Per-source connection config, all env-driven so keys never touch the repo. */
export const SOURCE_CONFIG = {
  ticketmaster: {
    apiUrl:
      process.env.TICKETMASTER_API_URL ??
      "https://app.ticketmaster.com/discovery/v2",
    apiKey: process.env.TICKETMASTER_API_KEY ?? "",
  },
} as const;
