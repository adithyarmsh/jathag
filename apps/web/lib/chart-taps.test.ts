// Tapping the drawn chart and the planet list beside it (step 0.5.3, D-151 items 1 and 4, FR-CH-04):
// every body's letters link to its page in all four chart combinations (out of the tab order); a tapped
// box lists exactly the bodies drawn in it; the pop-up stays inside a 360 / 390 px screen; the planet list
// is desktop-only, ten rows, D1 facts, correct links; the planet table's names link too; each planet page
// renders its sections. The click itself was checked in the browser (PR report).
import { vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {}, back: () => {} }), usePathname: () => "/" }));
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { BirthChartSection, ChartDrawing } from "../app/birth-chart-section";
import { PlanetBody } from "../app/planet-page";
import { PlanetTable } from "../app/planet-table";
import { TABLE_BODIES } from "./chart-format";
import { chartDateTime, SAMPLE_BIRTH, shownPlace } from "./chart-page";
import { boxAt, boxBodies, boxRect, tapPopupPosition, TAP_POPUP_EDGE, type TapBox } from "./chart-taps";
import { chartSigns, type ChartKind, type ChartStyleName } from "./drawn-chart";
import { listContext } from "./list-context";
import { NORTH_HOUSES } from "./north-chart";
import { planetHref, planetListRows, slugOf, type BodyCode } from "./planet-page";

const WEB = join(import.meta.dirname, "..");
const res = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: "2026-11-30T12:00:00Z" },
);
const BIRTH = { dateTime: chartDateTime(SAMPLE_BIRTH, en), place: shownPlace(SAMPLE_BIRTH, en) };
const href = (code: BodyCode) => planetHref(code, { kind: "sample" });
const COMBOS = [
  ["south", "d1"],
  ["south", "d9"],
  ["north", "d1"],
  ["north", "d9"],
] as const satisfies readonly (readonly [ChartStyleName, ChartKind])[];

describe("desktop: every body's letters link to its page, in all four combinations", () => {
  it.each(COMBOS)("%s %s", (style, kind) => {
    const html = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en, planetHref: href }));
    const links = [...html.matchAll(/<a href="([^"]+)" tabindex="-1" class="chart-planet-link" data-link="(\w+)"><text [^>]*data-code="(\w+)"/g)];
    expect(links.map((m) => m[2]).sort()).toEqual([...TABLE_BODIES].sort());
    for (const [, h, link, code] of links) {
      expect(link).toBe(code);
      expect(h).toBe(`/planet/${slugOf(code as BodyCode)}?sample`);
    }
    // still one image for screen readers, its full sentence kept
    expect(html).toMatch(/<svg [^>]*role="img" aria-label="[^"]{40,}"/);
    // without links (anywhere else) the letters stay plain text
    const plain = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en }));
    expect(plain).not.toContain("<a ");
  });
});

describe("phones: a tapped box lists exactly its bodies", () => {
  it.each(COMBOS)("%s %s: every box", (style, kind) => {
    const signs = chartSigns(res.chart, kind, en.chart);
    const seen: string[] = [];
    for (let id = 1; id <= 12; id++) {
      const box: TapBox = { style, id };
      const r = boxRect(box);
      // a point well inside the box (South: the middle; North: its label centre) finds that box
      const probe = style === "south" ? [r.x + r.width / 2, r.y + r.height / 2] : northCentre(id);
      expect(boxAt(style, probe[0]!, probe[1]!), `${style} ${id}`).toEqual(box);
      const bodies = boxBodies(res.chart, kind, box, en.chart);
      seen.push(...bodies.map((b) => b.code));
      // the same bodies the drawing puts in that box
      const drawn = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en }));
      const group = new RegExp(`<g [^>]*data-${style === "south" ? "sign" : "house"}="${id}"[^>]*>([\\s\\S]*?)</g>`).exec(drawn)![1]!;
      expect(bodies.map((b) => b.code), `${style} ${kind} ${id}`).toEqual([...group.matchAll(/data-code="(\w+)"/g)].map((m) => m[1]));
    }
    expect(seen.sort()).toEqual([...TABLE_BODIES].sort());
    expect(signs).toHaveLength(12);
  });

  it("the South centre is no box", () => {
    expect(boxAt("south", 200, 200)).toBeNull();
    expect(boxAt("south", -1, 10)).toBeNull();
  });

  it.each([360, 390])("the pop-up stays inside a %i px screen for every box", (width) => {
    const chartPx = width - 32; // full width minus the page's 16 px sides
    const k = chartPx / 400;
    for (const style of ["south", "north"] as const) {
      for (let id = 1; id <= 12; id++) {
        const r = boxRect({ style, id });
        const box = { top: 300 + r.y * k, bottom: 300 + (r.y + r.height) * k, left: 16 + r.x * k };
        const p = tapPopupPosition(box, { width, height: 780 }, 180);
        expect(p.left).toBeGreaterThanOrEqual(TAP_POPUP_EDGE);
        expect(p.left + p.width).toBeLessThanOrEqual(width - TAP_POPUP_EDGE);
      }
    }
  });

  it("goes above its box when there is no room below", () => {
    expect(tapPopupPosition({ top: 600, bottom: 700, left: 20 }, { width: 390, height: 780 }, 180).top).toBe(414);
    expect(tapPopupPosition({ top: 100, bottom: 200, left: 20 }, { width: 390, height: 780 }, 180).top).toBe(206);
  });
});

