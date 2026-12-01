// Divisional charts part 1 (step 0.6.1.1, D-167, D-168, spec §6.3, §7.5): D2, D3, D4, D7, D10, D12 as the
// right-hand chart.
// 1. All 29 reference births through the chart API: every body drawn in the sign JHora's answer key gives
//    (expected/RNN.json → divisional), houses counted from THAT chart's Lagna (the engine's houses agree),
//    lords, (R) as in the D1 and never on Rahu/Ketu, the same in the South boxes and the North houses.
// 2. House cards from every box of each new chart: facts only, the right eyebrow, title, note at the top,
//    the lord and where it sits in that chart, the planets in it, the closing line.
// 3. The dropdown's groups and order, the default (Navamsa) on every entry path, nothing stored or put in
//    the address; the phone control (second half follows the choice, only the ▾ opens the list).
// 4. The words exactly (notes, Compare charts line, names), and the centre name's one-step shrink.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { BirthChartSection } from "../app/birth-chart-section";
import { HouseCardBody } from "../app/house-card";
import { SouthChart } from "../app/south-chart";
import {
  chartAriaLabel,
  chartCentreName,
  chartSigns,
  chartTitle,
  DEFAULT_SECOND,
  longSwitchLabel,
  SECOND_CHART_GROUPS,
  signIn,
  VARGA_KINDS,
  type BodyCode,
  type VargaKind,
} from "./drawn-chart";
import { boxBodiesText, houseCardView } from "./house-card";
import { listContext, GRAHA_ORDER } from "./list-context";
import { northChartHouses } from "./north-chart";
import { centreNameFont, centreNameWidth, CENTRE_NAME_FONT, CENTRE_NAME_FONT_SMALL, southChartBoxes } from "./south-chart";

