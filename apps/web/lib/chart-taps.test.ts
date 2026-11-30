// The drawn chart's boxes and the planet list beside it (steps 0.5.3 and 0.5.4, D-151 item 1, D-154,
// FR-CH-04): in all four chart combinations every box is one target for its house (a point inside it finds
// that house; it holds that house's bodies); the drawing stays one image, followed by twelve house buttons
// in house order; the 0.5.3 letter links and box pop-up are gone; the hint under the chart; the planet list
// is desktop-only, ten rows, D1 facts, correct links; the planet table's names link too; each planet page
// renders its sections. Clicks, taps and the card itself were checked in the browser (PR report).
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
import { PlanetBody } from "../app/planet-page";
import { PlanetTable } from "../app/planet-table";
import { TABLE_BODIES } from "./chart-format";
import { chartDateTime, SAMPLE_BIRTH, shownPlace } from "./chart-page";
import { boxAt, boxOfHouse, boxRect, houseAt, houseOfBox } from "./chart-taps";
import { boxBodiesText } from "./house-card";
import { NorthChart } from "../app/north-chart";
import { SouthChart } from "../app/south-chart";
import { chartSigns, type ChartKind, type ChartStyleName } from "./drawn-chart";
import { listContext } from "./list-context";
import { NORTH_HOUSES } from "./north-chart";
import { planetHref, planetListRows, type BodyCode } from "./planet-page";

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
    const html = renderToStaticMarkup(createElement(ChartDrawing, { chart: res.chart, kind, style, birth: BIRTH, t: en, result: res, planetHref: href }));
    expect(html).toMatch(/<svg [^>]*role="img" aria-label="[^"]{40,}"/);
    // no links inside the drawing any more (the 0.5.3 letter links are gone)
    const svg = /<svg[\s\S]*<\/svg>/.exec(html)![0];
    expect(svg).not.toMatch(/<a |tabindex/);
    const group = /<div class="chart-box-keys" role="group" aria-label="Houses of this chart">([\s\S]*?)<\/div>/.exec(html)!;
    expect(group).not.toBeNull();
    const buttons = [...group[1]!.matchAll(/<button type="button" class="chart-box-key" data-house="(\d+)">([^<]+)<\/button>/g)];
    expect(buttons.map((b) => Number(b[1]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const [, h, name] of buttons) expect(name!.replace(/&#x27;/g, "'")).toBe(boxBodiesText(res.chart, kind, Number(h), en));
    if (kind === "d1") {
      expect(buttons[0]![2]).toBe("1st house, Leo: Lagna, Jupiter and Venus");
      expect(buttons[6]![2]).toBe("7th house, Aquarius: Moon");
      expect(buttons[2]![2]).toBe("3rd house, Libra: no planets");
    }
    // without the chart response (anywhere but the chart page) the drawing has no buttons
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

describe("the hint under the chart (spec §7.4)", () => {
  it("both lines in the page, CSS shows Tap on touch screens and Click with a mouse; only on the chart page", () => {
    const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en, planetHref: href }));
    expect(html).toContain('<p class="chart-hint"><span class="chart-hint-tap">Tap any box to open that house.</span><span class="chart-hint-click">Click any box to open that house.</span></p>');
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\n  \.chart-hint-tap \{\n    display: none;/);
    const plain = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en }));
    expect(plain).not.toContain("chart-hint");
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
