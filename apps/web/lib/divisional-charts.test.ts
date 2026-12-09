// Divisional charts (steps 0.6.1.1 to 0.6.1.3, D-167, D-168, D-172, D-176, spec §6.3, §7.5): D2 … D60 and
// the additional charts D5, D6, D8, D11 as the right-hand chart.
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
  switchLabelFont,
  switchLabelLayout,
  textWidthEm,
  type ChartKind,
  SECOND_CHART_GROUPS,
  signIn,
  VARGA_KINDS,
  type BodyCode,
  type VargaKind,
} from "./drawn-chart";
import { boxBodiesText, houseCardView } from "./house-card";
import { listContext, GRAHA_ORDER } from "./list-context";
import { northChartHouses } from "./north-chart";
import { DOUBLE_TAP_MS, secondHalfTap } from "./double-tap";
import { centreNameFont, centreNameLayout, centreNameWidth, CENTRE_NAME_FONT, CENTRE_NAME_FONT_SMALL, southChartBoxes } from "./south-chart";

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

describe("all 29 reference births: every varga as drawn = the JHora answer key (test 1, 2; 0.6.1.2 adds eight, 0.6.1.3 four)", () => {
  it("covers 29 births and exactly D2, D3, D4, D7, D10, D12 (0.6.1.1) + D16 … D60 (0.6.1.2) + D5, D6, D8, D11 (0.6.1.3)", () => {
    expect(births).toHaveLength(29);
    expect(VARGA_KINDS).toEqual(["d2", "d3", "d4", "d7", "d10", "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60", "d5", "d6", "d8", "d11"]);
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
      // the Trimsamsa (D-172): no body ever in Cancer or Leo
      if (k === "d30") for (const code of BODIES) expect([4, 5]).not.toContain(signIn(chart, code, k));
    }
  });
});

