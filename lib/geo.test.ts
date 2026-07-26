import { describe, expect, it } from "vitest";
import { distanceMiles } from "@/lib/geo";

const LEANDER = { lat: 30.5788, lng: -97.8531 };

describe("distanceMiles", () => {
  it("is zero for identical points", () => {
    expect(distanceMiles(LEANDER, LEANDER)).toBeCloseTo(0, 5);
  });

  it("matches a known distance (Leander → downtown Austin ≈ 22 mi)", () => {
    const austin = { lat: 30.2672, lng: -97.7431 };
    const d = distanceMiles(LEANDER, austin);
    expect(d).toBeGreaterThan(20);
    expect(d).toBeLessThan(25);
  });

  it("is symmetric", () => {
    const b = { lat: 30.5052, lng: -97.8203 };
    expect(distanceMiles(LEANDER, b)).toBeCloseTo(distanceMiles(b, LEANDER), 6);
  });
});
