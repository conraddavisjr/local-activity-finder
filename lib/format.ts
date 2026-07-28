/** Display formatting helpers (client-safe — no server imports). */

const DISPLAY_TZ = "America/Chicago"; // events are Central Time

/** e.g. "Sat, Jul 18 · 7:00 PM" */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: DISPLAY_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: DISPLAY_TZ,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${day} · ${time}`;
}

/** e.g. "Sat, Jul 18, 7:00 PM" — absolute, for timestamps rather than events. */
export function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: DISPLAY_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/**
 * e.g. "just now" / "12 minutes ago" / "3 days ago". Used for freshness notes,
 * where "how long ago" reads faster than a wall-clock time.
 */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "unknown";
  if (seconds < 45) return "just now";

  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["second", 60],
    ["minute", 60],
    ["hour", 24],
    ["day", 7],
    ["week", 4.35],
    ["month", 12],
    ["year", Infinity],
  ];

  let value = seconds;
  for (const [unit, perNext] of units) {
    if (Math.abs(value) < perNext) return rtf.format(-Math.round(value), unit);
    value /= perNext;
  }
  return rtf.format(-Math.round(value), "year");
}

/** e.g. "8 mi away" / "<1 mi away" */
export function formatDistance(miles: number): string {
  if (miles < 1) return "<1 mi away";
  return `${Math.round(miles)} mi away`;
}

/**
 * "The Mohawk · Austin" — venue and/or city, whichever exist.
 *
 * Calendar feeds build LOCATION by joining fields with " - " and leave the
 * dash behind when the first field is empty ("- Lakeline Park 1510 Alexis Dr").
 * That leading punctuation is pure noise, and on a card that only shows the
 * first 24 characters it costs two of them, so it's stripped here.
 */
export function formatLocation(
  venueName: string | null,
  city: string | null,
): string {
  const venue = venueName?.replace(/^[\s\-–—,]+/, "").trim() || null;
  return [venue, city].filter(Boolean).join(" · ");
}

/**
 * Shorten text to at most `max` characters, ellipsis included, so the result is
 * never longer than the cap.
 *
 * A CSS-only cap (`max-width: 24ch`) can't do this: `ch` is the width of "0",
 * and lowercase glyphs in a proportional font are narrower, so 24ch renders
 * roughly 28-30 characters of a street address. The card still keeps `truncate`
 * on top of this for narrow viewports — this bounds the character count, CSS
 * bounds the pixels.
 */
export function truncateChars(text: string, max = 24): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

/**
 * A Google Maps link for an event's location, or null if there's nothing to
 * point at.
 *
 * Prefers the written address (venue + city + state), because a name like
 * "Lakeline Park" drops a recognizable pin and survives being read aloud or
 * shared. Falls back to raw coordinates when the source gave us no text —
 * less friendly, but still lands in the right spot.
 */
export function mapsUrl(place: {
  venueName?: string | null;
  city?: string | null;
  stateCode?: string | null;
  lat?: number | null;
  lng?: number | null;
}): string | null {
  const query = mapsQuery(place);
  if (query) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }
  // Note: only worth falling back to coordinates when they're the venue's own.
  // Calendar feeds substitute the city centre when an event has no GEO, so a
  // pin from those would be confidently wrong — hence text first, always.
  if (place.lat != null && place.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
  }
  return null;
}

/**
 * Build the search string. City calendars write LOCATION as one blob that often
 * already carries the city and zip ("Leander Activity Center - 11880 Hero Way W
 * Leander TX 78641"), and sometimes prefixes a room with ">". Appending city and
 * state blindly would repeat them, so only add what's missing.
 */
export function mapsQuery(place: {
  venueName?: string | null;
  city?: string | null;
  stateCode?: string | null;
}): string {
  const venue = (place.venueName ?? "")
    .replace(/\s*>\s*/g, ", ") // "Library > Annex Room" -> "Library, Annex Room"
    .replace(/^[\s\-–—,]+/, "") // strip a leading dash left by an empty field
    .replace(/\s+/g, " ")
    .trim();

  const parts = [venue];
  const has = (needle?: string | null) =>
    !!needle && venue.toLowerCase().includes(needle.toLowerCase());

  if (place.city && !has(place.city)) parts.push(place.city);
  // Match the state as a standalone word so "TX" inside "TX 78641" counts but
  // the "tx" in a word like "Textile" doesn't.
  const stateRe = place.stateCode
    ? new RegExp(`\\b${place.stateCode}\\b`, "i")
    : null;
  if (place.stateCode && !stateRe?.test(venue)) parts.push(place.stateCode);

  return parts.filter(Boolean).join(", ").trim();
}
