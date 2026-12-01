// The drawn chart's boxes (step 0.5.4, D-154, FR-CH-04) and the planet table's names (step 0.5.5, D-158,
// spec §6.9): in all four chart combinations every box is one target for its house (a point inside it finds
// that house; it holds that house's bodies); the drawing stays one image, followed by twelve house buttons
// in house order; the 0.5.3 letter links and box pop-up are gone; the hint directly under the chart; the
// planet list beside the chart and the planet pages are gone (D-158); the planet table's names are buttons
// that open the house card. Step 0.5.5.1 (D-164): both charts on the page, each with its own named group of
// house buttons, and the hover outline's geometry (never cut off at the drawing's edge). Clicks, taps and
// the cards themselves were checked in the browser (PR report).
import { vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {}, back: () => {} }), usePathname: () => "/" }));
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { BirthChartSection, ChartDrawing } from "../app/birth-chart-section";
import { PlanetTable } from "../app/planet-table";
import { TABLE_BODIES } from "./chart-format";
import { chartDateTime, SAMPLE_BIRTH, shownPlace } from "./chart-page";
import { boxAt, boxOfHouse, boxRect, houseAt, houseOfBox, LIFT_SCALE, OUTLINE_REACH_PX, OUTLINE_STROKE_PX, outlineReach } from "./chart-taps";
import { boxBodiesText } from "./house-card";
import { NorthChart } from "../app/north-chart";
import { SouthChart } from "../app/south-chart";
import { chartSigns, type ChartKind, type ChartStyleName } from "./drawn-chart";
import { NORTH_HOUSES } from "./north-chart";

const WEB = join(import.meta.dirname, "..");
const res = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: "2026-11-30T12:00:00Z" },
);
const BIRTH = { dateTime: chartDateTime(SAMPLE_BIRTH, en), place: shownPlace(SAMPLE_BIRTH, en) };
const COMBOS = [
  ["south", "d1"],
  ["south", "d9"],
  ["north", "d1"],
  ["north", "d9"],
] as const satisfies readonly (readonly [ChartStyleName, ChartKind])[];

