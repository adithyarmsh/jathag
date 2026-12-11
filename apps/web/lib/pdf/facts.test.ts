// Step 0.8.7b (spec §13.7, D-286, FR-DL-11, FR-DL-12): the "Include readings" switch, the facts-only PDF,
// the Star lord and Rules columns and the Divisional charts row and section.
// 1. The choices: the switch never changes a tick; "Your chart in words" cannot print with readings off; the
//    chart chips' box, Select all / Clear and the locked chart on page 1.
// 2. The pop-up's words and markup: the switch (role="switch"), the disabled row, the facts lines, the chips.
// 3. Facts only: none of the readings (all 764 bodies and nutshells), whole-chart lines, term texts, section
//    one-liners or the wellness line anywhere in the layout, with every section ticked; the Houses table and
//    the Antardasha tables as the boards.
// 4. Planet positions: Star lord = the nakshatra's lord, Rules = the houses it rules (29 births).
// 5. Divisional charts: for the 29 births, both styles, every chosen chart is drawn from the live layout code
//    with every body in the sign the chart page shows; four to a page, the index line under each page.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as content from "@jathag/content";
import en from "../../messages/en.json";
import about from "../../messages/en-about.json";
import { PdfPart } from "../../app/download-button";
import { chartDrawingOps, imageChart } from "../chart-image";
import { signIn, type BodyCode } from "../drawn-chart";
import type { Messages } from "../i18n";
import { grahaName, type GrahaCode } from "../list-context";
import type { ReadingSource } from "../readings";
import {
  ALL_CHARTS,
  ALL_HOUSES,
  ALL_MAHAS,
  boxState,
  chartCount,
  DEFAULT_CHARTS,
  initialChoices,
  lockedChart,
  pressBox,
  printedCharts,
  selectAllOrClear,
  setReadings,
  toggleChart,
  wordsPrinted,
  type PdfChartKind,
  type PdfChoices,
} from "./choices";
import { BASE_FONTS, FONT_FILES, type FontKey } from "./fonts";
import { type LaidPage, type PdfOp } from "./layout";
import { CHARTS_PER_PAGE, chartNote, disclaimerInShort, layoutReport, periodLength, type ReportInput } from "./report";
import { newDoc, pdfkitMeasure, registerFonts } from "./writer";
import { BIRTHS, birthInputsOf, responseOf, sampleResult, SAMPLE_BIRTH } from "./test-env";

const WEB = join(import.meta.dirname, "../..");
const t = en as unknown as Messages;
const src = content as unknown as ReadingSource;
const disclaimer = disclaimerInShort(about);
const doc = newDoc(PDFDocument);
registerFonts(doc, Object.fromEntries((BASE_FONTS as readonly FontKey[]).map((k) => [k, new Uint8Array(readFileSync(join(WEB, "public", FONT_FILES[k])))])));
const m = pdfkitMeasure(doc);

const EVERYTHING: PdfChoices = {
  readings: true,
  on: { words: true, sadeSati: true, transits: true, panchanga: true, positions: true },
  houses: [...ALL_HOUSES],
  dashas: [...ALL_MAHAS],
  charts: [...ALL_CHARTS],
};
const FACTS: PdfChoices = { ...EVERYTHING, readings: false };

function lay(choices: PdfChoices, o: Partial<ReportInput> = {}) {
  const input: ReportInput = { result: sampleResult, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second: "d9", style: "south", choices, src, t, clockOffsetMinutes: 330, ...o };
  return layoutReport(input, m, disclaimer);
}
const textOf = (op: PdfOp) => (op.op === "text" ? op.runs.map((r) => r.text).join("") : "");
const texts = (pages: LaidPage[]) => pages.flatMap((p) => p.ops.map(textOf).filter(Boolean));
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const joined = (pages: LaidPage[]) => norm(texts(pages).join(" "));

