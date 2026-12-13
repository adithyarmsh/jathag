// Step 0.9.8 (D-292, spec §5.5): the home page's live sample values. The sample chart (R01) is calculated
// through the chart API's own code for two different moments; every date-dependent value must move with
// the moment, the birth facts must not, and the sky values must equal the engine's own answers.
import { calculateChartResponse, parseChartRequest } from "@jathag/api";
import { createSwephAdapter, lunarParts } from "@jathag/engine";
import { lagna } from "@jathag/content/readings/lagna";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { requestFromBirth, SAMPLE_BIRTH } from "./chart-page";
import type { Messages } from "./i18n";
import { ageAt, homeSampleView, IST_OFFSET_SECONDS, skyView, timelineView } from "./home-sample";
import { homeSampleAt } from "./server/home-sample";
import { ephemerisPath } from "./server/paths";

const t = en as unknown as Messages;
const eph = createSwephAdapter({ ephePath: ephemerisPath() });
const at = (asOf: string) => calculateChartResponse(parseChartRequest(requestFromBirth(SAMPLE_BIRTH, t)), { asOf, ephemeris: eph });

const A = "2026-12-11T06:00:00.000Z";
const B = "2031-03-01T18:30:00.000Z";

describe("live sample values (two moments)", async () => {
  const a = await homeSampleAt(A);
  const b = await homeSampleAt(B);
  it("both are worked out", () => {
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
  });
  it("the Now marker and age move", () => {
    expect(b!.timeline.now).toBeGreaterThan(a!.timeline.now);
    expect(a!.timeline.label).toBe("Now · age 34");
    expect(b!.timeline.label).toBe("Now · age 38");
  });
  it("the running periods change", () => {
    expect(a!.panel.tiers.map((x) => x.name)).not.toEqual(b!.panel.tiers.map((x) => x.name));
    expect(a!.panel.tiers[0]!.name).toBe("Jupiter Mahadasha");
    expect(b!.panel.tiers[0]!.name).toBe("Saturn Mahadasha");
    expect(a!.timeline.segments.find((s) => s.state === "now")!.short).toBe("Ju");
    expect(b!.timeline.segments.find((s) => s.state === "now")!.short).toBe("Sa");
  });
  it("Sade Sati: setting phase now, none in 2031 (with the next one's year)", () => {
    expect(a!.panel.sadeSati.kind).toBe("now");
    expect(b!.panel.sadeSati).toEqual({ kind: "none", text: expect.stringMatching(/^Not running now · next from \d{4}$/) });
  });
  it("the sky moves", () => expect(a!.sky).not.toEqual(b!.sky));
  it("birth facts stay the same", () => {
    expect(a!.chart).toEqual(b!.chart);
    expect(a!.panel.birthDay).toEqual(b!.panel.birthDay);
    expect(a!.nutshell).toEqual(b!.nutshell);
    expect(a!.timeline.segments.map((s) => s.years)).toEqual(b!.timeline.segments.map((s) => s.years));
  });
});

describe("birth facts of the sample", async () => {
  const s = (await homeSampleAt(A))!;
  it("Your birth day: Krishna Pratipada, Dhanishta, Shravana (spec §5.5)", () => {
    expect(s.panel.birthDay).toEqual({ tithi: "Krishna Pratipada", line: "1st day of the waning Moon", nakshatra: "Dhanishta", month: "Shravana" });
  });
  it("the nutshell is the Leo Lagna reading's own (lagna_05), read from the data", () => {
    expect(lagna(5)!.id).toBe("lagna_05");
    expect(s.nutshell).toEqual({ sign: "Leo", text: lagna(5)!.nutshell });
  });
  it("nine Mahadashas from birth, the first one starting at birth", () => {
    expect(s.timeline.segments).toHaveLength(9);
    expect(s.timeline.segments.map((x) => x.state)).toEqual(["done", "done", "now", "future", "future", "future", "future", "future", "future"]);
    // the last Mahadasha ends 120 dasha years after the first one began, before birth
    expect(s.timeline.segments.reduce((sum, x) => sum + x.years, 0)).toBeLessThan(120);
    expect(s.timeline.segments[0]!.years).toBeLessThan(7); // Mars, 7 years, partly gone at birth
  });
  it("the slideshow chart carries no divisional charts (only D1 and D9 are drawn)", () => {
    expect(s.chart.divisional).toEqual({});
  });
});