describe("every box is one target that opens its house (D-154 item 2, spec §7.4)", () => {
  it.each(COMBOS)("%s %s: a point inside each box finds its house; the box shows that house's bodies", (style, kind) => {
    const drawn = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en }));
    const seen: string[] = [];
    for (let house = 1; house <= 12; house++) {
      const box = boxOfHouse(res.chart, kind, style, house);
      expect(houseOfBox(res.chart, kind, box)).toBe(house);
      const r = boxRect(box);
      // a point well inside the box (South: the middle; North: its outline's centre) finds that house
      const probe = style === "south" ? [r.x + r.width / 2, r.y + r.height / 2] : northCentre(box.id);
      expect(houseAt(res.chart, kind, style, probe[0]!, probe[1]!), `${style} ${kind} ${house}`).toBe(house);
      expect(boxAt(style, probe[0]!, probe[1]!)).toEqual(box);
      // the box drawn for that house holds exactly the bodies of the house's sign
      const group = new RegExp(`<g [^>]*data-house="${house}"[^>]*>([\\s\\S]*?)</g>`).exec(drawn)![1]!;
      const codes = [...group.matchAll(/data-code="(\w+)"/g)].map((m) => m[1]!);
      const sign = chartSigns(res.chart, kind, en.chart).find((s) => s.house === house)!;
      expect(codes).toEqual(sign.bodies.map((b) => b.code));
      seen.push(...codes);
    }
    expect(seen.sort()).toEqual([...TABLE_BODIES].sort());
  });

  it("the South centre and the outside are no box", () => {
    expect(boxAt("south", 200, 200)).toBeNull();
    expect(houseAt(res.chart, "d1", "south", 150, 250)).toBeNull();
    expect(boxAt("south", -1, 10)).toBeNull();
    expect(boxAt("north", 400, 10)).toBeNull();
  });

  it.each(COMBOS)("%s %s: one image for screen readers, then twelve house buttons, Lagna's house first", (style, kind) => {
    const html = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en, boxes: true }));
    expect(html).toMatch(/<svg [^>]*role="img" aria-label="[^"]{40,}"/);
    // no links inside the drawing any more (the 0.5.3 letter links are gone)
    const svg = /<svg[\s\S]*<\/svg>/.exec(html)![0];
    expect(svg).not.toMatch(/<a |tabindex/);
    // each chart's buttons in their own named group (step 0.5.5.1: both charts can be on the page)
    const groupName = kind === "d1" ? "Houses of the Rasi chart" : "Houses of the Navamsa chart";
    const group = new RegExp(`<div class="chart-box-keys" role="group" aria-label="${groupName}">([\\s\\S]*?)<\\/div>`).exec(html)!;
    expect(group).not.toBeNull();
    const buttons = [...group[1]!.matchAll(/<button type="button" class="chart-box-key" data-house="(\d+)">([^<]+)<\/button>/g)];
    expect(buttons.map((b) => Number(b[1]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const [, h, name] of buttons) expect(name!.replace(/&#x27;/g, "'")).toBe(boxBodiesText(res.chart, kind, Number(h), en));
    if (kind === "d1") {
      expect(buttons[0]![2]).toBe("1st house, Leo: Lagna, Jupiter and Venus");
      expect(buttons[6]![2]).toBe("7th house, Aquarius: Moon");
      expect(buttons[2]![2]).toBe("3rd house, Libra: no planets");
    }
    // D9 names start with "Navamsa" (step 0.5.5.1), so no D9 name equals a D1 name
    else for (const [, , name] of buttons) expect(name).toMatch(/^Navamsa (1st|2nd|3rd|\d+th) house, /);
    // anywhere but the chart page the drawing has no buttons
    const plain = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en }));
    expect(plain).not.toContain("chart-box-key");
  });

  it("the 0.5.3 box pop-up and the click-on-letters are gone", () => {
    expect(existsSync(join(WEB, "app/chart-taps.tsx"))).toBe(false);
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).not.toMatch(/tap-popup|tap-row|chart-planet-link/);
    expect(en.chartPage).not.toHaveProperty("chartTap");
    for (const f of ["app/south-chart.tsx", "app/north-chart.tsx", "app/birth-chart-section.tsx"]) expect(readFileSync(join(WEB, f), "utf8")).not.toMatch(/PlanetLetters|linkFor|ChartTaps/);
  });

  it("a lifted box: drawn once more on top, aria-hidden, with the focus mark only for keyboard focus", () => {
    for (const style of ["south", "north"] as const) {
      const label = "x";
      const draw = (focus: boolean) =>
        renderToStaticMarkup(
          style === "south"
            ? createElement(SouthChart, { chart: res.chart, kind: "d1", centre: "Rasi (D1)", label, t: en.chart, active: { house: 7, focus } })
            : createElement(NorthChart, { chart: res.chart, kind: "d1", label, t: en.chart, active: { house: 7, focus } }),
        );
      const hover = draw(false);
      expect(hover).toMatch(/aria-hidden="true"[^>]*>[\s\S]*data-lift="7"/);
      expect(hover).not.toContain("data-focus");
      expect(hover.match(/data-code="Mo"/g)).toHaveLength(2);
      expect(draw(true)).toContain('data-focus=""');
    }
  });
});

