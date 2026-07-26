import { describe, expect, it } from "vitest";
import type { CanonicalEvent } from "@/lib/types";
import {
  isFutureEvent,
  isInState,
  isWithinRadius,
  localStartHour,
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
});
