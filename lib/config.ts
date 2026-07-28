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

/** Content filter rules. */
export const FILTER_RULES = {
  /**
   * Only events within this many miles of HOME_LOCATION. Env-overridable
   * (RADIUS_MILES) so it can be tuned without a code change. 30 mi reaches
   * downtown Austin (~22 mi from Leander).
   */
  radiusMiles: Number(process.env.RADIUS_MILES ?? 30),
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
 * Which event source(s) power the feed. Defaults to the keyless local calendar
 * feeds, which are real events and need no signup. The "seed" fixture source is
 * still registered but OFF by default — it exists for offline development, and
 * its fake events should never reach a real feed.
 */
export const ENABLED_SOURCES = (process.env.ENABLED_SOURCES ?? "feed")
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
  seatgeek: {
    apiUrl: process.env.SEATGEEK_API_URL ?? "https://api.seatgeek.com/2",
    clientId: process.env.SEATGEEK_CLIENT_ID ?? "",
  },
  eventbrite: {
    apiUrl: process.env.EVENTBRITE_API_URL ?? "https://www.eventbriteapi.com/v3",
    token: process.env.EVENTBRITE_TOKEN ?? "",
    // Comma-separated Eventbrite organizer ids to pull events from (curated).
    organizerIds: (process.env.EVENTBRITE_ORGANIZER_IDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  },
} as const;

/**
 * Local iCal/RSS calendar feeds (the "feed" source). These are inherently local,
 * so each carries a fallback lat/lng (the city center) used when a feed entry has
 * no coordinates — otherwise the 15-mile radius rule would drop them. URLs are
 * env-overridable so a calendar's category id can be tuned without code changes.
 */
export interface LocalFeed {
  id: string;
  city: string;
  url: string;
  /** Fallback coordinates when an event has no GEO of its own. */
  defaultLat: number;
  defaultLng: number;
}

export const LOCAL_FEEDS: LocalFeed[] = [
  {
    id: "cedar-park",
    city: "Cedar Park",
    url:
      process.env.FEED_CEDAR_PARK ??
      "https://www.cedarparktexas.gov/common/modules/iCalendar/iCalendar.aspx?catID=24&feed=calendar",
    defaultLat: 30.5052,
    defaultLng: -97.8203,
  },
  {
    id: "leander",
    city: "Leander",
    url:
      process.env.FEED_LEANDER ??
      "https://www.leandertx.gov/common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar",
    defaultLat: HOME_LOCATION.lat,
    defaultLng: HOME_LOCATION.lng,
  },
];
