import { describe, expect, it } from "vitest";
import { seedSource } from "@/lib/sources/seed";
import { passesAllFilters } from "@/lib/filters";
import { FILTER_RULES, HOME_LOCATION } from "@/lib/config";

const params = {
  home: { lat: HOME_LOCATION.lat, lng: HOME_LOCATION.lng },
  radiusMiles: FILTER_RULES.radiusMiles,
  stateCode: FILTER_RULES.stateCode,
  startFrom: new Date(),
};

describe("seedSource", () => {
  it("returns a non-empty fixture", async () => {
    const events = await seedSource.fetchEvents(params);
    expect(events.length).toBeGreaterThan(10);
  });

  it("every seed event passes all V1 filters (so the feed is never falsely empty)", async () => {
    const events = await seedSource.fetchEvents(params);
    const now = new Date();
    for (const event of events) {
      expect(
        passesAllFilters(event, { now }),
        `"${event.title}" (${event.city}) should pass all filters`,
      ).toBe(true);
    }
  });

  it("honors the maxResults cap", async () => {
    const events = await seedSource.fetchEvents({ ...params, maxResults: 5 });
    expect(events).toHaveLength(5);
  });
});
