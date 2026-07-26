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