const WEB = join(import.meta.dirname, "..");
const REF = join(WEB, "../../tests/reference");
type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = JSON.parse(readFileSync(join(REF, "births.json"), "utf8")).births;
const expected = (id: string) => JSON.parse(readFileSync(join(REF, "expected", `${id}.json`), "utf8")) as { divisional: Record<string, Record<BodyCode, number>> };
const responseOf = (b: Birth): ChartResponse =>
  calculateChartResponse(
    { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
    { asOf: "2026-11-30T12:00:00Z" },
  );
const BODIES: BodyCode[] = ["La", "Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"];
const SIGN_LORD: BodyCode[] = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"];
const n = (k: VargaKind) => Number(k.slice(1));
const ord = (h: number) => en.chart.southChart.ordinals[h - 1]!;
const signName = (s: number) => en.chart.signs[s - 1]!;
const plain = (s: string) => s.replace(/[[\]]/g, "");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("all 29 reference births: the six charts as drawn = the JHora answer key (test 1, 2)", () => {
  it("covers 29 births and exactly D2, D3, D4, D7, D10, D12", () => {
    expect(births).toHaveLength(29);
    expect(VARGA_KINDS).toEqual(["d2", "d3", "d4", "d7", "d10", "d12"]);
  });

  it.each(births.map((b) => [b.id, b] as const))("%s", (id, b) => {
    const chart = responseOf(b).chart;
    const want = expected(id).divisional;
    for (const k of VARGA_KINDS) {
      const signs = want[String(n(k))]!;
      // every body in JHora's sign
      for (const code of BODIES) expect(signIn(chart, code, k), `${id} D${n(k)} ${code}`).toBe(signs[code]);
      // houses from this chart's own Lagna; the engine's houses (sign, lord, occupants) agree
      const drawn = chartSigns(chart, k, en.chart);
      const engine = chart.divisional[String(n(k)) as keyof typeof chart.divisional];
      for (const s of drawn) {
        const house = ((s.sign - signs.La + 12) % 12) + 1;
        expect(s.house).toBe(house);
        expect(s.isLagna).toBe(s.sign === signs.La);
        const e = engine.houses[house - 1]!;
        expect(e.sign).toBe(s.sign);
        expect(e.lord).toBe(SIGN_LORD[s.sign - 1]);
        expect(e.occupants).toEqual(GRAHA_ORDER.filter((g) => signs[g] === s.sign));
        // (R) as in the D1 (the planet's own retrograde), never on Rahu, Ketu or the Lagna
        for (const l of s.bodies) {
          const retro = l.code !== "La" && l.code !== "Ra" && l.code !== "Ke" && chart.bodies[l.code].retrograde === true;
          expect(l.text).toBe(retro ? `${en.chart.abbreviations[l.code]} (R)` : en.chart.abbreviations[l.code]);
        }
      }
      expect(drawn.flatMap((s) => s.bodies)).toHaveLength(10);
      // the South boxes and the North houses draw the same
      const south = southChartBoxes(chart, en.chart, k);
      const north = northChartHouses(chart, en.chart, k);
      for (const s of drawn) {
        const box = south.find((x) => x.sign === s.sign)!;
        expect(box.house).toBe(s.house);
        expect(box.layout.labels.map((l) => l.code).sort()).toEqual(s.bodies.map((x) => x.code).sort());
        const nh = north.find((x) => x.house === s.house)!;
        expect(nh.sign).toBe(s.sign);
        expect(nh.layout.labels.map((l) => l.code).sort()).toEqual(s.bodies.map((x) => x.code).sort());
      }
      // the Hora (Parasara, D-070): every body in Cancer or Leo
      if (k === "d2") for (const code of BODIES) expect([4, 5]).toContain(signIn(chart, code, k));
    }
  });
});

describe("house cards from every box of each new chart: facts only (test 5)", () => {
  it.each(births.map((b) => [b.id, b] as const))("%s: 6 charts × 12 houses", (_id, b) => {
    const res = responseOf(b);
    const ctx = listContext(res, en);
    const chart = res.chart;
    for (const k of VARGA_KINDS) {
      const name = en.chart.vargas[k];
      const la = signIn(chart, "La", k);
      for (let h = 1; h <= 12; h++) {
        const v = houseCardView(k, h, ctx);
        const sign = ((la - 1 + h - 1) % 12) + 1;
        const lord = SIGN_LORD[sign - 1]!;
        const lordHouse = ((signIn(chart, lord, k) - la + 12) % 12) + 1;
        expect(v.eyebrow).toBe(`${name} house`);
        expect(v.title).toBe(`${name} ${ord(h)} house · ${signName(sign)}`);
        expect(v.chartNote).toBe(en.chartPage.chart.vargaNotices[k]);
        expect(v.signLine).toBe(en.houseCard.signLines[sign - 1]);
        expect(v.lordText).toBe(`Its lord ${en.chart.bodies[lord]} sits in your ${name} ${ord(lordHouse)} house (${signName(signIn(chart, lord, k))})`);
        expect(v.planets.map((p) => p.code)).toEqual(GRAHA_ORDER.filter((g) => signIn(chart, g, k) === sign));
        for (const p of v.planets) expect([p.nature, p.facts, p.combust, p.opener]).toEqual([null, null, null, null]);
        expect([v.meaning, v.description, v.looking, v.lifeAreas, v.active, v.comingSoon, v.lagnaLine, v.lordHouse]).toEqual([null, null, null, null, null, null, null, null]);
        expect(v.navamsaNote).toBe(`${name} house meanings come with the readings in a later version of Jathag.`);
        // the dropdown inside the card stays within this chart
        expect(v.options.map((o) => o.label)).toEqual(Array.from({ length: 12 }, (_, i) => `${ord(i + 1)} · ${signName(((la - 1 + i) % 12) + 1)}`));
        // the hidden house button's name
        expect(boxBodiesText(chart, k, h, en)).toMatch(new RegExp(`^${name} ${ord(h)} house, ${signName(sign)}: `));
      }
    }
  });

  it("the rendered card: eyebrow-less body with the title, the gold note at the top, then the facts and the closing line", () => {
    const res = responseOf(births.find((b) => b.id === "R01")!);
    const v = houseCardView("d10", 10, listContext(res, en));
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: v, t: en, titleId: "t" }));
    const order = ['<h1 id="t"', "house-card-note", "Dasamsa (D-10).", "The sign here", "Planets in this house", "Dasamsa house meanings come with the readings"];
    let from = 0;
    for (const s of order) {
      const i = html.indexOf(s, from);
      expect(i, s).toBeGreaterThan(-1);
      from = i;
    }
    expect(html).not.toMatch(/More about|Looking at this house|Life areas|When this house is active|What this means for you/);
    expect(text(html)).toContain(text(plain(en.chartPage.chart.vargaNotices.d10)));
  });
});

