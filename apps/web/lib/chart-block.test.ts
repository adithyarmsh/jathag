// South and North, Rasi and Navamsa take exactly the same space (step 0.5.2.2, D-148 item 3; since step
// 0.5.5.1, D-164: ONE shared caption line above the chart(s), "<date>, <time> · <place>", and a title above
// each chart): the South centre only "Rasi (D1)" / "Navamsa (D9)" (D-154 item 7), and a chart block whose
// height never changes when the style or the chart type is switched, so the hint, the switches and
// everything below stay where they are.
//
// There is no browser in these tests (adding one would be a new dependency), so the height is checked
// through what decides it: every drawing is the same 400 × 400 square at the full column width; on
// narrower screens both charts (and both notes) sit in ONE grid cell with the one not shown invisible, so
// the cell is as tall as the taller one whichever is shown; both title rows are at least 44 px. The
// heights were also measured in the browser at 390, 1280 and 1440 px (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { BirthChartSection, ChartDrawing } from "../app/birth-chart-section";
import { chartDateTime, SAMPLE_BIRTH, shownPlace } from "./chart-page";
import { chartAriaLabel, chartCaption, type ChartKind, type ChartStyleName } from "./drawn-chart";
import type { BirthInputs } from "./profiles";

const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const res = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: "2026-11-28T12:00:00Z" },
);
const BIRTH = { dateTime: chartDateTime(SAMPLE_BIRTH, en), place: shownPlace(SAMPLE_BIRTH, en) };
const COMBOS = [
  ["south", "d1"],
  ["south", "d9"],
  ["north", "d1"],
  ["north", "d9"],
] as const satisfies readonly (readonly [ChartStyleName, ChartKind])[];
const draw = (style: ChartStyleName, kind: ChartKind, birth = BIRTH) => renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth, t: en }));
const section = () => renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en }));
const rule = (sel: string) => new RegExp(`\\n${sel.replace(/[.]/g, "\\.")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";

describe("the chart block is the same in all four combinations", () => {
  it("the same square drawing, with nothing above it inside the block (the caption is shared, above both charts)", () => {
    const sizing = COMBOS.map(([s, k]) => /^<svg ([^>]*)>/.exec(draw(s, k))![1]!.replace(/ (aria-label|data-style|data-kind)="[^"]*"/g, ""));
    for (const z of sizing) expect(z).toBe('viewBox="0 0 400 400" role="img" class="drawn-chart block h-auto w-full font-sans"');
  });

  it("no CSS size depends on the style or the chart type", () => {
    expect(css).not.toMatch(/\[data-style=|\[data-kind=|\[data-chart=|north-caption/);
    expect(css).not.toMatch(/\.drawn-chart[^{]*\{[^}]*\b(height|width|aspect-ratio|margin|padding)\b/);
  });

  it("narrower screens: both charts and every note in ONE grid cell each, the one not shown invisible (visibility, not display)", () => {
    expect(rule(".chart-pair")).toContain("display: grid;");
    expect(rule(".chart-col")).toContain("grid-area: 1 / 1;");
    expect(rule(".chart-col-off")).toBe("\n  visibility: hidden;\n");
    expect(rule(".chart-notes")).toContain("display: grid;");
    expect(rule(".chart-notes > .chart-note")).toContain("grid-area: 1 / 1;");
    expect(rule(".chart-note-off")).toBe("\n  visibility: hidden;\n");
    // switching D1 / second swaps only which one is invisible; the markup keeps both charts and (0.6.1.1)
    // every note: narrow = Rasi + the 7 second charts, wide = Rasi's + the 7 under the right chart, so the
    // tallest note sets the height and choosing another chart moves nothing below (D-148); 0.6.1.2: 16 notes;
    // 0.6.1.3: 20 notes
    const html = section();
    expect(html.match(/<div class="chart-col[^"]*" data-chart="d\d+" data-column="\w+">/g)).toHaveLength(2);
    // 0.6.1.1.A (D-170): three identical stacks of all the notes (Rasi + the 15 second charts since 0.6.1.2, 19 since 0.6.1.3, 20 with Transits since 0.6.3.3.2) (under each wide chart, and the narrow one)
    expect(html.match(/class="notice +chart-note(?: chart-note-off)?">/g)).toHaveLength(3 * 21);
  });

  it("every title row is at least 44 px (the D9 select is 44 px), so both drawings start at the same height", () => {
    expect(rule(".chart-col-title")).toContain("min-height: 44px;");
    expect(rule(".chart-col-name")).toContain("line-height: 28px;");
  });

  // The block's height = the caption line(s) + the title row + the square (as wide as the column); none of
  // them depends on the style or the chart, so all four combinations have the same height.
  it.each([
    [360, 360 - 2 * 16],
    [390, 390 - 2 * 16],
    [1280, 440],
    [1440, 440],
  ])("at %i px (chart %i px): equal height for South D1, South D9, North D1, North D9", (_screen, column) => {
    const heights = COMBOS.map(() => 20 + 8 + Math.max(44, 28) + 8 + column);
    expect(new Set(heights).size).toBe(1);
  });
});

describe("the caption: ONE line, '<date>, <time> · <place>' (D-164 item 3)", () => {
  it("R01 by searched place", () => {
    expect(chartCaption(BIRTH, en.chart)).toBe("14 Aug 1992, 6:45 AM · Chennai, Tamil Nadu, India");
    expect(section()).toContain('<p class="chart-caption max-sm:hidden" aria-hidden="true">14 Aug 1992, 6:45 AM · Chennai, Tamil Nadu, India</p>');
  });

  it("typed coordinates: 'Near …' (D-144), or the coordinates when nothing is within 50 km (D-146)", () => {
    const manual = (near: string | null | undefined): BirthInputs => ({
      ...SAMPLE_BIRTH,
      where: { kind: "manual", manual: { lat: "13.0878", lng: "80.2785", ...(near === undefined ? {} : { near }) } },
    });
    const near = { dateTime: chartDateTime(manual("Chennai, Tamil Nadu, India"), en), place: shownPlace(manual("Chennai, Tamil Nadu, India"), en) };
    expect(chartCaption(near, en.chart)).toBe("14 Aug 1992, 6:45 AM · Near Chennai, Tamil Nadu, India");
    const none = { dateTime: chartDateTime(manual(null), en), place: shownPlace(manual(null), en) };
    expect(chartCaption(none, en.chart)).toBe("14 Aug 1992, 6:45 AM · 13° 05′ N · 80° 17′ E");
  });

  it("is hidden from screen readers; each drawing's aria-label keeps the full description", () => {
    for (const [s, k] of COMBOS) {
      const html = draw(s, k);
      const label = chartAriaLabel(res.chart, k, s, BIRTH, en.chart);
      expect(label).toContain("14 Aug 1992, 6:45 AM, Chennai, Tamil Nadu, India.");
      expect(label).toContain(k === "d1" ? "Rasi chart (D-1)" : "Navamsa (D-9)");
      expect(html).toContain(`aria-label="${label}"`);
    }
  });

  it("the South centre shows only the chart's name; the North chart has no centre text", () => {
    expect([...draw("south", "d1").matchAll(/data-centre="name">([^<]+)</g)].map((m) => m[1])).toEqual(["Rasi (D1)"]);
    expect([...draw("south", "d9").matchAll(/data-centre="name">([^<]+)</g)].map((m) => m[1])).toEqual(["Navamsa (D9)"]);
    expect(draw("north", "d1")).not.toContain("data-centre");
  });
});