describe("Sky right now: equal to the engine for a fixed moment", () => {
  const r = at(A);
  const parts = lunarParts(r.transits.positions.Su.lon, r.transits.positions.Mo.lon);
  const sky = skyView(r, parts, t);
  it("sign, nakshatra and tithi from the engine, in the Panchanga section's words (0.9.7a.1.B, D-303)", () => {
    expect(sky.moon).toBe(`The Moon is in ${en.chart.signs[r.transits.positions.Mo.sign - 1]}, in the star ${en.chart.nakshatras[parts.nakshatra - 1]}`);
    expect(parts.nakshatra).toBe(r.transits.positions.Mo.nakshatra);
    // the sign is the engine's own, from the sidereal Moon longitude
    expect(r.transits.positions.Mo.sign).toBe(Math.floor(r.transits.positions.Mo.lon / 30) + 1);
  });
  it("the date of the calculation on the IST calendar (0.9.7a.1.B, D-303)", () => {
    expect(sky.date).toBe("11 Dec 2026");
    // 18:30 UTC is already the next day in India
    expect(skyView(at("2026-12-13T18:30:00.000Z"), parts, t).date).toBe("14 Dec 2026");
    expect(skyView(at("2026-12-13T18:29:00.000Z"), parts, t).date).toBe("13 Dec 2026");
  });
  it("Saturn and Jupiter: sign now and the next sign change on IST", () => {
    for (const [i, code] of (["Sa", "Ju"] as const).entries()) {
      const next = r.transits.signChanges[code].find((c) => Date.parse(c.utc) > Date.parse(A))!;
      const d = new Date(Date.parse(next.utc) + IST_OFFSET_SECONDS * 1000);
      expect(sky.planets[i]).toEqual({
        name: en.chart.bodies[code],
        sign: `in ${en.chart.signs[r.transits.positions[code].sign - 1]}`,
        until: `until ${d.getUTCDate()} ${en.lists.monthsShort[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
      });
    }
  });
  it("tithi wording: '<tithi>, the <nth> day …', Purnima and Amavasya as the Panchanga section words them", () => {
    expect(skyView(r, { tithi: 8, nakshatra: 1 }, t).tithi).toBe("Shukla Ashtami, the 8th day of the waxing Moon");
    expect(skyView(r, { tithi: 16, nakshatra: 1 }, t).tithi).toBe("Krishna Pratipada, the 1st day of the waning Moon");
    expect(skyView(r, { tithi: 15, nakshatra: 1 }, t).tithi).toBe("Purnima: Full Moon, the last day of the waxing half");
    expect(skyView(r, { tithi: 30, nakshatra: 1 }, t).tithi).toBe("Amavasya: New Moon, the last day of the waning half");
  });
  it("a failing sky leaves only the sky out", () => {
    const v = homeSampleView(r, { tithi: 1, nakshatra: 99 }, null, t);
    expect(v.sky).toBeNull();
    expect(v.panel.tiers).toHaveLength(3);
  });
});

describe("age", () => {
  const r = at(A);
  it("turns on the birthday (on the clock at birth)", () => {
    expect(ageAt(r, "2026-08-13T12:00:00Z")).toBe(33);
    expect(ageAt(r, "2026-08-14T12:00:00Z")).toBe(34);
  });
  it("the timeline's Now marker is the share of the bar from birth", () => {
    const v = timelineView(r, t);
    const birth = Date.parse(r.utc);
    const end = Date.parse(r.dashas.vimshottari.mahadashas.at(-1)!.end);
    expect(v.now).toBeCloseTo((Date.parse(A) - birth) / (end - birth), 9);
  });
});

describe("nothing date-dependent is typed into the code", () => {
  it("no year from 2020 on in the home page's files", () => {
    for (const f of ["lib/home-sample.ts", "lib/server/home-sample.ts", "app/home-sample-cached.ts", "app/home-view.tsx", "app/home-features.tsx", "app/sky-now.tsx", "app/sample-panel.tsx", "app/chart-slideshow.tsx"]) {
      const src = readFileSync(join(import.meta.dirname, "..", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
      expect(src, f).not.toMatch(/\b20[2-9]\d\b/);
    }
  });
});

// 0.9.7a.1.B (D-303): the sign comes from the Moon's own longitude, never from its nakshatra. Dhanishta
// (23rd) runs from Capricorn 23°20′ into Aquarius 6°40′: the same nakshatra must give both signs.
describe("Sky right now: the Moon's sign where its nakshatra spans two signs", () => {
  const r = at(A);
  const withMoon = (lon: number) => {
    const sign = Math.floor(lon / 30) + 1;
    const Mo = { ...r.transits.positions.Mo, lon, sign };
    return { ...r, transits: { ...r.transits, positions: { ...r.transits.positions, Mo } } } as typeof r;
  };
  it.each([
    [295, "Capricorn"],
    [302, "Aquarius"],
  ] as const)("Moon at %s° (Dhanishta) is in %s", (lon, sign) => {
    const parts = lunarParts(r.transits.positions.Su.lon, lon);
    expect(parts.nakshatra).toBe(23);
    expect(skyView(withMoon(lon), parts, t).moon).toBe(`The Moon is in ${sign}, in the star Dhanishta`);
  });
});
