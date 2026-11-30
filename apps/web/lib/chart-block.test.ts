// South and North, Rasi and Navamsa take exactly the same space (step 0.5.2.2, D-148 item 3): one
// caption line above the chart in both styles, the South centre only "Rasi (D1)" / "Navamsa (D9)" (D-154 item 7), and a chart
// block whose height never changes when the style or the chart type is switched, so the hint, the
// switches and everything below stay where they are (since 0.5.5 the hint sits directly under the chart
// and the Index button is gone, D-158, D-161).
//
// There is no browser in these tests (adding one would be a new dependency), so the height is checked
// through what decides it: the four combinations render the same boxes (the caption grid holding BOTH
// captions, one invisible, and a 400 × 400 square at the full column width), and the CSS gives those
// boxes no size that depends on the style or the chart. The heights were also measured in the browser
// at 360, 390 and 1280 px (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { ChartDrawing } from "../app/birth-chart-section";
import { chartDateTime, SAMPLE_BIRTH, shownPlace } from "./chart-page";
import { chartAriaLabel, chartCaption, textWidthEm, type ChartKind, type ChartStyleName } from "./drawn-chart";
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

/** The boxes that take space: the caption with its two lines, then the drawing's outer tag. */
function boxes(html: string) {
  const caption = /^<div class="chart-caption" aria-hidden="true">((?:<p[^>]*>[^<]*<\/p>){2})<\/div>/.exec(html)!;
  const lines = [...caption[1]!.matchAll(/<p( class="chart-caption-spare")?>([^<]*)<\/p>/g)].map((m) => m[2]!);
  const svg = /<svg ([^>]*)>/.exec(html.slice(caption[0].length))![1]!;
  const sizing = svg.replace(/ (aria-label|data-style|data-kind)="[^"]*"/g, "");
  return { lines, sizing, after: html.slice(caption[0].length).startsWith("<svg ") };
}

describe("the chart block is the same in all four combinations", () => {
  const all = COMBOS.map(([s, k]) => ({ s, k, ...boxes(draw(s, k)) }));

  it("the same caption box (both lines in it, in the same order) and the same square drawing", () => {
    for (const b of all) {
      expect(b.after).toBe(true); // the caption sits directly above the drawing, in both styles
      expect(b.lines).toEqual(all[0]!.lines);
      expect(b.sizing).toBe(all[0]!.sizing);
    }
    expect(all[0]!.sizing).toBe('viewBox="0 0 400 400" role="img" class="drawn-chart block h-auto w-full font-sans"');
  });

  it("only the caption of the chart shown is visible; the other keeps its room (visibility, not display)", () => {
    for (const [s, k] of COMBOS) {
      const html = draw(s, k);
      const visible = [...html.matchAll(/<p>([^<]*)<\/p>/g)].map((m) => m[1]);
      expect(visible).toEqual([chartCaption(k, BIRTH, en.chart)]);
    }
    expect(css).toMatch(/\.chart-caption \{\n  display: grid;/);
    expect(css).toMatch(/\.chart-caption > p \{\n  grid-area: 1 \/ 1;/);
    expect(css).toMatch(/\.chart-caption > \.chart-caption-spare \{\n  visibility: hidden;\n\}/);
  });

  it("no CSS size depends on the style or the chart type", () => {
    expect(css).not.toMatch(/\[data-style=|\[data-kind=|north-caption/);
    expect(css).not.toMatch(/\.drawn-chart[^{]*\{[^}]*\b(height|width|aspect-ratio|margin|padding)\b/);
  });

  // The block's height = the caption's lines × 20 px + 10 px gap + the square (as wide as the column).
  // The caption box holds both texts, so its lines are those of the longer one, whatever is shown.
  it.each([
    [360, 360 - 2 * 16],
    [390, 390 - 2 * 16],
    [1280, 440],
  ])("at %i px (column %i px): equal height for South D1, South D9, North D1, North D9", (_screen, column) => {
    const heights = COMBOS.map(([s, k]) => {
      const { lines } = boxes(draw(s, k));
      const rows = Math.max(...lines.map((l) => Math.ceil((textWidthEm(l) * 13) / column)));
      return rows * 20 + 10 + column;
    });
    expect(new Set(heights).size).toBe(1);
  });
});

describe("the caption: '<chart name> · <date>, <time> · <place>'", () => {
  it("Rasi and Navamsa, R01 by searched place", () => {
    expect(chartCaption("d1", BIRTH, en.chart)).toBe("Rasi chart (D-1) · 14 Aug 1992, 6:45 AM · Chennai, Tamil Nadu, India");
    expect(chartCaption("d9", BIRTH, en.chart)).toBe("Navamsa (D-9) · 14 Aug 1992, 6:45 AM · Chennai, Tamil Nadu, India");
  });

  it("typed coordinates: 'Near …' (D-144), or the coordinates when nothing is within 50 km (D-146)", () => {
    const manual = (near: string | null | undefined): BirthInputs => ({
      ...SAMPLE_BIRTH,
      where: { kind: "manual", manual: { lat: "13.0878", lng: "80.2785", ...(near === undefined ? {} : { near }) } },
    });
    const near = { dateTime: chartDateTime(manual("Chennai, Tamil Nadu, India"), en), place: shownPlace(manual("Chennai, Tamil Nadu, India"), en) };
    expect(chartCaption("d1", near, en.chart)).toBe("Rasi chart (D-1) · 14 Aug 1992, 6:45 AM · Near Chennai, Tamil Nadu, India");
    const none = { dateTime: chartDateTime(manual(null), en), place: shownPlace(manual(null), en) };
    expect(chartCaption("d9", none, en.chart)).toBe("Navamsa (D-9) · 14 Aug 1992, 6:45 AM · 13° 05′ N · 80° 17′ E");
  });

  it("is hidden from screen readers; the drawing's aria-label keeps the full description", () => {
    for (const [s, k] of COMBOS) {
      const html = draw(s, k);
      expect(html.startsWith('<div class="chart-caption" aria-hidden="true">')).toBe(true);
      const label = chartAriaLabel(res.chart, k, s, BIRTH, en.chart);
      expect(label).toContain("14 Aug 1992, 6:45 AM, Chennai, Tamil Nadu, India.");
      expect(html).toContain(`aria-label="${label}"`);
    }
  });

  it("the South centre shows only the chart's name; the North chart has no centre text", () => {
    expect([...draw("south", "d1").matchAll(/data-centre="name">([^<]+)</g)].map((m) => m[1])).toEqual(["Rasi (D1)"]);
    expect([...draw("south", "d9").matchAll(/data-centre="name">([^<]+)</g)].map((m) => m[1])).toEqual(["Navamsa (D9)"]);
    expect(draw("north", "d1")).not.toContain("data-centre");
  });
});