describe("the hint directly under the chart (spec §6.3 item 4, D-161 item 2)", () => {
  it("both lines in the page, CSS shows Tap on touch screens and Click with a mouse; centred", () => {
    const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en }));
    expect(html).toContain('<p class="chart-hint"><span class="chart-hint-tap">Tap any box to open that house.</span><span class="chart-hint-click">Click any box to open that house.</span></p>');
    // right after the charts (each with its house buttons, and on wide screens its note), before the switches
    // the hint follows the chart pair (the second column ends with its note stack, step 0.6.1.1.A)
    expect(html).toMatch(/<div class="chart-notes pair-only">[\s\S]*?<\/div><\/div><\/div><\/div><p class="chart-hint">[\s\S]*?<\/p><div class="birth-chart-controls">/);
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\n  \.chart-hint-tap \{\n    display: none;/);
    expect(/\n\.chart-hint \{([^}]*)\}/.exec(css)![1]).toContain("text-align: center;");
  });
});

/** The centroid of a North house's outline (inside it: the outlines are convex). */
function northCentre(house: number): [number, number] {
  const poly = NORTH_HOUSES[house]!.polygon;
  return [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
}

describe("the planet list beside the chart and the planet pages are gone (D-158)", () => {
  it("no planet list, no planet page code, no planet-page words", () => {
    const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en }));
    expect(html).not.toMatch(/planet-list|planet-row|\/planet\//);
    for (const f of ["app/planet-page.tsx", "lib/planet-page.ts", "app/planet/[slug]/page.tsx"]) expect(existsSync(join(WEB, f)), f).toBe(false);
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).not.toMatch(/\.planet-(list|row|select|facts|area|timing|other-name)\b|\.back-link|\.inline-link/);
    expect(en).not.toHaveProperty("planetPage");
    expect(en.chartPage).not.toHaveProperty("planetList");
  });
});

describe("the planet table's names open the house card (spec §6.9, D-158)", () => {
  it("all ten, the Lagna included, are buttons (no links)", () => {
    const html = renderToStaticMarkup(createElement(PlanetTable, { result: res, t: en, labelledBy: "planets-title", onPlanet: () => {} }));
    const names = [...html.matchAll(/<th scope="row"><button type="button" class="table-planet-link" data-planet="(\w+)" aria-haspopup="dialog">([^<]+)<\/button>/g)].map((m) => [m[1], m[2]]);
    expect(names).toEqual(TABLE_BODIES.map((c) => [c, en.chart.bodies[c]]));
    expect(html).not.toContain("<a ");
  });

  it("without onPlanet (anywhere but the chart page) the names are plain text", () => {
    const html = renderToStaticMarkup(createElement(PlanetTable, { result: res, t: en, labelledBy: "planets-title" }));
    expect(html).not.toContain("table-planet-link");
  });

  it("the chart page opens the D1 house the planet sits in, with its opener (the Lagna: the 1st house)", () => {
    const src = readFileSync(join(WEB, "app/chart-page.tsx"), "utf8");
    expect(src).toContain('kind: "d1",');
    expect(src).toContain("house: result.chart.bodies[code].house,");
    expect(src).toContain('planet: code === "La" ? null : code,');
    expect(src).toContain("focusBack: () => button,");
    expect(res.chart.bodies.La.house).toBe(1);
  });
});

describe("both charts on the page (step 0.5.5.1, D-164): every box of both opens its house; buttons for both", () => {
  const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en }));

  it("two groups of twelve hidden house buttons, Rasi first, then Navamsa; all 24 names differ", () => {
    const groups = [...html.matchAll(/<div class="chart-box-keys" role="group" aria-label="([^"]+)">([\s\S]*?)<\/div>/g)];
    expect(groups.map((g) => g[1])).toEqual(["Houses of the Rasi chart", "Houses of the Navamsa chart"]);
    const names = groups.flatMap((g) => [...g[2]!.matchAll(/data-house="\d+">([^<]+)<\/button>/g)].map((m) => m[1]!));
    expect(names).toHaveLength(24);
    expect(new Set(names).size).toBe(24);
    expect(names[12]).toBe(boxBodiesText(res.chart, "d9", 1, en).replace(/'/g, "&#x27;"));
  });

  it.each(COMBOS)("%s %s: a point inside every box finds that box's house, in the chart it belongs to", (style, kind) => {
    for (let house = 1; house <= 12; house++) {
      const r = boxRect(boxOfHouse(res.chart, kind, style, house));
      const [x, y] = style === "south" ? [r.x + r.width / 2, r.y + r.height / 2] : northCentre(house);
      expect(houseAt(res.chart, kind, style, x, y)).toBe(house);
    }
  });
});