describe("the dropdown, the default and the phone control (test 3, 4)", () => {
  const res = responseOf(births.find((b) => b.id === "R01")!);
  const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: { dateTime: "x", place: "y" }, heading: "h", place: "p", t: en }));

  it("two groups in order: Shodashavarga D2 D3 D4 D7 D9 D10 D12; Additional charts empty (and so not shown)", () => {
    expect(SECOND_CHART_GROUPS.map((g) => [g.id, g.kinds])).toEqual([
      ["shodashavarga", ["d2", "d3", "d4", "d7", "d9", "d10", "d12"]],
      ["additional", []],
    ]);
    expect([...SECOND_CHART_GROUPS[0]!.kinds].map((k) => chartTitle(k, en.chart))).toEqual([
      "Hora (D-2)",
      "Drekkana (D-3)",
      "Chaturthamsa (D-4)",
      "Saptamsa (D-7)",
      "Navamsa (D-9)",
      "Dasamsa (D-10)",
      "Dwadasamsa (D-12)",
    ]);
    expect(html.match(/<optgroup label="Shodashavarga">/g)).toHaveLength(2); // wide title + phone arrow
    expect(html).not.toContain("<optgroup label=\"Additional charts\">");
  });

  it("ALWAYS opens on Navamsa: the default, in state only; never stored, never in the address or the title", () => {
    expect(DEFAULT_SECOND).toBe("d9");
    expect(html.match(/<option value="d9" selected="">/g)).toHaveLength(2);
    expect(html).toMatch(/data-chart="d9" data-column="second"/);
    const section = readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8");
    expect(section).toContain("useState<SecondKind>(DEFAULT_SECOND)");
    expect(section).not.toMatch(/localStorage|sessionStorage|browserStore|setItem|history\.|useRouter|useSearchParams|document\.title/);
    // the chart page gives the section no starting chart, and remounts it for every new or edited chart
    const page = readFileSync(join(WEB, "app/chart-page.tsx"), "utf8");
    expect(page).toMatch(/<BirthChartSection\n\s+key=\{`c-\$\{ready\.dashas\.asOf\}`\}/);
    expect(page).not.toMatch(/SecondKind|DEFAULT_SECOND|"d(2|3|4|7|10|12)"|vargas/);
    const rules = readFileSync(join(WEB, "lib/chart-page.ts"), "utf8");
    expect(rules).not.toMatch(/SecondKind|DEFAULT_SECOND|"d9"|navamsa/i);
  });

  it("the phone control: Rasi (D1) | Navamsa (D9) by default, the ▾ is a select named \"Choose the second chart\"", () => {
    expect(html).toMatch(/aria-checked="true" tabindex="0" class="toggle-option">Rasi \(D1\)<\/button><button[^>]*class="toggle-option">Navamsa \(D9\)<\/button>/);
    expect(html).toMatch(/<span class="icon-button chart-arrow"><select class="chart-arrow-select" aria-label="Choose the second chart">/);
    expect(html).toMatch(/<\/select><svg aria-hidden="true"[^>]*class="chart-arrow-icon">/);
    // the switch's second half follows the chosen chart; long names get the smaller type (one line at 360 px)
    expect(VARGA_KINDS.map((k) => chartCentreName(k, en.chart))).toEqual(["Hora (D2)", "Drekkana (D3)", "Chaturthamsa (D4)", "Saptamsa (D7)", "Dasamsa (D10)", "Dwadasamsa (D12)"]);
    expect(["Rasi (D1)", "Navamsa (D9)", ...VARGA_KINDS.map((k) => chartCentreName(k, en.chart))].filter(longSwitchLabel)).toEqual(["Chaturthamsa (D4)", "Dwadasamsa (D12)"]);
    // choosing with the ▾ sets the chart AND shows it; the halves themselves never open the list
    const code = readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8");
    expect(code).toMatch(/setSecond\(e\.target\.value as SecondKind\);\n\s+setShown\("second"\);/);
    expect(code).toMatch(/\{ value: "second", label: secondLabel \}/);
  });

  it("the ▾: ≥ 44 px, round, the select covers it invisibly, focus ring, hover grow + gold border, pressed fill", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    const arrow = /\n\.chart-arrow \{([^}]*)\}/.exec(css)![1]!;
    expect(arrow).toMatch(/width: 52px;[\s\S]*height: 52px;/);
    const sel = /\n\.chart-arrow-select \{([^}]*)\}/.exec(css)![1]!;
    for (const p of ["position: absolute;", "inset: 0;", "opacity: 0;", "font-size: 16px;"]) expect(sel).toContain(p);
    expect(css).toMatch(/\.chart-arrow:has\(\.chart-arrow-select:focus-visible\) \{\n  outline: 2px solid var\(--focus\);/);
    expect(css).toMatch(/\.chart-arrow:active \{\n  background-color: var\(--accent-soft\);/);
    expect(css).toMatch(/\.chart-arrow:hover \{\n    border-color: var\(--accent\);/);
    expect(css).toMatch(/\.chart-type-row\[data-long\] \.toggle-option \{\n  padding-inline: 6px;\n  font-size: clamp\(12px, 3\.4vw, 14px\);/);
  });
});