describe("the choices (spec §13.7)", () => {
  const start = initialChoices(sampleResult);

  it("readings on when the pop-up opens, no charts; flipping the switch changes nothing else", () => {
    expect(start.readings).toBe(true);
    expect(start.charts).toEqual([]);
    const off = setReadings({ ...start, houses: [1, 5], dashas: [2] }, false);
    expect(off).toEqual({ ...start, houses: [1, 5], dashas: [2], readings: false });
    expect(setReadings(off, true)).toEqual({ ...start, houses: [1, 5], dashas: [2] });
  });

  it("Your chart in words: its tick is kept with readings off, but it does not print and its box does nothing", () => {
    const off = setReadings(start, false);
    expect(off.on.words).toBe(true);
    expect(wordsPrinted(off)).toBe(false);
    expect(pressBox(off, "words", sampleResult)).toBe(off);
    expect(wordsPrinted(setReadings(off, true))).toBe(true);
    expect(lay({ ...off }).starts.map((s) => s.section)).not.toContain("words");
  });

  it("the 19 charts in the dropdown's order; the first tick D-2, D-3, D-4, D-7, D-9, D-10, D-12", () => {
    expect(ALL_CHARTS).toEqual(["d2", "d3", "d4", "d7", "d9", "d10", "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60", "d5", "d6", "d8", "d11"]);
    expect(DEFAULT_CHARTS).toEqual(["d2", "d3", "d4", "d7", "d9", "d10", "d12"]);
  });

  it("the locked chart: the screen's second chart, none for Transits (today); never printed; counted in the line", () => {
    expect(lockedChart("d9")).toBe("d9");
    expect(lockedChart("d10")).toBe("d10");
    expect(lockedChart("transits")).toBeNull();
    const one = pressBox(start, "charts", sampleResult, "d9");
    expect(one.charts).toEqual(DEFAULT_CHARTS);
    expect(printedCharts(one, "d9")).toEqual(["d2", "d3", "d4", "d7", "d10", "d12"]);
    expect(chartCount(one, "d9")).toBe(7);
    expect(chartCount(start, "d9")).toBe(1);
    expect(chartCount(start, "transits")).toBe(0);
    expect(printedCharts(one, "transits")).toEqual(DEFAULT_CHARTS);
    // The locked chip does nothing.
    expect(toggleChart(one, "d9", "d9")).toBe(one);
    expect(toggleChart(one, "d9", "transits").charts).not.toContain("d9");
  });

  it("the box: unticked at first (the locked chip alone is 'none'), none → defaults (some) → all → none", () => {
    for (const second of ["d9", "d60", "transits"] as const) {
      expect(boxState(start, "charts", second)).toBe("none");
      const a = pressBox(start, "charts", sampleResult, second);
      expect(boxState(a, "charts", second)).toBe("some");
      const b = pressBox(a, "charts", sampleResult, second);
      expect(b.charts).toEqual(ALL_CHARTS);
      expect(boxState(b, "charts", second)).toBe("all");
      expect(chartCount(b, second)).toBe(19);
      const c = pressBox(b, "charts", sampleResult, second);
      expect(c.charts).toEqual([]);
      expect(boxState(c, "charts", second)).toBe("none");
    }
    // All unlocked charts chosen = "all", with or without the locked one in the list.
    const allButLocked = { ...start, charts: ALL_CHARTS.filter((k) => k !== "d10") };
    expect(boxState(allButLocked, "charts", "d10")).toBe("all");
    expect(chartCount(allButLocked, "d10")).toBe(19);
  });

  it("Select all / Clear act on the unlocked chips; chips toggle; the list stays in the dropdown's order", () => {
    const s = selectAllOrClear(start, "charts", "d9");
    expect(s.label).toBe("selectAll");
    expect(s.next.charts).toEqual(ALL_CHARTS);
    const c = selectAllOrClear(s.next, "charts", "d9");
    expect(c.label).toBe("clear");
    expect(c.next.charts).toEqual([]);
    const picked = toggleChart(toggleChart(start, "d11", "d9"), "d2", "d9");
    expect(picked.charts).toEqual(["d2", "d11"]);
    expect(toggleChart(picked, "d2", "d9").charts).toEqual(["d11"]);
  });
});

