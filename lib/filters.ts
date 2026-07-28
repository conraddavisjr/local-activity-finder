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

/** Day-of-week indexes, JS convention: 0 = Sunday … 6 = Saturday. */
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const WEEKDAY_INDEX: Record<string, DayIndex> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/**
 * The day of week (0-6) an event falls on, in the venue's local time zone.
 * Time zone matters: a 7pm Saturday Central event is Sunday in UTC, so using
 * `Date.getUTCDay()` here would put it under the wrong chip.
 */
export function localDayOfWeek(startsAt: string, timeZone = LOCAL_TZ): DayIndex {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(new Date(startsAt));
  return WEEKDAY_INDEX[weekday] ?? 0;
}

/**
 * Parse a `days=0,6` query value into day indexes, ignoring anything that
 * isn't a real day number. Returns undefined for "no filter" so callers can
 * pass the result straight into `FilterContext.days`.
 */
export function parseDays(raw: string | null): DayIndex[] | undefined {
  if (!raw) return undefined;
  const days = raw
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((n): n is DayIndex => Number.isInteger(n) && n >= 0 && n <= 6);
  return days.length ? Array.from(new Set(days)) : undefined;
}

/**
 * Rule: the event falls on one of the selected days of the week.
 *
 * An empty or undefined selection means "no day filter" and matches everything
 * — that's what keeps ingestion (which passes no days) from ever dropping
 * events out of the cache on this rule.
 */
export function isOnSelectedDay(
  event: CanonicalEvent,
  days?: readonly DayIndex[],
): boolean {
  if (!days || days.length === 0) return true;
  return days.includes(localDayOfWeek(event.startsAt));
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
  /**
   * User-selected days of the week. Unlike the other rules this one is a
   * VIEW preference, not an eligibility rule — ingestion leaves it unset so the
   * cache keeps every day, and only the feed query narrows it.
   */
  days?: readonly DayIndex[];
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
    startsBeforeLateNight(event, ctx.latestStartHour) &&
    isOnSelectedDay(event, ctx.days)
  );
}
