import { describe, expect, it } from "vitest";
import { formatLocation, mapsQuery, mapsUrl, truncateChars } from "@/lib/format";

describe("truncateChars", () => {
  it("never returns more than the cap, ellipsis included", () => {
    const long = "Leander Public Library, Annex Conference Room - 1011 S. Bagdad Rd.";
    expect(truncateChars(long).length).toBeLessThanOrEqual(24);
    expect(truncateChars(long).endsWith("…")).toBe(true);
  });

  it("leaves short addresses untouched", () => {
    expect(truncateChars("Lakeline Park")).toBe("Lakeline Park");
  });

  it("does not truncate at exactly the cap", () => {
    const exact = "a".repeat(24);
    expect(truncateChars(exact)).toBe(exact);
  });

  it("trims trailing space so the ellipsis sits against a word", () => {
    expect(truncateChars("Brushy Creek Sports Park", 20)).toBe("Brushy Creek Sports…");
  });
});

describe("formatLocation", () => {
  it("strips a leading dash left by an empty feed field", () => {
    expect(formatLocation("- Lakeline Park 1510 Alexis Dr.", "Cedar Park")).toBe(
      "Lakeline Park 1510 Alexis Dr. · Cedar Park",
    );
  });
  it("joins venue and city", () => {
    expect(formatLocation("The Mohawk", "Austin")).toBe("The Mohawk · Austin");
  });
  it("falls back to whichever exists", () => {
    expect(formatLocation(null, "Austin")).toBe("Austin");
    expect(formatLocation("The Mohawk", null)).toBe("The Mohawk");
  });
});

describe("mapsQuery", () => {
  it("does not repeat a city and state the venue already contains", () => {
    // Exactly how Leander's calendar writes LOCATION.
    expect(
      mapsQuery({
        venueName: "Leander Activity Center - 11880 Hero Way W Leander TX 78641",
        city: "Leander",
        stateCode: "TX",
      }),
    ).toBe("Leander Activity Center - 11880 Hero Way W Leander TX 78641");
  });

  it("appends city and state when the venue omits them", () => {
    expect(
      mapsQuery({ venueName: "Lakeline Park", city: "Cedar Park", stateCode: "TX" }),
    ).toBe("Lakeline Park, Cedar Park, TX");
  });

  it("flattens a room qualifier written with >", () => {
    expect(
      mapsQuery({
        venueName: "Leander Public Library > Annex Conference Room",
        city: "Leander",
        stateCode: "TX",
      }),
    ).toBe("Leander Public Library, Annex Conference Room, TX");
  });

  it("strips a leading dash left by an empty venue field", () => {
    expect(
      mapsQuery({ venueName: "- Lakeline Park 1510 Alexis Dr.", city: "Cedar Park", stateCode: "TX" }),
    ).toBe("Lakeline Park 1510 Alexis Dr., Cedar Park, TX");
  });

  it("matches the state as a word, not a substring", () => {
    // "Textile" must not be read as containing "TX".
    expect(mapsQuery({ venueName: "Textile Hall", city: null, stateCode: "TX" })).toBe(
      "Textile Hall, TX",
    );
  });
});

describe("mapsUrl", () => {
  it("builds an encoded Google Maps search link", () => {
    const url = mapsUrl({ venueName: "Lakeline Park", city: "Cedar Park", stateCode: "TX" });
    expect(url).toBe(
      "https://www.google.com/maps/search/?api=1&query=Lakeline%20Park%2C%20Cedar%20Park%2C%20TX",
    );
  });

  it("falls back to coordinates only when there is no text at all", () => {
    expect(mapsUrl({ venueName: null, city: null, stateCode: null, lat: 30.5, lng: -97.8 })).toBe(
      "https://www.google.com/maps/search/?api=1&query=30.5,-97.8",
    );
  });

  it("returns null when there is nothing to point at", () => {
    expect(mapsUrl({ venueName: null, city: null, stateCode: null })).toBeNull();
  });
});