describe("drawing: the South centre and the screen-reader sentence (spec §7.5)", () => {
  const res = responseOf(births.find((b) => b.id === "R01")!);

  it("centre \"<Name> (Dn)\"; a long name shrinks ONE step (24 → 20), never below the sign names", () => {
    const fonts = Object.fromEntries(VARGA_KINDS.map((k) => [k, centreNameFont(chartCentreName(k, en.chart))]));
    expect(fonts).toEqual({ d2: 24, d3: 24, d4: 20, d7: 24, d10: 24, d12: 20 });
    expect(centreNameFont("Navamsa (D9)")).toBe(CENTRE_NAME_FONT);
    expect(CENTRE_NAME_FONT_SMALL).toBe(20);
    // "Chaturthamsa (D4)" measured in the browser at 24: 215 units; the centre is 200
    expect(Math.round(centreNameWidth("Chaturthamsa (D4)", 24))).toBeGreaterThan(200);
    for (const k of VARGA_KINDS) expect(centreNameWidth(chartCentreName(k, en.chart), centreNameFont(chartCentreName(k, en.chart)))).toBeLessThanOrEqual(184);
    const html = renderToStaticMarkup(createElement(SouthChart, { chart: res.chart, kind: "d4", centre: chartCentreName("d4", en.chart), label: "l", t: en.chart }));
    expect(html).toMatch(/font-size="20" class="chart-title fill-ink font-display" data-centre="name">Chaturthamsa \(D4\)<\/text>/);
  });

  it("the sentence names the chart", () => {
    expect(chartAriaLabel(res.chart, "d10", "south", { dateTime: "14 Aug 1992, 6:45 AM", place: "Chennai" }, en.chart)).toMatch(/^South Indian Dasamsa \(D-10\) for 14 Aug 1992, 6:45 AM, Chennai\. Lagna in /);
  });
});

describe("the words, exactly (test 6)", () => {
  it("the six notes (D-168 item 1); the Navamsa note unchanged", () => {
    expect(en.chartPage.chart.vargaNotices).toEqual({
      d2: "[Hora (D-2).] Each sign split into two halves. Read for money and resources. In this method every planet sits in Cancer or Leo; that is expected.",
      d3: "[Drekkana (D-3).] Each sign split into three parts. Read for siblings, courage and your own effort.",
      d4: "[Chaturthamsa (D-4).] Each sign split into four parts. Read for home, property and a settled life.",
      d7: "[Saptamsa (D-7).] Each sign split into seven parts. Read for children and what you create.",
      d10: "[Dasamsa (D-10).] Each sign split into ten parts. Read for career, work and standing in public life.",
      d12: "[Dwadasamsa (D-12).] Each sign split into twelve parts. Read for parents and family roots.",
    });
    expect(en.chartPage.chart.navamsaNotice).toBe("[Navamsa.] Each sign split into nine parts. Read alongside the main chart, often for relationships and how strong each planet is.");
  });

  it("the Compare charts line (D-168 item 2)", () => {
    expect([en.chartPage.chart.compare, en.pages.placeholder.comingSoon, en.chartPage.chart.compareText]).toEqual([
      "Compare charts",
      "Coming soon",
      "two or three charts side by side, with links highlighted, like a planet in the same sign in each.",
    ]);
  });

  it("names and patterns", () => {
    expect(en.chart.vargas).toEqual({ d2: "Hora", d3: "Drekkana", d4: "Chaturthamsa", d7: "Saptamsa", d10: "Dasamsa", d12: "Dwadasamsa" });
    expect([en.chart.drawing.titleVarga, en.chart.drawing.centreVarga]).toEqual(["{name} (D-{n})", "{name} (D{n})"]);
    expect([en.houseCard.eyebrowVarga, en.houseCard.titleVarga, en.houseCard.sign.lordVarga, en.houseCard.vargaNote]).toEqual([
      "{name} house",
      "{name} {house} house · {sign}",
      "Its lord {planet} sits in your {name} {house} house ({sign})",
      "{name} house meanings come with the readings in a later version of Jathag.",
    ]);
    expect([en.chartPage.chart.boxLabelVarga, en.chartPage.chart.boxLabelEmptyVarga, en.chartPage.chart.boxesLabelVarga]).toEqual([
      "{chart} {house} house, {sign}: {bodies}",
      "{chart} {house} house, {sign}: no planets",
      "Houses of the {chart} chart",
    ]);
  });
});
