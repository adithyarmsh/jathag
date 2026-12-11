// Step 0.9.8 (D-292, spec §5.5): the Moon-phase drawing's lit share from the Sun–Moon angle, at New Moon
// (Amavasya), Full Moon (Purnima) and both quarter points, with the tithi the engine gives at each.
import { lunarParts } from "@jathag/engine";
import { describe, expect, it } from "vitest";
import { elongation, moonPhase, moonPhasePath } from "./moon-phase";

describe("lit share at the four tithi points", () => {
  const sun = 120; // any Sun longitude: only the angle counts
  it.each([
    // [elongation, lit share, waxing, the tithi there]
    ["New Moon (Amavasya ends)", 359.9, 0, false, 30],
    ["first quarter (Shukla Ashtami begins)", 84 + 6, 0.5, true, 8],
    ["Full Moon (Purnima ends)", 179.9, 1, true, 15],
    ["last quarter (Krishna Ashtami begins)", 270, 0.5, false, 23],
  ] as const)("%s", (_name, e, lit, waxing, tithi) => {
    const moon = (sun + e) % 360;
    const p = moonPhase(sun, moon);
    expect(p.lit).toBeCloseTo(lit, 4);
    expect(p.waxing).toBe(waxing);
    expect(lunarParts(sun, moon).tithi).toBe(tithi);
  });
  it("in the middle of Amavasya and Purnima: almost dark, almost full", () => {
    expect(moonPhase(sun, sun + 354).lit).toBeLessThan(0.01);
    expect(moonPhase(sun, sun + 174).lit).toBeGreaterThan(0.99);
  });
  it("the angle wraps around 360°", () => {
    expect(elongation(350, 10)).toBeCloseTo(20, 9);
    expect(elongation(10, 350)).toBeCloseTo(340, 9);
  });
});

describe("the drawing", () => {
  it("New Moon: nothing lit", () => expect(moonPhasePath({ lit: 0, waxing: true }, 32, 28)).toBe(""));
  it("Full Moon: the whole disc (terminator as wide as the rim)", () => {
    expect(moonPhasePath({ lit: 1, waxing: true }, 32, 28)).toBe("M32 4A28 28 0 0 1 32 60A28 28 0 0 1 32 4Z");
  });
  it("quarters: half the disc, lit on the right when waxing and on the left when waning", () => {
    expect(moonPhasePath({ lit: 0.5, waxing: true }, 32, 28)).toBe("M32 4A28 28 0 0 1 32 60A0 28 0 0 1 32 4Z");
    expect(moonPhasePath({ lit: 0.5, waxing: false }, 32, 28)).toBe("M32 4A28 28 0 0 0 32 60A0 28 0 0 0 32 4Z");
  });
  it("crescents bow towards the lit side, gibbous Moons away from it", () => {
    expect(moonPhasePath({ lit: 0.25, waxing: true }, 32, 28)).toBe("M32 4A28 28 0 0 1 32 60A14 28 0 0 0 32 4Z");
    expect(moonPhasePath({ lit: 0.75, waxing: true }, 32, 28)).toBe("M32 4A28 28 0 0 1 32 60A14 28 0 0 1 32 4Z");
    expect(moonPhasePath({ lit: 0.25, waxing: false }, 32, 28)).toBe("M32 4A28 28 0 0 0 32 60A14 28 0 0 1 32 4Z");
    expect(moonPhasePath({ lit: 0.75, waxing: false }, 32, 28)).toBe("M32 4A28 28 0 0 0 32 60A14 28 0 0 0 32 4Z");
  });
});
