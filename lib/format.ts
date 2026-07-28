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

/** "The Mohawk · Austin" — venue and/or city, whichever exist. */
export function formatLocation(
  venueName: string | null,
  city: string | null,
): string {
  return [venueName, city].filter(Boolean).join(" · ");
}