describe("the hover outline shows on all four sides of every box (step 0.5.5.1, D-164 item 7, spec §7.4)", () => {
  const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
  const rule = (sel: string) => new RegExp(`\\n${sel.replace(/[.[\]]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";

  it("the lift and the strokes are the ones the geometry uses", () => {
    expect(css).toMatch(new RegExp(`@keyframes chart-box-lift \\{\\n  from \\{ scale: 1; \\}\\n  to \\{ scale: ${LIFT_SCALE}; \\}`));
    expect(rule(".chart-box-lift")).toContain("transform-box: fill-box;");
    expect(rule(".chart-box-lift")).toContain("transform-origin: center;");
    expect(rule(".chart-lift-outline")).toContain("stroke-width: 2px;");
    expect(rule(".chart-lift-outline")).toContain("vector-effect: non-scaling-stroke;");
    expect(css).toContain(`.chart-box-lift[data-focus] .chart-lift-outline {\n  stroke: var(--focus);\n  stroke-width: ${OUTLINE_STROKE_PX}px;`);
  });

  // The bug: a box on the chart's edge, lifted, reached past the drawing, and the SVG cut it off there.
  it.each(COMBOS)("%s %s: edge boxes reach past the drawing (so they need the room), never more than OUTLINE_REACH_PX", (style, kind) => {
    let widest = 0;
    let sides = 0;
    for (let house = 1; house <= 12; house++) {
      const box = boxOfHouse(res.chart, kind, style, house);
      for (const px of [328, 358, 440, 520]) {
        const reach = outlineReach(box, px);
        widest = Math.max(widest, reach.top, reach.right, reach.bottom, reach.left);
        sides |= (reach.top > 0 ? 1 : 0) | (reach.right > 0 ? 2 : 0) | (reach.bottom > 0 ? 4 : 0) | (reach.left > 0 ? 8 : 0);
      }
    }
    expect(sides).toBe(15); // some box reaches past each of the four edges
    expect(widest).toBeGreaterThan(1);
    expect(widest).toBeLessThanOrEqual(OUTLINE_REACH_PX);
  });

  it("the drawing does not cut it off, and nothing around it does either", () => {
    expect(rule(".drawn-chart")).toContain("overflow: visible;");
    for (const sel of [".birth-chart", ".chart-pair", ".chart-col", ".birth-chart-drawing", ".chart-section"]) {
      expect(rule(sel), sel).not.toMatch(/overflow|clip-path|contain:/);
    }
    // the room around the drawing is at least the reach: 8 px title gap above, 10+ px below, 16+ px at the sides
    expect(rule(".chart-col-title")).toMatch(/margin-bottom: (\d+)px;/);
    expect(Number(/margin-bottom: (\d+)px;/.exec(rule(".chart-col-title"))![1])).toBeGreaterThanOrEqual(OUTLINE_REACH_PX);
    expect(Number(/margin-top: (\d+)px;/.exec(rule(".chart-hint"))![1])).toBeGreaterThanOrEqual(OUTLINE_REACH_PX);
    expect(Number(/margin-top: (\d+)px;/.exec(rule(".chart-note"))![1])).toBeGreaterThanOrEqual(OUTLINE_REACH_PX);
  });

  it("no room was taken from the chart: still a 400 × 400 drawing at the full column width", () => {
    for (const [style, kind] of COMBOS) {
      const html = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en }));
      expect(html).toMatch(/^<svg viewBox="0 0 400 400" [^>]*class="drawn-chart block h-auto w-full font-sans"/);
    }
  });
});
