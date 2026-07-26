/**
 * V1 content-filter rules as pure functions.
 *
 * They're pure (event + params -> boolean) so they're trivially unit-testable
 * and so a future recommendation engine can reuse or re-order them without
 * touching ingestion or the API layer.
 */
import type { CanonicalEvent } from "@/lib/types";
import { FILTER_RULES, HOME_LOCATION } from "@/lib/config";
import { distanceMiles } from "@/lib/geo";

/** Events in TX are Central Time; evaluate "local hour" there for the late rule. */
const LOCAL_TZ = "America/Chicago";

/** The hour (0-23) at which an event starts, in the venue's local time zone. */
export function localStartHour(startsAt: string, timeZone = LOCAL_TZ): number {
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hour12: false,
  }).format(new Date(startsAt));
  // Intl can return "24" for midnight in some environments; normalize to 0.
  return Number(hour) % 24;
}

/** Rule: the event has not already started. */
export function isFutureEvent(event: CanonicalEvent, now: Date = new Date()): boolean {
  return new Date(event.startsAt).getTime() > now.getTime();
}

/** Rule: the event is in the target state. */
export function isInState(
  event: CanonicalEvent,
  stateCode: string = FILTER_RULES.stateCode,
): boolean {
  return event.stateCode?.toUpperCase() === stateCode.toUpperCase();
}

/**
 * Rule: the event is within `radiusMiles` of home. Events with no coordinates
 * fail closed — we can't confirm they're in range, so we don't show them.
 */
export function isWithinRadius(
  event: CanonicalEvent,
  home: { lat: number; lng: number } = HOME_LOCATION,
  radiusMiles: number = FILTER_RULES.radiusMiles,
): boolean {
  if (event.lat == null || event.lng == null) return false;
  return distanceMiles(home, { lat: event.lat, lng: event.lng }) <= radiusMiles;
}

/**
 * Rule (late-night proxy): the event starts before `latestStartHour` local time.
 * See config for why this uses start time rather than end time.
 */
export function startsBeforeLateNight(
  event: CanonicalEvent,
  latestStartHour: number = FILTER_RULES.latestStartHour,
): boolean {
  return localStartHour(event.startsAt) < latestStartHour;
}

export interface FilterContext {
  now?: Date;
  home?: { lat: number; lng: number };
  radiusMiles?: number;
  stateCode?: string;
  latestStartHour?: number;
}

/** Composite: an event is feed-eligible only if it passes every V1 rule. */
export function passesAllFilters(
  event: CanonicalEvent,
  ctx: FilterContext = {},
): boolean {
  const now = ctx.now ?? new Date();
  return (
    isFutureEvent(event, now) &&
    isInState(event, ctx.stateCode) &&
    isWithinRadius(event, ctx.home, ctx.radiusMiles) &&
    startsBeforeLateNight(event, ctx.latestStartHour)
  );
}
