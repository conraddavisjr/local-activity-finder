import { describe, expect, it } from "vitest";
import { resolveEventUrl, stripUrls } from "@/lib/sources/feed";
import type { LocalFeed } from "@/lib/config";

const LEANDER: LocalFeed = {
  id: "leander",
  city: "Leander",
  url: "https://www.leandertx.gov/common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar",
  defaultLat: 30.5788,
  defaultLng: -97.8531,
};

/** The exact shape CivicPlus city calendars emit (see the real .ics feeds). */
const CIVICPLUS_EVENT = {
  type: "VEVENT",
  uid: "2955",
  summary: "Fall Round Up",
  description: " https://www.leandertx.gov/calendar.aspx?EID=2955",
  url: "/common/modules/iCalendar/iCalendar.aspx?feed=calendar&catID=14",
};

describe("resolveEventUrl", () => {
  it("prefers the real event page hidden in the description", () => {
    expect(resolveEventUrl(LEANDER, CIVICPLUS_EVENT)).toBe(
      "https://www.leandertx.gov/calendar.aspx?EID=2955",
    );
  });

  it("never returns the relative feed path from the URL property", () => {
    // This was the bug: a relative .ics path would resolve against our own
    // origin, so the card's link went nowhere.
    const url = resolveEventUrl(LEANDER, { ...CIVICPLUS_EVENT, description: undefined });
    expect(url).not.toContain("iCalendar");
    expect(url?.startsWith("https://")).toBe(true);
  });

  it("falls back to the CivicPlus event-page pattern using the UID", () => {
    expect(
      resolveEventUrl(LEANDER, { ...CIVICPLUS_EVENT, description: undefined }),
    ).toBe("https://www.leandertx.gov/calendar.aspx?EID=2955");
  });

  it("accepts a genuine absolute URL property", () => {
    expect(
      resolveEventUrl(LEANDER, {
        type: "VEVENT",
        uid: "abc",
        url: "https://example.org/events/spring-fair",
      }),
    ).toBe("https://example.org/events/spring-fair");
  });

  it("returns null when there is nothing linkable", () => {
    expect(resolveEventUrl(LEANDER, { type: "VEVENT", uid: "not-numeric" })).toBeNull();
  });

  it("trims trailing punctuation off a link in prose", () => {
    expect(
      resolveEventUrl(LEANDER, {
        type: "VEVENT",
        uid: "1",
        description: "Details at https://www.leandertx.gov/calendar.aspx?EID=7.",
      }),
    ).toBe("https://www.leandertx.gov/calendar.aspx?EID=7");
  });
});

describe("stripUrls", () => {
  it("nulls out a description that is only a link", () => {
    expect(stripUrls("https://www.leandertx.gov/calendar.aspx?EID=2955")).toBeNull();
  });
  it("keeps the prose and drops the link", () => {
    expect(stripUrls("Join us! https://example.org/x for details")).toBe(
      "Join us! for details",
    );
  });
  it("passes through text with no links", () => {
    expect(stripUrls("Toddler storytime")).toBe("Toddler storytime");
  });
  it("handles null", () => {
    expect(stripUrls(null)).toBeNull();
  });
});
