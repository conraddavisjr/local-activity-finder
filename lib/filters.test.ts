import { describe, expect, it } from "vitest";
import type { CanonicalEvent } from "@/lib/types";
import {
  isFutureEvent,
  isInState,
  isOnSelectedDay,
  isWithinRadius,
  localDayOfWeek,
  localStartHour,
  parseDays,
  passesAllFilters,
  startsBeforeLateNight,
} from "@/lib/filters";

/** Build a CanonicalEvent with sensible defaults, overridable per test. */
function makeEvent(overrides: Partial<CanonicalEvent> = {}): CanonicalEvent {
  return {
    id: "ticketmaster:test",
    source: "ticketmaster",
    sourceEventId: "test",
    title: "Test Event",
    description: null,
    imageUrl: null,
    // 7:00 PM Central (CDT) — well within the future for a fixed `now` below.
    startsAt: "2026-08-01T19:00:00-05:00",
    endsAt: null,
    venueName: "Test Venue",
    city: "Leander",
    stateCode: "TX",
    lat: 30.5788, // Leander (home)
    lng: -97.8531,
    url: null,
    rawPayload: {},
    ...overrides,
  };
}

const NOW = new Date("2026-07-13T12:00:00-05:00");

describe("isFutureEvent", () => {
  it("keeps events after now", () => {
    expect(isFutureEvent(makeEvent(), NOW)).toBe(true);
  });
  it("drops events in the past", () => {
    expect(
      isFutureEvent(makeEvent({ startsAt: "2026-01-01T19:00:00-05:00" }), NOW),
    ).toBe(false);
  });
});

describe("isInState", () => {
  it("keeps TX events (case-insensitive)", () => {
    expect(isInState(makeEvent({ stateCode: "tx" }))).toBe(true);
  });
  it("drops out-of-state events", () => {
    expect(isInState(makeEvent({ stateCode: "OK" }))).toBe(false);
  });
});

describe("isWithinRadius", () => {
  it("keeps a nearby venue", () => {
    // Cedar Park, ~6 mi from Leander.
    expect(isWithinRadius(makeEvent({ lat: 30.5052, lng: -97.8203 }))).toBe(true);
  });
  it("drops a far venue", () => {
    // San Antonio, well over 15 mi.
    expect(isWithinRadius(makeEvent({ lat: 29.4241, lng: -98.4936 }))).toBe(false);
  });
  it("fails closed when coordinates are missing", () => {
    expect(isWithinRadius(makeEvent({ lat: null, lng: null }))).toBe(false);
  });
});

describe("late-night proxy", () => {
  it("reads the local start hour in Central time", () => {
    expect(localStartHour("2026-08-01T19:00:00-05:00")).toBe(19);
    expect(localStartHour("2026-08-01T21:30:00-05:00")).toBe(21);
  });
  it("keeps events starting before 8pm", () => {
    expect(startsBeforeLateNight(makeEvent({ startsAt: "2026-08-01T19:59:00-05:00" }))).toBe(true);
  });
  it("drops events starting at or after 8pm", () => {
    expect(startsBeforeLateNight(makeEvent({ startsAt: "2026-08-01T20:00:00-05:00" }))).toBe(false);
    expect(startsBeforeLateNight(makeEvent({ startsAt: "2026-08-01T21:00:00-05:00" }))).toBe(false);
  });
});

describe("day-of-week filter", () => {
  it("reads the day in Central time, not UTC", () => {
    // Saturday 7pm Central is already Sunday in UTC — must still read Saturday.
    expect(localDayOfWeek("2026-08-01T19:00:00-05:00")).toBe(6);
    expect(localDayOfWeek("2026-08-02T12:00:00-05:00")).toBe(0); // Sunday
    expect(localDayOfWeek("2026-08-03T12:00:00-05:00")).toBe(1); // Monday
  });

  it("keeps events on a selected day", () => {
    // 2026-08-01 is a Saturday (6).
    expect(isOnSelectedDay(makeEvent(), [6])).toBe(true);
    expect(isOnSelectedDay(makeEvent(), [0, 6])).toBe(true);
  });

  it("drops events on unselected days", () => {
    expect(isOnSelectedDay(makeEvent(), [1, 2])).toBe(false);
  });

  it("matches everything when nothing is selected", () => {
    expect(isOnSelectedDay(makeEvent(), [])).toBe(true);
    expect(isOnSelectedDay(makeEvent(), undefined)).toBe(true);
  });

  it("leaves ingestion untouched — no days in context means no day rule", () => {
    // Guards against the day filter ever narrowing what gets cached.
    expect(passesAllFilters(makeEvent(), { now: NOW })).toBe(true);
  });
});

describe("parseDays", () => {
  it("parses a comma-separated list and de-duplicates", () => {
    expect(parseDays("0,6")).toEqual([0, 6]);
    expect(parseDays("3, 3 ,1")).toEqual([3, 1]);
  });
  it("returns undefined for absent or unusable input", () => {
    expect(parseDays(null)).toBeUndefined();
    expect(parseDays("")).toBeUndefined();
    expect(parseDays("9,abc,-1")).toBeUndefined();
  });
  it("ignores out-of-range entries but keeps valid ones", () => {
    expect(parseDays("7,2,x")).toEqual([2]);
  });
});

describe("passesAllFilters", () => {
  it("accepts a fully compliant event", () => {
    expect(passesAllFilters(makeEvent(), { now: NOW })).toBe(true);
  });
  it("rejects if any single rule fails", () => {
    expect(passesAllFilters(makeEvent({ stateCode: "OK" }), { now: NOW })).toBe(false);
    expect(passesAllFilters(makeEvent({ lat: 29.4241, lng: -98.4936 }), { now: NOW })).toBe(false);
    expect(passesAllFilters(makeEvent({ startsAt: "2026-08-01T22:00:00-05:00" }), { now: NOW })).toBe(false);
    expect(passesAllFilters(makeEvent({ startsAt: "2020-01-01T10:00:00-05:00" }), { now: NOW })).toBe(false);
  });
  it("applies the day filter when the feed passes one", () => {
    expect(passesAllFilters(makeEvent(), { now: NOW, days: [6] })).toBe(true);
    expect(passesAllFilters(makeEvent(), { now: NOW, days: [1] })).toBe(false);
  });
});