/** The centroid of a North house's outline (inside it: the outlines are convex). */
function northCentre(house: number): [number, number] {
  const poly = NORTH_HOUSES[house]!.polygon;
  return [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
}

describe("the planet list beside the chart (D-151 item 1)", () => {
  const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en, planetHref: href }));
  const list = /<div class="planet-list hidden lg:block">([\s\S]*?)<\/ul><\/div>/.exec(html);

  it("desktop only (hidden below 1024 px), under a gold-underlined sub-heading", () => {
    expect(list).not.toBeNull();
    expect(list![1]).toContain('class="planet-list-heading sub-heading">Planets</h2>');
  });

  it("ten rows, Lagna first, D1 facts, each a link to its page; full sign names first", () => {
    const rows = [...list![1]!.matchAll(/<a class="planet-row" href="([^"]+)"><span class="planet-row-text">([^<]+)<\/span><span class="planet-row-measure" aria-hidden="true">([^<]+)<\/span>/g)].map((m) => [m[1], m[2], m[3]]);
    expect(rows).toEqual(planetListRows(res.chart, en).map((r) => [href(r.code), r.text, r.text]));
    expect(rows[0]![1]).toBe("Lagna · Leo · 1st");
    expect(rows.find((r) => r[0]!.includes("saturn"))![1]).toBe("Saturn · Capricorn · 6th (R)");
    expect(rows.find((r) => r[0]!.includes("rahu"))![1]).not.toContain("(R)");
    expect(planetListRows(res.chart, en).find((r) => r.code === "Sa")!.short).toBe("Saturn · Cap · 6th (R)");
  });

  it("two columns of five: Lagna … Mercury, then Jupiter … Ketu (the list fills columns first)", () => {
    expect(list![0]).toContain('class="planet-list-grid mt-3"');
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    const grid = /\n\.planet-list-grid \{([^}]*)\}/.exec(css)![1]!;
    expect(grid).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(grid).toContain("grid-template-rows: repeat(5, auto);");
    expect(grid).toContain("grid-auto-flow: column;");
    // one line per row: no wrapping; the measuring copy is clipped inside its row (D-119)
    expect(/\n\.planet-row-text \{([^}]*)\}/.exec(css)![1]).toContain("white-space: nowrap;");
    expect(css).toMatch(/\n\.planet-row \{\n  position: relative;\n  overflow: hidden;/);
  });

  it("built from the D1 chart, never the chart type shown", () => {
    const src = readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8");
    expect(src).toContain("planetListRows(chart, t)");
    expect(planetListRows.length).toBe(2);
  });

  it("no list without planet links (anywhere but the chart page)", () => {
    const plain = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en }));
    expect(plain).not.toContain("planet-list");
  });
});

describe("the planet table's names link to their pages (spec §6.9)", () => {
  it("all ten, the Lagna included", () => {
    const html = renderToStaticMarkup(createElement(PlanetTable, { result: res, t: en, labelledBy: "planets-title", planetHref: href }));
    const links = [...html.matchAll(/<th scope="row"><a class="table-planet-link" href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
    expect(links).toEqual(TABLE_BODIES.map((c) => [href(c), en.chart.bodies[c]]));
  });
});

describe("each planet page renders its sections", () => {
  const ctx = listContext(res, en);
  it.each(TABLE_BODIES.map((c) => [c] as const))("%s", (code) => {
    const html = renderToStaticMarkup(createElement(PlanetBody, { code, ctx, owner: { kind: "sample" }, link: { kind: "sample" }, t: en }));
    expect(html).toContain(`>${en.chart.bodies[code]} <span class="planet-other-name">${en.planetPage.otherNames[code]}</span></h1>`);
    expect(html).toContain(en.planetPage.natures[code].replace(/'/g, "&#x27;"));
    expect(html).toContain("What this placement means");
    expect(html).toContain("Coming soon");
    const isLagna = code === "La";
    expect(html.includes("is linked to</h2>")).toBe(!isLagna);
    expect(html.includes("and your timing</h2>")).toBe(!isLagna);
    expect(html.includes('href="/chart?sample#sade-sati"')).toBe(code === "Sa");
    expect(html.includes('href="/chart?sample#transits"')).toBe(["Ju", "Sa", "Ra", "Ke"].includes(code));
    // "i" pop-ups on at most four tiles
    expect((html.match(/class="info-button"/g) ?? []).length).toBeLessThanOrEqual(4);
    // no reading words: "retrograde" never for Rahu/Ketu
    if (code === "Ra" || code === "Ke") expect(html).not.toMatch(/was <strong[^>]*>retrograde/);
    if (isLagna) expect(html).toContain('<a class="inline-link" href="/planet/sun?sample">Sun, in the 12th house (Cancer)</a>');
  });
});