describe("house cards from every box of each new chart: facts only (test 5)", () => {
  it.each(births.map((b) => [b.id, b] as const))("%s: 14 charts × 12 houses", (_id, b) => {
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
        expect(v.selectLabel).toBe(`${name} house`);
        expect(v.title).toBe(`${name} ${ord(h)} house · ${signName(sign)}`);
        expect(v.dialogLabel).toBe(v.title);
        expect(v.chartNote).toBe(en.chartPage.chart.vargaNotices[k]);
        expect(v.signLine).toBe(en.houseCard.signLines[sign - 1]);
        expect(v.lordText).toBe(`Its lord ${en.chart.bodies[lord]} sits in your ${name} ${ord(lordHouse)} house (${signName(signIn(chart, lord, k))})`);
        expect(v.planets.map((p) => p.code)).toEqual(GRAHA_ORDER.filter((g) => signIn(chart, g, k) === sign));
        for (const p of v.planets) expect([p.nature, p.facts, p.combust, p.opener]).toEqual([null, null, null, null]);
        expect([v.meaning, v.description, v.looking, v.area, v.healthNote, v.periods, v.tiles, v.lordHeading, v.lagnaLine, v.lordHouse]).toEqual([null, null, null, null, null, null, null, null, null, null]);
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

  it("three groups in order: Today's sky (Transits, D-208, first since D-211), Shodashavarga D2 … D60 (15 charts), Additional charts D5, D6, D8, D11; 20 in all", () => {
    expect(SECOND_CHART_GROUPS.map((g) => [g.id, g.kinds])).toEqual([
      ["sky", ["transits"]],
      ["shodashavarga", ["d2", "d3", "d4", "d7", "d9", "d10", "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60"]],
      ["additional", ["d5", "d6", "d8", "d11"]],
    ]);
    // Shashthamsa (D-6) and Shashtiamsa (D-60) are different charts: keys and names not swapped
    expect([...SECOND_CHART_GROUPS[2]!.kinds].map((k) => chartTitle(k, en.chart))).toEqual([
      "Panchamsa (D-5)",
      "Shashthamsa (D-6)",
      "Ashtamsa (D-8)",
      "Rudramsa (D-11)",
    ]);
    expect(chartTitle("d60", en.chart)).toBe("Shashtiamsa (D-60)");
    expect([...SECOND_CHART_GROUPS[1]!.kinds].map((k) => chartTitle(k, en.chart))).toEqual([
      "Hora (D-2)",
      "Drekkana (D-3)",
      "Chaturthamsa (D-4)",
      "Saptamsa (D-7)",
      "Navamsa (D-9)",
      "Dasamsa (D-10)",
      "Dwadasamsa (D-12)",
      "Shodasamsa (D-16)",
      "Vimsamsa (D-20)",
      "Chaturvimsamsa (D-24)",
      "Bhamsa (D-27)",
      "Trimsamsa (D-30)",
      "Khavedamsa (D-40)",
      "Akshavedamsa (D-45)",
      "Shashtiamsa (D-60)",
    ]);
    expect(html.match(/<optgroup label="Shodashavarga">/g)).toHaveLength(2); // wide title + phone arrow
    // Today's sky with Transits opens both lists (D-208, D-211); Additional charts end both with Rudramsa
    // (D-11); the coming-soon line is gone (D-176 Q3 A)
    expect(html.match(/<optgroup label="Additional charts">/g)).toHaveLength(2);
    expect(html.match(/<select[^>]*><optgroup label="Today&#x27;s sky"><option value="transits">Transits \(today\)<\/option><\/optgroup><optgroup label="Shodashavarga">/g)).toHaveLength(2);
    expect(html.match(/<option value="d11">Rudramsa \(D-11\)<\/option><\/optgroup><\/select>/g)).toHaveLength(2);
    expect(html.match(/<option /g)).toHaveLength(2 * 20);
    expect(html).not.toMatch(/value="soon"|coming soon\./);
    expect(JSON.stringify(en)).not.toContain("All other divisional charts");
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

  it("the phone control (D-170): a normal two-part toggle with the ▾ drawn INSIDE the second half; no separate arrow button", () => {
    expect(html).toMatch(
      /aria-checked="true" tabindex="0" class="toggle-option">Rasi \(D1\)<\/button><button[^>]*class="toggle-option chart-second-half"><span class="switch-name" style="--name-em:[\d.]+">Navamsa \(D9\)<\/span><svg aria-hidden="true"[^>]*class="chart-arrow-icon">/,
    );
    expect(html).not.toMatch(/icon-button chart-arrow|class="chart-arrow"/);
    // the hidden select right after the toggle, in the same row, named "Choose the second chart"
    expect(html).toMatch(/<div class="chart-type-row single-only"><div role="radiogroup" aria-label="Chart type" class="toggle chart-switch">[\s\S]*?<\/div><select class="chart-arrow-select" aria-label="Choose the second chart">/);
    // the switch's second half follows the chosen chart; only the two longest names wrap "(Dn)" (D-172)
    expect(["Rasi (D1)", "Navamsa (D9)", ...VARGA_KINDS.map((k) => chartCentreName(k, en.chart))].filter((l) => switchLabelLayout(l).lines.length === 2)).toEqual([
      "Chaturvimsamsa (D24)",
      "Akshavedamsa (D45)",
    ]);
    // choosing in the list sets the chart AND shows it; a single tap on the half switches (onChange) and only
    // a double-tap there opens the list
    const code = readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8");
    expect(code).toMatch(/setSecond\(e\.target\.value as SecondKind\);\n\s+setShown\("second"\);/);
    expect(code).toMatch(/\{ value: "second", label: secondLabel \}/);
    expect(code).toMatch(/onClick: onSecondTap,/);
    expect(code).toMatch(/const tap = secondHalfTap\(lastTap\.current, e\.timeStamp, e\.detail\);\n\s+lastTap\.current = tap\.last;\n\s+if \(tap\.open\) openList\(arrowRef\.current\);/);
    expect(code).toMatch(/select\.showPicker\(\)/);
  });

  it("double-tap: two pointer taps within 300 ms open the list; a single tap, slow taps or keyboard clicks never do", () => {
    expect(DOUBLE_TAP_MS).toBe(300);
    // single tap: switches only
    expect(secondHalfTap(0, 1000, 1)).toEqual({ open: false, last: 1000 });
    // second tap 250 ms later: opens, and the count starts again
    expect(secondHalfTap(1000, 1250, 1)).toEqual({ open: true, last: 0 });
    // exactly 300 ms still counts; 301 ms is a new single tap
    expect(secondHalfTap(1000, 1300, 1).open).toBe(true);
    expect(secondHalfTap(1000, 1301, 1)).toEqual({ open: false, last: 1301 });
    // a third quick tap after a double-tap is a fresh first tap (no second opening)
    expect(secondHalfTap(0, 1400, 1)).toEqual({ open: false, last: 1400 });
    // keyboard clicks (detail 0) never count and never reset
    expect(secondHalfTap(1000, 1100, 0)).toEqual({ open: false, last: 1000 });
    expect(secondHalfTap(0, 1100, 0)).toEqual({ open: false, last: 0 });
  });

  it("the ▾ area: the right 44 px of the second half is the invisible select; focus ring, pressed dim; no zoom or selection", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    const row = /\n\.chart-type-row \{([^}]*)\}/.exec(css)![1]!;
    for (const p of ["position: relative;", "touch-action: manipulation;", "user-select: none;"]) expect(row).toContain(p);
    const sel = /\n\.chart-arrow-select \{([^}]*)\}/.exec(css)![1]!;
    // toggle: 1 px border + 3 px padding = 4 px; options 44 px high, so the select is exactly the ▾ end of the second half
    for (const p of ["position: absolute;", "top: 4px;", "right: 4px;", "bottom: 4px;", "width: 44px;", "opacity: 0;", "font-size: 16px;"]) expect(sel).toContain(p);
    expect(/\n\.chart-type-row \.chart-second-half \{([^}]*)\}/.exec(css)![1]).toContain("padding-right: 26px;"); // the label stays clear of the ▾
    const icon = /\n\.chart-arrow-icon \{([^}]*)\}/.exec(css)![1]!;
    for (const p of ["position: absolute;", "right: 10px;", "pointer-events: none;"]) expect(icon).toContain(p);
    expect(css).toMatch(/\.chart-type-row:has\(\.chart-arrow-select:focus-visible\) \.chart-second-half \{\n  outline: 2px solid var\(--focus\);/);
    expect(css).toMatch(/\.chart-type-row:has\(\.chart-arrow-select:active\) \.chart-arrow-icon \{\n  opacity: 0\.6;/);
    // the name's size follows the half's content width (container query, D-172), up to 14 px
    expect(/\n\.chart-type-row \.chart-second-half \{\n  container-type: inline-size;\n\}/.test(css)).toBe(true);
    expect(/\n\.switch-name \{([^}]*)\}/.exec(css)![1]).toContain("font-size: min(14px, 100cqi / var(--name-em));");
    expect(css).not.toContain("data-long");
    // the same height as South | North: both are .chart-switch toggles with 44 px options
    expect(/\n\.chart-switch \.toggle-option \{([^}]*)\}/.exec(css)![1]).toContain("min-height: 44px;");
    expect(css).not.toMatch(/\n\.chart-arrow \{/);
  });
});