describe("the pop-up's PDF part (spec §13.7)", () => {
  const render = (choices: PdfChoices, second: "d9" | "transits" = "d9", open = { houses: true, dashas: true, charts: true }) =>
    renderToStaticMarkup(createElement(PdfPart, { result: sampleResult, t, second, choices, setChoices: () => {}, open, setOpen: () => {} }));
  const words = (html: string) => norm(html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'"));

  it("the switch under the intro line: a real button, role=switch, named by its label, the line for its state", () => {
    const on = render(initialChoices(sampleResult));
    const m1 = /<p id="([^"]+)" class="text-\[15px\] leading-5 font-semibold">Include readings<\/p>/.exec(on);
    expect(m1).not.toBeNull();
    expect(on).toContain(`<button type="button" role="switch" aria-checked="true" aria-labelledby="${m1![1]}"`);
    expect(on.indexOf("Always included:")).toBeLessThan(on.indexOf("Include readings"));
    expect(on.indexOf("Include readings")).toBeLessThan(on.indexOf("download-rows"));
    expect(words(on)).toContain("Include readings Readings in full, as on the site.");
    const off = render(setReadings(initialChoices(sampleResult), false));
    expect(off).toContain('role="switch" aria-checked="false"');
    expect(words(off)).toContain("Include readings Facts only: positions, dates and tables. Handy for your own astrologer.");
  });

  it("readings off: Your chart in words disabled with 'Needs readings' (tick kept); the facts lines", () => {
    const html = render({ ...setReadings(initialChoices(sampleResult), false), dashas: [2, 3] });
    expect(html).toContain('role="checkbox" aria-checked="true" aria-disabled="true" class="download-row download-row-simple" data-state="all" data-row="words" data-disabled="true"');
    const w = words(html);
    expect(w).toContain("Your chart in words Needs readings");
    expect(w).toContain("Houses Sign, lord and planets of each house, in one table");
    expect(w).toContain("Dasha periods Mahadashas you choose, with their Antardasha dates");
    expect(w).toContain("2 of 9. Each prints with its nine Antardashas and their dates.");
    expect(w).toContain("Transits Today's table and the sign changes of the next 10 years");
    expect(w).toContain("Planet positions The full table with degrees and lords");
    const on = words(render(initialChoices(sampleResult)));
    expect(on).toContain("Your chart in words Lagna, Moon sign and birth star");
    expect(on).toContain("Planet positions The full table with degrees and lords");
  });

  it("the Divisional charts row last: two groups, 19 two-line chips, the screen's chart locked 'D-9 · on page 1'", () => {
    const html = render(initialChoices(sampleResult));
    expect(html.lastIndexOf('data-row="positions"')).toBeLessThan(html.indexOf('data-row="charts"'));
    expect(html.match(/class="download-chip download-chip-chart"/g)).toHaveLength(19);
    expect(html).toContain('class="download-chip download-chip-chart" aria-pressed="true" aria-disabled="true" data-locked="true" data-chart="d9"><span class="download-chip-name">Navamsa</span><span class="download-chip-sub">D-9 · on page 1</span></button>');
    expect(html).toContain('aria-pressed="false" data-chart="d2"><span class="download-chip-name">Hora</span><span class="download-chip-sub">D-2</span>');
    const w = words(html);
    expect(w).toContain("Divisional charts The charts you choose, four to a page 1 of 19 charts. Navamsa is already on page 1. Select all Shodashavarga Hora D-2");
    expect(w).toContain("Additional charts Panchamsa D-5 Shashthamsa D-6 Ashtamsa D-8 Rudramsa D-11");
    const sky = render({ ...initialChoices(sampleResult), charts: [...DEFAULT_CHARTS] }, "transits");
    expect(sky).not.toContain("data-locked");
    expect(words(sky)).toContain("7 of 19 charts. Select all");
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).toMatch(/\.download-chips-charts \{\n  grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(css).toMatch(/@media \(min-width: 640px\) \{\n  \.download-chips-charts \{\n    grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    expect(css).toMatch(/\.download-switch-track \{[^}]*width: 52px;\n  height: 32px;/);
    expect(css).toMatch(/\.download-switch-knob \{[^}]*width: 23px;\n  height: 23px;/);
  });
});

/** Every text of the readings (bodies, nutshells, "more" lines) and the on-screen texts (terms, whole-chart lines). */
function allReadingTexts(): string[] {
  const dir = join(WEB, "../../packages/content/data/en");
  const out: string[] = [];
  const walk = (v: unknown, key = "") => {
    if (typeof v === "string") {
      if (["body", "nutshell", "more", "text", "line"].includes(key) || v.length > 60) out.push(v);
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k !== "notice" && k !== "generated") walk(x, k);
  };
  for (const f of readdirSync(dir)) walk(JSON.parse(readFileSync(join(dir, f), "utf8")));
  return out;
}

describe("facts only (FR-DL-11)", () => {
  const readings = allReadingTexts();

  it("knows the 764 readings and the on-screen texts", () => {
    const n = readdirSync(join(WEB, "../../packages/content/data/en"))
      .filter((f) => f !== "on-screen.json")
      .reduce((a, f) => a + JSON.parse(readFileSync(join(WEB, "../../packages/content/data/en", f), "utf8")).readings.length, 0);
    expect(n).toBe(764);
    expect(readings.length).toBeGreaterThan(764);
  });

  it("no reading, nutshell, whole-chart line, term text, section one-liner or wellness line anywhere (sample, everything ticked)", () => {
    for (const style of ["south", "north"] as const) {
      const l = lay(FACTS, { style });
      expect(l.starts.map((s) => s.section)).toEqual(["houses", "dashas", "sadeSati", "transits", "panchanga", "positions", "charts", "end"]);
      const all = joined(l.pages);
      const tags = l.pages.flatMap((p) => p.ops).map((o) => (o.op === "text" ? (o.tag ?? "") : ""));
      expect(tags.filter((g) => /^(reading:|reminder|term|health)/.test(g))).toEqual([]);
      for (const r of readings) {
        const words = norm(r).split(" ");
        // A run of six words of every text (from its start), so a line that wrapped is still found.
        if (words.length >= 6) expect(all, r).not.toContain(words.slice(0, 6).join(" "));
      }
      for (const one of [t.chartPage.sadeSati.oneLiner, t.chartPage.transits.oneLiner, t.chartPage.panchanga.oneLiner, t.chartPage.planets.oneLiner, t.houseCard.healthNote ?? "", t.readings.slowGroup, t.readings.phaseGroup])
        if (one) expect(all, one).not.toContain(norm(one));
    }
  });

  it("the same with readings on prints them (the check above can fail)", () => {
    const all = joined(lay(EVERYTHING).pages);
    expect(readings.filter((r) => all.includes(norm(r).split(" ").slice(0, 6).join(" "))).length).toBeGreaterThan(100);
  });

  it("the 29 reference births, facts only: no reading tags, and the dasha tables have 9 rows per Mahadasha", () => {
    for (const b of BIRTHS) {
      const result = responseOf(b);
      const l = lay(FACTS, { result, birth: birthInputsOf(b), owner: { kind: "named", name: "Test" }, second: "transits" });
      const tags = l.pages.flatMap((p) => p.ops).map((o) => (o.op === "text" ? (o.tag ?? "") : ""));
      expect(tags.filter((g) => /^(reading:|reminder|term|health)/.test(g))).toEqual([]);
      expect(texts(l.pages).filter((s) => s === "Antardasha")).toHaveLength(9);
    }
  });

  it("Houses: one section, 'HOUSES' / the title, the table of the chosen houses, the note line (board PdfFactsHouses)", () => {
    const l = lay({ ...FACTS, on: { ...FACTS.on, words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, dashas: [], charts: [], houses: [1, 6, 12] });
    expect(l.pages).toHaveLength(3);
    const all = texts(l.pages);
    for (const w of ["HOUSES", "Sign, lord and planets of each house", "House", "Sign", "Lord, sits in", "Planets here", "Looked at by"]) expect(all).toContain(w);
    expect(all.filter((s) => /^(1st|6th|12th|2nd)$/.test(s))).toEqual(["1st", "6th", "12th"]);
    expect(joined(l.pages)).toContain('Whole-sign houses, counted from the Lagna. "Looked at by": the planets whose aspect (graha drishti) falls on the house.');
    // The sample: the 1st (Leo) holds Jupiter and Venus, its lord the Sun sits in the 12th.
    const row1 = joined(l.pages);
    expect(row1).toContain("1st Leo Sun, in the 12th Jupiter, Venus");
    expect(row1).toContain("6th Capricorn Saturn, in the 6th Saturn (R)");
    expect(l.starts.find((s) => s.section === "houses")!.label).toBe("Houses: 1st, 6th and 12th");
  });

  it("Dasha periods: header, summary, why line, then Antardasha · Dates · Length, the running one tinted '<planet> · now'", () => {
    const l = lay({ ...FACTS, on: { ...FACTS.on, words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, houses: [], charts: [], dashas: [2, 3] });
    const all = texts(l.pages);
    for (const w of ["MAHADASHA · NOW", "Jupiter Mahadasha", "Antardashas in the Jupiter Mahadasha", "Antardasha", "Dates", "Length", "Rahu · now", "MAHADASHA · NEXT", "Saturn Mahadasha"]) expect(all).toContain(w);
    expect(all.some((s) => /% through$/.test(s))).toBe(true);
    expect(joined(l.pages)).toContain("You are in the Jupiter Mahadasha. Jupiter rules your 5th and 8th houses and sits in your 1st house.");
    expect(all).toContain("2 years 4 months");
    // One tint (the running Antardasha) in the whole section.
    expect(l.pages.flatMap((p) => p.ops).filter((o) => o.op === "rect" && o.fill === "accent-soft")).toHaveLength(1);
  });

  it("lengths: whole years and months on the birth clock; under a month the days", () => {
    const L = (a: string, b: string) => periodLength(a, b, 19800, t);
    expect(L("2011-10-11T00:00:00Z", "2013-11-28T00:00:00Z")).toBe("2 years 1 month");
    expect(L("2013-11-28T00:00:00Z", "2016-06-10T00:00:00Z")).toBe("2 years 6 months");
    expect(L("2018-09-16T00:00:00Z", "2019-08-23T00:00:00Z")).toBe("11 months");
    expect(L("2027-10-11T00:00:00Z", "2030-10-14T00:00:00Z")).toBe("3 years");
    expect(L("2023-02-09T00:00:00Z", "2024-06-10T00:00:00Z")).toBe("1 year 4 months");
    expect(L("2024-06-01T00:00:00Z", "2024-06-13T00:00:00Z")).toBe("12 days");
    expect(L("2024-06-01T00:00:00Z", "2024-06-02T00:00:00Z")).toBe("1 day");
    // The birth clock decides the day: 20:00 UTC is the next day in India.
    expect(L("2024-01-10T20:00:00Z", "2024-02-10T10:00:00Z")).toBe("30 days");
  });

  it("Sade Sati: the periods with their phase dates, no phase readings; Transits: the table and the sign changes; Panchanga: the tiles", () => {
    const only = (k: "sadeSati" | "transits" | "panchanga") => lay({ ...FACTS, on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: false, [k]: true }, houses: [], dashas: [], charts: [] });
    const ss = texts(only("sadeSati").pages);
    expect(ss.filter((s) => s.startsWith("Rising: Saturn in"))).toHaveLength(sampleResult.transits.sadeSati.periods.length);
    expect(ss).not.toContain(t.readings.phaseGroup);
    const tr = texts(only("transits").pages);
    expect(tr).toContain("The next 10 years");
    expect(tr).not.toContain(t.readings.slowGroup);
    const pa = texts(only("panchanga").pages);
    for (const label of Object.values(en.chartPage.panchanga.labels)) expect(pa).toContain(label);
  });

  it("the cover and the last page do not change with the switch", () => {
    const on = lay({ ...EVERYTHING, on: { ...EVERYTHING.on, words: false } });
    const off = lay({ ...FACTS, on: { ...FACTS.on, words: false } });
    // Only "In this report"'s page numbers and the footer's "Page i of n" differ (fewer pages).
    const fixed = (ops: PdfOp[]) => ops.filter((o) => o.op !== "text" || !(o.tag?.startsWith("toc-page") || o.tag === "page-number"));
    expect(fixed(off.pages[0]!.ops)).toEqual(fixed(on.pages[0]!.ops));
    expect(off.pages.at(-1)!.ops.filter((o) => o.op !== "text" || o.tag !== "page-number")).toEqual(on.pages.at(-1)!.ops.filter((o) => o.op !== "text" || o.tag !== "page-number"));
  });
});

describe("Planet positions: Star lord and Rules, both modes (D-286 item 3)", () => {
  it("columns in order; the sample's rows as the board", () => {
    for (const readings of [true, false]) {
      const l = lay({ ...EVERYTHING, readings, on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: true }, houses: [], dashas: [], charts: [] });
      const all = texts(l.pages);
      const head = ["Planet", "Sign", "Degree", "Nakshatra · pada", "Star lord", "House", "Rules", "Dignity", "Retrograde", "Combust"];
      const at = head.map((h) => all.indexOf(h));
      expect(at.every((x) => x >= 0)).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
      const j = joined(l.pages);
      expect(j).toContain("Sun Cancer 27° 44′ 48″ Ashlesha · 4 Mercury 12 1st Friendly sign");
      expect(j).toContain("Rohini · 3 Moon 10 4th, 9th Neutral sign");
      expect(j).toMatch(/Rahu Sagittarius [^A-Z]+ Mula · 2 Ketu 5 —/);
      expect(j.includes(t.chartPage.planets.oneLiner)).toBe(readings);
    }
  });

  it("the 29 births: every row's star lord is its nakshatra's lord, its rules the houses it lords", () => {
    const CYCLE: GrahaCode[] = ["Ke", "Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me"];
    for (const b of BIRTHS) {
      const result = responseOf(b);
      const l = lay({ ...FACTS, on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: true }, houses: [], dashas: [], charts: [] }, { result });
      const j = joined(l.pages);
      for (const [code, body] of Object.entries(result.chart.bodies)) {
        const lord = grahaName(CYCLE[(body.nakshatra - 1) % 9]!, t);
        expect(lord).toBe(grahaName(body.nakshatraLord as GrahaCode, t));
        const rules = code === "La" ? [] : result.chart.houses.filter((h) => h.lord === code).map((h) => t.chart.southChart.ordinals[h.house - 1]);
        if (code === "Ra" || code === "Ke" || code === "La") expect(rules).toEqual([]);
        const name = t.chart.bodies[code as keyof typeof t.chart.bodies];
        expect(j, `${b.id} ${code}`).toContain(`${t.chart.nakshatras[body.nakshatra - 1]} · ${body.pada} ${lord} ${body.house} ${rules.length ? rules.join(", ") : "—"}`);
        expect(j).toContain(name);
      }
    }
  });
});

describe("Divisional charts (FR-DL-12)", () => {
  const chartOps = (pages: LaidPage[]) => pages.flatMap((p, i) => p.ops.filter((o): o is Extract<PdfOp, { op: "chart" }> => o.op === "chart").map((o) => ({ page: i, op: o })));

  it("last before the settings page, a new page, four to a page, the index line under each page, in the dropdown's order", () => {
    for (const n of [1, 3, 4, 5, 7, 18]) {
      const kinds = ALL_CHARTS.filter((k) => k !== "d9").slice(0, n);
      const l = lay({ ...EVERYTHING, on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, houses: [], dashas: [], charts: kinds });
      expect(l.starts.map((s) => s.section)).toEqual(["charts", "end"]);
      const pages = l.pages.filter((p) => p.section === "charts");
      expect(pages).toHaveLength(Math.ceil(n / CHARTS_PER_PAGE));
      expect(l.pages.indexOf(pages[0]!)).toBe(1);
      pages.forEach((p, i) => {
        const ops = p.ops.filter((o) => o.op === "chart");
        expect(ops).toHaveLength(Math.min(CHARTS_PER_PAGE, n - i * CHARTS_PER_PAGE));
        expect(p.ops.filter((o) => o.op === "text" && o.tag === "chart-index:0")).toHaveLength(1);
        expect(texts([p]).join(" ")).toContain("Houses count from each chart's own Lagna.");
      });
      const names = texts(pages).filter((s) => / \(D-\d+\)$/.test(s));
      expect(names).toEqual(kinds.map((k) => `${t.chart.vargas[k as Exclude<PdfChartKind, "d9">]} (D-${k.slice(1)})`));
      expect(texts([pages[0]!])).toEqual(expect.arrayContaining(["DIVISIONAL CHARTS", "Your divisional charts"]));
    }
  });

  it("the chart on page 1 is not printed again; with Transits (today) on page 1 every chosen chart prints", () => {
    const base = { ...EVERYTHING, on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, houses: [], dashas: [], charts: [...DEFAULT_CHARTS] };
    const d9 = lay(base, { second: "d9" });
    expect(chartOps(d9.pages).filter((c) => c.page > 0)).toHaveLength(6);
    expect(texts(d9.pages)).not.toContain("Navamsa (D-9)");
    expect(d9.starts.find((s) => s.section === "charts")!.label).toBe("Divisional charts: Hora, Drekkana, Chaturthamsa, Saptamsa, Dasamsa, Dwadasamsa");
    const sky = lay(base, { second: "transits" });
    expect(chartOps(sky.pages).filter((c) => c.page > 0)).toHaveLength(7);
    expect(texts(sky.pages)).toContain("Navamsa (D-9)");
    // Only the locked one chosen: no section.
    expect(lay({ ...base, charts: ["d9"] }, { second: "d9" }).starts.map((s) => s.section)).toEqual(["end"]);
  });

  it("each chart's name and its approved note (§7.5) always print, readings on or off", () => {
    for (const readings of [true, false]) {
      const l = lay({ ...EVERYTHING, readings, on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, houses: [], dashas: [], charts: [...ALL_CHARTS] }, { second: "transits" });
      const all = joined(l.pages);
      for (const k of ALL_CHARTS) expect(all).toContain(norm(chartNote(k, t)));
    }
    expect(chartNote("d2", t)).toBe("Each sign split into two halves. Read for money and resources. In this method every planet sits in Cancer or Leo; that is expected.");
    expect(chartNote("d9", t)).toBe("Each sign split into nine parts. Read alongside the main chart, often for relationships and how strong each planet is.");
  });

  it("the 29 births, South and North: every chart drawn from the live layout code, every body in the sign the chart page shows", () => {
    for (const b of BIRTHS) {
      const result = responseOf(b);
      for (const style of ["south", "north"] as const) {
        const l = lay({ ...EVERYTHING, on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, houses: [], dashas: [], charts: [...ALL_CHARTS] }, { result, birth: birthInputsOf(b), style, second: "transits" });
        const drawn = chartOps(l.pages).filter((c) => c.page > 0);
        expect(drawn).toHaveLength(19);
        drawn.forEach(({ op }, i) => {
          const kind = ALL_CHARTS[i]!;
          const model = imageChart(result, kind, style, t.chart);
          expect(op.ops).toEqual(chartDrawingOps(model, 2 + i));
          expect(op.scale).toBe(320 / 400);
          // Every body exactly once, in the sign the chart page draws it in (lib/drawn-chart.ts `signIn`, the
          // live drawings' source, itself checked against the JHora answer key in divisional-charts.test.ts).
          const placed = new Map<string, number>();
          if (style === "south") for (const box of model.boxes!) for (const lb of box.layout.labels) placed.set(lb.code, box.sign);
          else for (const h of model.houses!) for (const lb of h.layout.labels) placed.set(lb.code, h.sign);
          for (const code of Object.keys(result.chart.bodies) as BodyCode[]) expect(placed.get(code), `${b.id} ${kind} ${style} ${code}`).toBe(signIn(result.chart, code, kind));
          // The Lagna box is the 1st house of that chart's own Lagna.
          if (style === "south") expect(model.boxes!.find((x) => x.isLagna)!.sign).toBe(signIn(result.chart, "La", kind));
          else expect(model.houses![0]!.sign).toBe(signIn(result.chart, "La", kind));
        });
      }
    }
  }, 120_000);
});
