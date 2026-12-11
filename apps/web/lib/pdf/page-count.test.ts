// The PDF's page count (step 0.8.4.2, D-266, FR-DL-06) for the special cases: the sample chart, no name, a
// long name, a Tamil and a Devanagari name, names the fonts cannot print (Arabic, Chinese, mixed, an
// emoji), typed coordinates, North and South, with the defaults and
// with everything (the 29 reference births are in page-count-1/2/3.test.ts).
import { beforeAll, describe, expect, it } from "vitest";
import type { ChartOwner } from "../chart-page";
import { ALL_CHARTS, ALL_HOUSES, DEFAULT_CHARTS, initialChoices, setReadings } from "./choices";
import { check, everything, t } from "./page-count-cases";
import { sampleResult, SAMPLE_BIRTH, serveFonts } from "./test-env";

beforeAll(() => {
  serveFonts();
});

describe("the page count equals the real PDF's page count", () => {
  it("the sample chart, no name, a long name, Tamil and Devanagari names, typed coordinates, North and South", async () => {
    const owners: ChartOwner[] = [
      { kind: "sample" },
      { kind: "own" },
      { kind: "named", name: "Srinivasa Venkata Raghavendra Subrahmanya Lakshminarasimha Padmanabhan Iyengar Chandrasekharan" },
      { kind: "named", name: "கார்த்திகேயன் சௌந்தர்யா" },
      { kind: "named", name: "श्रीनिवास शर्मा" },
      // Names the fonts cannot print: "My chart" instead (D-267 item 5).
      { kind: "named", name: "فاطمة الزهراء" },
      { kind: "named", name: "王小明" },
      { kind: "named", name: "Asha فاطمة" },
      { kind: "named", name: "Asha 🌟" },
    ];
    const typed = { ...SAMPLE_BIRTH, where: { kind: "manual" as const, manual: { lat: "13.0878", lng: "80.2785", near: "Chennai, Tamil Nadu, India" } } };
    for (const owner of owners)
      for (const style of ["south", "north"] as const)
        for (const birth of [SAMPLE_BIRTH, typed])
          for (const choices of [initialChoices(sampleResult), everything(), { ...everything(), readings: false, charts: [...ALL_CHARTS] }])
            await check({ result: sampleResult, birth, owner, second: "transits", style, t, choices });
  }, 120_000);

  it("the logo on the cover (0.8.5.C, D-278) moves nothing: the sample with Houses ticked is still 15 pages", async () => {
    const choices = { ...initialChoices(sampleResult), houses: [...ALL_HOUSES] };
    expect(await check({ result: sampleResult, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second: "d9", style: "south", t, choices })).toBe(15);
  }, 60_000);

  it("the sample, facts only and with charts (0.8.7b): counted = made, for every second chart and both styles", async () => {
    const counts: Record<string, number> = {};
    for (const second of ["d9", "d10", "transits"] as const)
      for (const style of ["south", "north"] as const) {
        const facts = setReadings(initialChoices(sampleResult), false);
        counts[`facts ${second} ${style}`] = await check({ result: sampleResult, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second, style, t, choices: { ...facts, houses: [...ALL_HOUSES], dashas: [2, 3, 4], on: { ...facts.on, transits: true, panchanga: true, positions: true } } });
        counts[`charts7 ${second} ${style}`] = await check({ result: sampleResult, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second, style, t, choices: { ...initialChoices(sampleResult), charts: [...DEFAULT_CHARTS] } });
      }
    // Seven ticked, Navamsa on page 1: six charts = two pages; with Transits on page 1, seven = two pages.
    expect(counts["charts7 d9 south"]).toBe(counts["charts7 transits south"]);
  }, 120_000);
});