describe("drawing: the South centre and the screen-reader sentence (spec §7.5)", () => {
  const res = responseOf(births.find((b) => b.id === "R01")!);

  it("centre \"<Name> (Dn)\" about 15% smaller (D-170): 20 units, long names 17; Rasi and Navamsa the same size as the others", () => {
    const fonts = Object.fromEntries(VARGA_KINDS.map((k) => [k, centreNameFont(chartCentreName(k, en.chart))]));
    expect(fonts).toEqual({ d2: 20, d3: 20, d4: 17, d7: 20, d10: 20, d12: 17, d16: 17, d20: 17, d24: 17, d27: 20, d30: 17, d40: 17, d45: 17, d60: 17, d5: 20, d6: 17, d8: 20, d11: 20 });
    expect([centreNameFont("Rasi (D1)"), centreNameFont("Navamsa (D9)")]).toEqual([20, 20]);
    expect([CENTRE_NAME_FONT, CENTRE_NAME_FONT_SMALL]).toEqual([20, 17]);
    // never below the sign names (11 units)
    expect(CENTRE_NAME_FONT_SMALL).toBeGreaterThan(11);
    // every name fits the 200-unit centre with 8 units each side, so at 360 and 390 px too (the drawing
    // scales as one: 400 units = the column width)
    for (const k of ["d1", "d9", ...VARGA_KINDS] as const) {
      const name = chartCentreName(k, en.chart);
      const layout = centreNameLayout(name);
      for (const line of layout.lines) expect(centreNameWidth(line, layout.fontSize), name).toBeLessThanOrEqual(184);
    }
    for (const [screen, column] of [[360, 328], [390, 358]]) {
      const px = (units: number) => (units * column) / 400;
      expect(px(CENTRE_NAME_FONT_SMALL), `${screen} px`).toBeGreaterThan(13); // the long names at 360 px: 13.9 px
      expect(px(centreNameWidth("Chaturthamsa (D4)", 17))).toBeLessThan(px(200));
    }
    const html = renderToStaticMarkup(createElement(SouthChart, { chart: res.chart, kind: "d4", centre: chartCentreName("d4", en.chart), label: "l", t: en.chart }));
    expect(html).toMatch(/font-size="17" class="chart-title fill-ink font-display" data-centre="name">Chaturthamsa \(D4\)<\/text>/);

  });

  it("long names (D-172): always in full; only \"Chaturvimsamsa (D24)\" puts \"(D24)\" on a second line, at 17 units", () => {
    const twoLine = ["d1", "d9", ...VARGA_KINDS].filter((k) => centreNameLayout(chartCentreName(k as ChartKind, en.chart)).lines.length === 2);
    expect(twoLine).toEqual(["d24"]);
    expect(centreNameLayout("Chaturvimsamsa (D24)")).toEqual({ lines: ["Chaturvimsamsa", "(D24)"], fontSize: 17 });
    const html = renderToStaticMarkup(createElement(SouthChart, { chart: res.chart, kind: "d24", centre: chartCentreName("d24", en.chart), label: "l", t: en.chart }));
    expect(html).toMatch(/font-size="17" class="chart-title fill-ink font-display" data-centre="name" data-lines="2"><tspan x="200" y="[\d.]+">Chaturvimsamsa<\/tspan><tspan x="200" y="[\d.]+">\(D24\)<\/tspan><\/text>/);
    // the two lines sit inside the 200-unit centre (100 … 300), centred on the middle
    const ys = [...html.matchAll(/<tspan x="200" y="([\d.]+)">/g)].map((m) => Number(m[1]));
    expect(ys[0]! - 17 * 0.75).toBeGreaterThan(100 + 8);
    expect(ys[1]!).toBeLessThan(300 - 8);
    expect(Math.abs((ys[0]! + ys[1]!) / 2 - (200 + Math.round(17 * 0.35)))).toBeLessThan(0.2);
    // a name too long even for two lines at 17 shrinks (no lower limit) instead of being cut
    const huge = centreNameLayout("Averyveryverylongchartname (D99)");
    expect(huge.lines).toHaveLength(2);
    expect(huge.fontSize).toBeLessThan(17);
    expect(centreNameWidth(huge.lines[0]!, huge.fontSize) * 1.03).toBeLessThanOrEqual(184);
  });

  it("phone switch (D-172): every name fits its half at 360 and 390 px; the two longest wrap \"(Dn)\" and stay 14 px", () => {
    // the second half's content width, measured in the browser: 130 px at 360, 145 px at 390
    const sizes: Record<string, string> = {};
    for (const [screen, room] of [[360, 130], [390, 145]] as const) {
      for (const k of ["d9", ...VARGA_KINDS] as const) {
        const label = chartCentreName(k, en.chart);
        const layout = switchLabelLayout(label);
        const font = switchLabelFont(layout, room);
        for (const line of layout.lines) expect(textWidthEm(line) * font, `${label} at ${screen}`).toBeLessThanOrEqual(room + 0.01);
        if (screen === 360) sizes[label] = `${layout.lines.length}:${font.toFixed(1)}`;
      }
    }
    expect(sizes["Chaturvimsamsa (D24)"]).toBe("2:14.0");
    expect(sizes["Akshavedamsa (D45)"]).toBe("2:14.0");
    for (const [label, v] of Object.entries(sizes)) expect(Number(v.split(":")[1]), label).toBeGreaterThanOrEqual(12);
    // two lines fit the 44 px half: 2 × 14 × 1.15 = 32.2 px
    expect(2 * 14 * 1.15).toBeLessThan(44);
  });

  it("the sentence names the chart", () => {
    expect(chartAriaLabel(res.chart, "d10", "south", { dateTime: "14 Aug 1992, 6:45 AM", place: "Chennai" }, en.chart)).toMatch(/^South Indian Dasamsa \(D-10\) for 14 Aug 1992, 6:45 AM, Chennai\. Lagna in /);
  });
});

describe("the words, exactly (test 6)", () => {
  it("the eighteen notes (D-168 item 1, D-170 item 2, D-176: the four additional charts with no birth-time line); the Navamsa note unchanged", () => {
    expect(en.chartPage.chart.vargaNotices).toEqual({
      d2: "[Hora (D-2).] Each sign split into two halves. Read for money and resources. In this method every planet sits in Cancer or Leo; that is expected.",
      d3: "[Drekkana (D-3).] Each sign split into three parts. Read for siblings, courage and your own effort.",
      d4: "[Chaturthamsa (D-4).] Each sign split into four parts. Read for home, property and a settled life.",
      d7: "[Saptamsa (D-7).] Each sign split into seven parts. Read for children and what you create.",
      d10: "[Dasamsa (D-10).] Each sign split into ten parts. Read for career, work and standing in public life.",
      d12: "[Dwadasamsa (D-12).] Each sign split into twelve parts. Read for parents and family roots.",
      d16: "[Shodasamsa (D-16).] Each sign split into sixteen parts. Read for comforts, vehicles and everyday happiness. Very sensitive to birth time: a few minutes can change this chart.",
      d20: "[Vimsamsa (D-20).] Each sign split into twenty parts. Read for spiritual life and devotion. Very sensitive to birth time: a few minutes can change this chart.",
      d24: "[Chaturvimsamsa (D-24).] Each sign split into twenty-four parts. Read for learning and education. Very sensitive to birth time: a few minutes can change this chart.",
      d27: "[Bhamsa (D-27).] Each sign split into twenty-seven parts. Read for strengths and weaknesses. Very sensitive to birth time: a few minutes can change this chart.",
      d30: "[Trimsamsa (D-30).] Each sign split into five unequal parts. Read for difficulties and how you meet them. In this method no planet sits in Cancer or Leo; that is expected. Very sensitive to birth time: a few minutes can change this chart.",
      d40: "[Khavedamsa (D-40).] Each sign split into forty parts. Read for what comes from your mother's side of the family. Very sensitive to birth time: a few minutes can change this chart.",
      d45: "[Akshavedamsa (D-45).] Each sign split into forty-five parts. Read for character and what comes from your father's side. Very sensitive to birth time: a few minutes can change this chart.",
      d60: "[Shashtiamsa (D-60).] Each sign split into sixty parts. The finest detail of the whole chart; tradition links it to past karma. Very sensitive to birth time: a few minutes can change this chart.",
      d5: "[Panchamsa (D-5).] Each sign split into five parts. Read for fame, recognition and the good you have earned.",
      d6: "[Shashthamsa (D-6).] Each sign split into six parts. Read for daily struggles, health habits and how you overcome obstacles.",
      d8: "[Ashtamsa (D-8).] Each sign split into eight parts. Read for sudden changes and how you come through them.",
      d11: "[Rudramsa (D-11).] Each sign split into eleven parts. Read for gains and the rewards of your efforts.",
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
    expect(en.chart.vargas).toEqual({
      d2: "Hora", d3: "Drekkana", d4: "Chaturthamsa", d7: "Saptamsa", d10: "Dasamsa", d12: "Dwadasamsa",
      d16: "Shodasamsa", d20: "Vimsamsa", d24: "Chaturvimsamsa", d27: "Bhamsa", d30: "Trimsamsa", d40: "Khavedamsa", d45: "Akshavedamsa", d60: "Shashtiamsa",
      d5: "Panchamsa", d6: "Shashthamsa", d8: "Ashtamsa", d11: "Rudramsa",
    });
    expect([en.chart.drawing.titleVarga, en.chart.drawing.centreVarga]).toEqual(["{name} (D-{n})", "{name} (D{n})"]);
    expect([en.houseCard.selectVarga, en.houseCard.titleVarga, en.houseCard.sign.lordVarga, en.houseCard.vargaNote]).toEqual([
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
