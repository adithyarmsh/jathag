// The chart page's drawn chart, its controls and its index (step 0.5.2, spec §6.3, §7, D-143; the index
// inside the guide card since 0.5.5, D-158; Rasi and Navamsa side by side on wide screens, the second
// chart's select, the guide card's index first since 0.5.5.1, D-164, D-165), plus the browser side of
// "Near <place>" (D-144) and the one remembered chart style (D-143 item 1).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { BirthChartSection } from "../app/birth-chart-section";
import { indexEntries } from "../app/chart-index";
import { GuideBody } from "../app/guide-card";
import { NorthChart } from "../app/north-chart";
import { SouthChart } from "../app/south-chart";
import { chartAriaLabel } from "./drawn-chart";
import { floatingPosition } from "./info-popup";
import { parseProfiles, PROFILES_KEY, serializeProfiles, type Profile } from "./profiles";

const WEB = join(import.meta.dirname, "..");
const res = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: "2026-11-28T12:00:00Z" },
);
const BIRTH = { dateTime: "14 Aug 1992, 6:45 AM", place: "Chennai, Tamil Nadu, India" };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const svgTexts = (html: string) => [...html.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]!);
const render = (kind: "d1" | "d9", style: "south" | "north") => {
  const label = chartAriaLabel(res.chart, kind, style, BIRTH, en.chart);
  const centre = kind === "d1" ? en.chart.drawing.centreD1 : en.chart.drawing.centreD9;
  return style === "south"
    ? renderToStaticMarkup(createElement(SouthChart, { chart: res.chart, kind, centre, label, t: en.chart }))
    : renderToStaticMarkup(createElement(NorthChart, { chart: res.chart, kind, label, t: en.chart }));
};

describe("the drawn charts (R01)", () => {
  it.each([
    ["d1", "south"],
    ["d9", "south"],
    ["d1", "north"],
    ["d9", "north"],
  ] as const)("%s %s: an image with a full sentence, no degrees, no Moon lines, theme colours only", (kind, style) => {
    const html = render(kind, style);
    expect(html).toMatch(/^<svg viewBox="0 0 400 400" role="img" aria-label="[^"]{80,}"/);
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,6}\b|rgb\(/); // no hard-coded colours
    const texts = svgTexts(html);
    // Planet labels: abbreviations and (R) only (no degrees, D-108)
    const labels = [...html.matchAll(/data-code="(\w\w)"[^>]*>([^<]*)</g)].map((m) => m[2]!);
    expect(labels).toHaveLength(10);
    for (const l of labels) expect(l).toMatch(/^(La|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)( \(R\))?$/);
    expect(labels).toContain("Sa (R)"); // R01's Saturn is retrograde, in D1 and D9 (D-143 item 4)
    expect(texts.join(" ")).not.toMatch(/Moon sign|Nakshatra|Pada|°/);
    // No click on planets yet (0.5.3)
    expect(html).not.toMatch(/<a |onclick|tabindex/i);
  });

  it("South centre: only the chart's name, in larger Fraunces (D-148 item 3; date, time and place are in the caption)", () => {
    for (const [kind, name] of [["d1", "Rasi (D1)"], ["d9", "Navamsa (D9)"]] as const) {
      const html = render(kind, "south");
      expect(svgTexts(html).at(-1)).toBe(name);
      expect([...html.matchAll(/data-centre="([^"]+)"/g)].map((m) => m[1])).toEqual(["name"]);
      // 20 units since 0.6.1.1.A (D-170; was 24)
      expect(html).toMatch(new RegExp(`font-size="20" class="chart-title fill-ink font-display" data-centre="name">${name.replace(/[()]/g, "\\$&")}</text>`));
      expect(text(html)).not.toContain("1992");
      expect(text(html)).not.toContain("Chennai");
    }
  });

  it("R01 D1 (as the SouthChart board): La Ju Ve in Leo, Su Me in Cancer, Sa (R) in Capricorn; D9 Lagna in Gemini (as JHora)", () => {
    const d1 = render("d1", "south");
    const box = (html: string, sign: number) => html.match(new RegExp(`<g transform="[^"]*" data-sign="${sign}" data-house="(\\d+)">([\\s\\S]*?)</g>`))!;
    expect(svgTexts(box(d1, 5)[2]!)).toEqual(["Leo", "1st", "La", "Ju", "Ve"]);
    expect(svgTexts(box(d1, 4)[2]!)).toEqual(["Cancer", "12th", "Su", "Me"]);
    expect(svgTexts(box(d1, 10)[2]!)).toEqual(["Capricorn", "6th", "Sa (R)"]);
    const d9 = render("d9", "south");
    expect(box(d9, 3)[1]).toBe("1");
    expect(svgTexts(box(d9, 3)[2]!).slice(0, 3)).toEqual(["Gemini", "1st", "La"]);
    // North D9: house 1 holds Gemini
    expect(render("d9", "north")).toMatch(/data-house="1" data-sign="3"><text[^>]*>Gem<\/text>/);
    expect(render("d1", "north")).toMatch(/data-house="1" data-sign="5"><text[^>]*>Leo<\/text>/);
  });
});

describe("the birth chart section: Rasi and Navamsa side by side on wide screens, one at a time below (spec §6.3, D-164, D-165)", () => {
  const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Meera's chart", place: "Chennai", t: en }));
  const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
  const at = (s: string, from = 0) => html.indexOf(s, from);

  it("opens on Rasi (D1), South style; the D1 | D9 switch is for narrower screens only, South | North for all", () => {
    const groups = [...html.matchAll(/<div role="radiogroup" aria-label="([^"]+)" class="([^"]+)">/g)].map((m) => [m[1], m[2]]);
    expect(groups).toEqual([
      ["Chart type", "toggle chart-switch"], // inside the narrower screens' row with the ▾ (0.6.1.1)
      ["Birth chart format", "toggle chart-switch"],
    ]);
    expect(html).toMatch(/<div class="chart-type-row single-only"><div role="radiogroup" aria-label="Chart type"/);
    expect(html).toMatch(/role="radio" aria-checked="true" tabindex="0" class="toggle-option">Rasi \(D1\)</);
    expect(html).toMatch(/role="radio" aria-checked="false" tabindex="-1" class="toggle-option chart-second-half"><span class="switch-name" style="--name-em:[\d.]+">Navamsa \(D9\)<\/span><svg aria-hidden="true"/);
    expect(html).toMatch(/role="radio" aria-checked="true" tabindex="0" class="toggle-option">South</);
    expect(html).not.toContain('class="chip"'); // the 0.5.2 chips are gone
    // both charts are drawn, D1 first; below 1088 px the one not chosen is invisible (it keeps its room)
    expect([...html.matchAll(/<div class="(chart-col[^"]*)" data-chart="(d\d+)" data-column="(\w+)">/g)].map((m) => [m[1], m[2], m[3]])).toEqual([
      ["chart-col", "d1", "d1"],
      ["chart-col chart-col-off", "d9", "second"], // the right chart opens on the Navamsa (D-167 item 4)
    ]);
    expect([...html.matchAll(/data-style="(\w+)" data-kind="(d\d)"/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual(["south d1", "south d9"]);
  });

  it("in order: heading, ONE caption, Rasi (title, chart, note), Navamsa (title, chart, note), hint, switches, the narrow note, guide link, Compare charts, tiles", () => {
    const order = [
      'class="type-label">Birth chart',
      "section-intro",
      'class="chart-caption max-sm:hidden"',
      'data-chart="d1"',
      ">Rasi (D-1)</h2>",
      "<svg",
      "chart-notes pair-only",
      'data-chart="d9"',
      'aria-label="Second chart"',
      "<svg",
      "chart-notes pair-only",
      'class="chart-hint"',
      'aria-label="Chart type"',
      'aria-label="Choose the second chart"',
      'aria-label="Birth chart format"',
      'class="chart-notes single-only"',
      'class="advanced-toggle guide-link"',
      'class="compare-soon max-sm:hidden"',
      'class="fact-tiles"',
    ];
    let from = 0;
    for (const s of order) {
      const i = at(s, from);
      expect(i, s).toBeGreaterThan(-1);
      from = i + 1;
    }
    expect(html.match(/class="chart-caption[ "]/g)).toHaveLength(1); // hidden on phones since 0.7.5.1 (spec §6.13)
    expect(html).toContain('<p class="chart-caption max-sm:hidden" aria-hidden="true">14 Aug 1992, 6:45 AM · Chennai, Tamil Nadu, India</p>');
    expect(html).not.toMatch(/birth-chart-facts|planet-list|index-button|index-card/);
  });

  it("the titles: \"Rasi (D-1)\" + \"your main chart\"; the second chart a native select (wide) or a plain title (narrower)", () => {
    expect(html).toContain('<div class="chart-col-title"><h2 class="chart-col-name">Rasi (D-1)</h2><span class="chart-col-sub">your main chart</span></div>');
    const d9 = /<div class="chart-col chart-col-off" data-chart="d9" data-column="second"><div class="chart-col-title">([\s\S]*?)<\/div>/.exec(html)![1]!;
    expect(d9).toMatch(/^<span class="select-wrap chart-second pair-only"><select class="form-input form-select chart-second-select" aria-label="Second chart" aria-describedby="([^"]+)">/);
    const sub = /aria-describedby="([^"]+)"/.exec(d9)![1]!;
    expect(d9).toContain(`<span id="${sub}" class="chart-col-sub pair-only">read alongside your main chart</span>`);
    expect(d9).toMatch(/<h2 class="chart-col-name single-only">Navamsa \(D-9\)<\/h2>$/);
  });

  it("the select lists all 20 entries in its three option groups, Today's sky first, no coming-soon line (D-165, D-167 item 4, D-176, D-208, D-211)", () => {
    const wide = /<select class="form-input form-select chart-second-select"[^>]*>([\s\S]*?)<\/select>/.exec(html)![1]!;
    expect(wide).toBe(
        '<optgroup label="Today&#x27;s sky"><option value="transits">Transits (today)</option></optgroup>' +
        '<optgroup label="Shodashavarga">' +
        '<option value="d2">Hora (D-2)</option><option value="d3">Drekkana (D-3)</option><option value="d4">Chaturthamsa (D-4)</option>' +
        '<option value="d7">Saptamsa (D-7)</option><option value="d9" selected="">Navamsa (D-9)</option>' +
        '<option value="d10">Dasamsa (D-10)</option><option value="d12">Dwadasamsa (D-12)</option>' +
        '<option value="d16">Shodasamsa (D-16)</option><option value="d20">Vimsamsa (D-20)</option><option value="d24">Chaturvimsamsa (D-24)</option>' +
        '<option value="d27">Bhamsa (D-27)</option><option value="d30">Trimsamsa (D-30)</option><option value="d40">Khavedamsa (D-40)</option>' +
        '<option value="d45">Akshavedamsa (D-45)</option><option value="d60">Shashtiamsa (D-60)</option>' +
        "</optgroup>" +
        '<optgroup label="Additional charts">' +
        '<option value="d5">Panchamsa (D-5)</option><option value="d6">Shashthamsa (D-6)</option>' +
        '<option value="d8">Ashtamsa (D-8)</option><option value="d11">Rudramsa (D-11)</option>' +
        "</optgroup>",
    );
    // the coming-soon line is gone (0.6.1.3, D-176 Q3 A)
    expect(html).not.toMatch(/value="soon"|coming soon\./);
    // two selects: the wide title and the phone arrow, the same list
    expect(html.match(/<select/g)).toHaveLength(2);
    const arrow = /<select class="chart-arrow-select"[^>]*>([\s\S]*?)<\/select>/.exec(html)![1]!;
    expect(arrow).toBe(wide);
    // the select is as wide as the longest chart name (a select is otherwise as wide as its longest line), 44 px, Fraunces 20
    const rule = /\n\.chart-second-select \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toMatch(/width: [\d.]+em;/);
    expect(rule).toContain("font-family: var(--font-display);");
    // about 15% smaller since 0.6.1.1.A (D-170): Fraunces 17 (was 20), 38 px high (was 44)
    expect(rule).toContain("font-size: 17px;");
    expect(rule).toContain("min-height: 38px;");
    expect(rule).toMatch(/line-height: 24px;[\s\S]*padding-block: 6px;/); // 24 + 2 × 6 + 2 × 1 border = 38
  });

  it("note boxes (D-170): every box holds ALL eight notes in one cell (only its own visible), the title on its own line", () => {
    const stacks = [...html.matchAll(/<div class="chart-notes (pair-only|single-only)">/g)].map((m) => m[1]);
    expect(stacks).toEqual(["pair-only", "pair-only", "single-only"]); // under Rasi, under the second chart, narrower screens
    const kinds = ["d1", "transits", "d2", "d3", "d4", "d7", "d9", "d10"]; // the list's order (Today's sky first since D-211)
    const stackAt = (i: number) => {
      const from = [...html.matchAll(/<div class="chart-notes /g)][i]!.index!;
      return [...html.slice(from).matchAll(/<div class="notice +(chart-note[^"]*)">([\s\S]*?)<\/div>/g)].slice(0, 8);
    };
    const visible = (shown: string) => kinds.map((k) => (k === shown ? "chart-note" : "chart-note chart-note-off"));
    expect(stackAt(0).map((m) => m[1])).toEqual(visible("d1"));
    expect(stackAt(1).map((m) => m[1])).toEqual(visible("d9")); // the right chart opens on Navamsa
    expect(stackAt(2).map((m) => m[1])).toEqual(visible("d1")); // narrower screens open on Rasi
    // the same eight texts in the same order in every stack, so every box has the same height
    for (const i of [1, 2]) expect(stackAt(i).map((m) => m[2])).toEqual(stackAt(0).map((m) => m[2]));
    expect(text(stackAt(0)[0]![2]!)).toBe(text(en.chartPage.chart.rasiNotice.replace(/[[\]]/g, "")));
    expect(text(stackAt(1)[6]![2]!)).toBe(text(en.chartPage.chart.navamsaNotice.replace(/[[\]]/g, "")));
    expect(css).toMatch(/\n\.chart-notes > \.chart-note \{\n  grid-area: 1 \/ 1;\n\}\n\.chart-note-off \{\n  visibility: hidden;\n\}/);
    // the bold title on its own first line
    expect(css).toMatch(/\n\.chart-note strong \{\n  display: block;\n\}/);
    expect(stackAt(0)[0]![2]).toMatch(/^<strong class="font-semibold">Rasi, the main chart\.<\/strong>/);
  });

  it("\"How to read your chart ›\" (the Advanced settings link style), then Compare charts on its own line, not clickable (D-160, D-164 item 5)", () => {
    const row = /<div class="chart-guide-row">([\s\S]*?)<\/p><\/div>/.exec(html)![1]!;
    expect(row).toMatch(/^<button type="button" class="advanced-toggle guide-link" aria-haspopup="dialog">How to read your chart<svg aria-hidden="true"[^>]*>/);
    // D-168 item 2: "Compare charts" + Coming soon + the short description, one paragraph that wraps as text
    expect(row).toMatch(
      /<p class="compare-soon max-sm:hidden"><span class="compare-soon-name">Compare charts<\/span> <span class="[^"]*">Coming soon<\/span> <span class="compare-soon-text">two or three charts side by side, with links highlighted, like a planet in the same sign in each\.<\/span>$/,
    );
    const compare = row.slice(row.indexOf("compare-soon"));
    expect(compare).not.toMatch(/<button|<a |tabindex|role=/); // not focusable or clickable
    expect(css).not.toMatch(/\.compare-soon[^{]*:hover/);
    expect(css).not.toMatch(/[,(]\s*\.compare-soon\b/); // not in the hover-grow lists
    expect(/\n\.advanced-toggle \{([^}]*)\}/.exec(css)![1]).toContain("min-height: 44px;");
    const guideRow = /\n\.chart-guide-row \{([^}]*)\}/.exec(css)![1]!;
    expect(guideRow).toContain("flex-direction: column;"); // each on its own line
    expect(guideRow).toContain("align-items: flex-start;");
  });

  it("widths: one centred column below 1088 px (at most 520 px; 440 px from 1024 px); from 1088 px left-aligned, two 440 px charts 32 px apart", () => {
    expect(css).toMatch(
      /\n\.birth-chart \{\n  max-width: 520px;\n  margin-inline: auto;\n\}\n@media \(width >= 64rem\) \{\n  \.birth-chart \{\n    max-width: 440px;\n  \}\n\}\n@media \(width >= 68rem\) \{\n  \.birth-chart \{\n    max-width: 912px;\n    margin-inline: 0;\n  \}\n\}/,
    );
    expect(css).toMatch(/@media \(width >= 68rem\) \{\n  \.chart-pair \{\n    grid-template-columns: 440px 440px;\n    column-gap: 32px;\n  \}/);
    expect(440 * 2 + 32).toBe(912);
    // South | North: 440 px, centred under both charts; the hint is centred under both
    expect(css).toMatch(/@media \(width >= 68rem\) \{\n  \.birth-chart-controls \{\n    width: 440px;\n    margin-inline: auto;\n  \}/);
    // the two layouts are switched at the same width, by CSS alone
    expect(css).toMatch(/@media \(width < 68rem\) \{\n  :is\(\.birth-chart, \.guide-card\) \.pair-only \{\n    display: none;/);
    expect(css).toMatch(/@media \(width >= 68rem\) \{\n  :is\(\.birth-chart, \.guide-card\) \.single-only \{\n    display: none;/);
    // narrower screens: both charts in one grid cell, the one not shown invisible; wide: both shown
    expect(css).toMatch(/\n\.chart-col \{\n  grid-area: 1 \/ 1;\n  min-width: 0;\n\}\n\.chart-col-off \{\n  visibility: hidden;\n\}/);
    expect(css).toMatch(/  \.chart-col \{\n    grid-area: auto;\n  \}\n  \.chart-col-off \{\n    visibility: visible;\n  \}/);
    // the drawing, guide row and tiles fill their column; no other width is set on them
    for (const c of ["birth-chart-drawing", "chart-guide-row", "fact-tiles"]) {
      const rules = [...css.matchAll(new RegExp(`\\.${c} \\{([^}]*)\\}`, "g"))].map((m) => m[1]).join("");
      expect(rules, c).not.toMatch(/(max-)?width: \d/);
    }
  });

  // The breakpoint (step 0.5.5.1): two 440 px charts + 32 px need 912 px in the content column, which is
  // the page (max 1168 px) minus 2 × 24 px padding minus the 40 px contents dashes and their 32 px gap.
  it.each([
    [1023, false],
    [1024, false],
    [1087, false],
    [1088, true],
    [1089, true],
    [1280, true],
    [1440, true],
  ])("at %i px: side by side = %s, and when side by side the two charts fit (with a 17 px scroll bar too)", (w, pair) => {
    expect(w >= 68 * 16).toBe(pair);
    const column = Math.min(w - 17, 1168) - 48 - 72;
    if (pair) expect(column).toBeGreaterThanOrEqual(912);
  });
  it.each([360, 390])("at %i px: one chart (phones), full width", (w) => {
    expect(w >= 68 * 16).toBe(false);
  });

  it("the three fact tiles are the D1 birth facts, three across from 640 px, the \"i\" in the corner", () => {
    expect(css).toMatch(/@media \(width >= 40rem\) \{\n  \.fact-tiles \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}\n\}/);
    expect(html.match(/<div class="fact-tile-info">/g)).toHaveLength(3);
    const v = text(html);
    // step 0.7.5.3.1 (D-248): phones show "Lagna" (the other two labels are already short)
    expect(v).toContain("Lagna (rising sign) Lagna Leo");
    expect(html).toContain('<span class="max-sm:hidden">Lagna (rising sign)</span><span class="sm:hidden">Lagna</span>');
    expect(v).toContain("Moon sign Aquarius");
    expect(v).toContain("Birth star Dhanishta 4");
  });

  it("neither the D1 / second choice nor the chosen second chart is remembered; the D9 notice has its own words", () => {
    const code = readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8");
    expect(code).toContain('useState<Shown>("d1")');
    expect(code).toContain("useState<SecondKind>(DEFAULT_SECOND)");
    expect(code).not.toMatch(/setItem|localStorage|chartKind|browserStore|history\.|router|searchParams/);
    expect(en.chartPage.chart.navamsaNotice).toMatch(/^\[Navamsa\.\] Each sign split into nine parts\./);
  });

  it("the words, all from en.json (D-063)", () => {
    expect(en.chartPage.chart.titles).toEqual({
      d1: "Rasi (D-1)",
      d1Sub: "your main chart",
      d9: "Navamsa (D-9)",
      d9Sub: "read alongside your main chart",
      transitsSub: "today's sky over your houses",
      second: "Second chart",
      groupShodashavarga: "Shodashavarga",
      groupAdditional: "Additional charts",
      groupSky: "Today's sky",
      secondArrow: "Choose the second chart",
    });
  });
});

describe("the guide card: the index first, one heading style (spec §7.3, D-130, D-164 item 6, D-165)", () => {
  const guide = renderToStaticMarkup(createElement(GuideBody, { t: en, titleId: "g" }));
  const css = readFileSync(join(WEB, "app/globals.css"), "utf8");

  it("signs Ari Aries … Pis Pisces, planets La … Ke and (R), from en.json", () => {
    const { signs, planets } = indexEntries(en.chart);
    expect(signs.map((s) => `${s.a} ${s.n}`)).toEqual([
      "Ari Aries", "Tau Taurus", "Gem Gemini", "Can Cancer", "Leo Leo", "Vir Virgo", "Lib Libra", "Sco Scorpio", "Sag Sagittarius", "Cap Capricorn", "Aqu Aquarius", "Pis Pisces",
    ]);
    expect(planets.map((s) => `${s.a} ${s.n}`)).toEqual([
      "La Lagna, rising sign", "Su Sun", "Mo Moon", "Ma Mars", "Me Mercury", "Ju Jupiter", "Ve Venus", "Sa Saturn", "Ra Rahu", "Ke Ketu", "(R) retrograde",
    ]);
  });

  it("the index FIRST (Signs, Planets; no INDEX eyebrow), a hairline, then the five sections", () => {
    const headings = [...guide.matchAll(/<h2 id="g-(\w+)" class="([^"]+)">([^<]+)<\/h2>/g)].map((m) => [m[1], m[3]]);
    expect(headings).toEqual([
      ["signs", "Signs"],
      ["planets", "Planets"],
      ["boxes", "The boxes"],
      ["letters", "The letters"],
      ["start", "Where it starts"],
      ["deeper", "Going deeper"],
      ["switches", "The switches"],
    ]);
    expect(guide).toMatch(/^<div class="guide-index"><section class="guide-part" aria-labelledby="g-signs" data-guide="signs">/);
    expect(guide).toMatch(/<\/section><\/div><section class="guide-part" aria-labelledby="g-boxes" data-guide="boxes">/);
    expect(text(guide)).not.toMatch(/\bIndex\b/);
    expect(en.chart.index).not.toHaveProperty("eyebrow");
    expect(css).not.toMatch(/index-eyebrow|chart-index-heading/);
    expect(css).toMatch(/\n\.guide-index \+ \.guide-part \{\n  margin-top: 24px;\n  padding-top: 20px;\n  border-top: 1px solid var\(--line\);\n\}/);
  });

  it("EVERY heading in the card has exactly the same style: the sub-heading with its gold line (one element)", () => {
    const classes = [...guide.matchAll(/<h2 id="g-\w+" class="([^"]+)">/g)].map((m) => m[1]);
    expect(classes).toHaveLength(7);
    expect(new Set(classes)).toEqual(new Set(["sub-heading guide-sub"]));
    expect(readFileSync(join(WEB, "app/guide-card.tsx"), "utf8").match(/className="sub-heading guide-sub"/g)).toHaveLength(1);
    // the index entries 13/20 px; 3 columns on phones, 4 on desktop
    expect(css).toMatch(/\n\.chart-index-grid \{[^}]*font-size: 13px;\n  line-height: 20px;/);
    expect(css).toMatch(/\.chart-index-grid \{[^}]*repeat\(3, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/@media \(width >= 64rem\) \{\n  \.chart-index-grid \{\n    grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
  });

  it("\"The switches\": today's words below 1088 px, the side-by-side words on wide screens (D-165 item 4), both with the Transits sentence (D-208)", () => {
    const sw = /data-guide="switches">[\s\S]*?<p class="guide-text">([\s\S]*?)<\/p>/.exec(guide)![1]!;
    expect(sw).toBe(
      '<span class="single-only">Rasi is your main chart. Navamsa splits each sign into nine and is read alongside it. South and North are two ways of drawing the same chart. Transits (today), in the same list, shows where the planets are today, with your birth Lagna as the 1st house.</span>' +
        '<span class="pair-only">Rasi, on the left, is your main chart. Navamsa, on the right, splits each sign into nine and is read alongside it. South and North are two ways of drawing the same chart. Transits (today), in the same list, shows where the planets are today, with your birth Lagna as the 1st house.</span>',
    );
  });

  it("the small \"Index\" button, its floating card and phone panel are gone (D-158)", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).not.toMatch(/\.index-(button|card|sheet|wrap|title-row)\b|chart-index-opener|chart-index-body/);
    expect(en.chart.index).not.toHaveProperty("button");
    expect(en.chart.index).not.toHaveProperty("close");
    expect(readFileSync(join(WEB, "app/chart-index.tsx"), "utf8")).not.toMatch(/export function ChartIndex|useState/);
  });

  it("reduced motion: chips and the toggle's sliding fill stop moving", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    const reduce = css.slice(css.indexOf("/* No movement for people who ask their device to reduce motion"));
    expect(reduce).toMatch(/\.chip,\n  \.toggle-fill,\n  \.toggle-option,/);
  });
});

// ---- The browser: a stand-in window with localStorage, events and fetch -----------------------------

class FakeStore {
  m = new Map<string, string>();
  blocked = false;
  getItem(k: string) {
    if (this.blocked) throw new Error("blocked");
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.blocked) throw new Error("blocked");
    this.m.set(k, v);
  }
}

let store: FakeStore;
let fetches: { url: string; body: string }[];
let answer: () => Promise<Response>;
beforeEach(() => {
  store = new FakeStore();
  fetches = [];
  answer = async () => new Response(JSON.stringify({ nearest: { label: "Chennai, Tamil Nadu, India" } }), { status: 200 });
  const target = new EventTarget();
  vi.stubGlobal("window", { localStorage: store, addEventListener: target.addEventListener.bind(target), removeEventListener: target.removeEventListener.bind(target), dispatchEvent: target.dispatchEvent.bind(target) });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    fetches.push({ url, body: String(init.body) });
    return answer();
  });
  vi.resetModules();
});
afterEach(() => vi.unstubAllGlobals());

describe("one remembered chart style (D-143 item 1)", () => {
  it('the toggle writes "chartStyle"; the form reads the same value (and the reverse)', async () => {
    const { setChartStyle } = await import("../components/chart-style-store");
    const { readChartStyle } = await import("./chart-style");
    expect(readChartStyle(store)).toBe("south");
    setChartStyle("north"); // the chart page toggle
    expect(store.m.get("chartStyle")).toBe("north");
    expect(readChartStyle(store)).toBe("north"); // what the home form's cards start with
    setChartStyle("south"); // the form after "See my chart"
    expect(readChartStyle(store)).toBe("south");
    // Both use the same store module
    for (const f of ["app/birth-form.tsx", "app/birth-chart-section.tsx"]) expect(readFileSync(join(WEB, f), "utf8")).toContain('from "@/components/chart-style-store"');
  });

  it("with blocked storage the choice lives in memory for the visit", async () => {
    store.blocked = true;
    const { setChartStyle } = await import("../components/chart-style-store");
    expect(() => setChartStyle("north")).not.toThrow();
    const code = readFileSync(join(WEB, "components/chart-style-store.ts"), "utf8");
    expect(code).toContain("let memory: ChartStyle | null = null;");
  });
});

describe('"Near <place>" in the browser (D-144)', () => {
  const manualProfile = (near?: string | null): Profile => ({
    id: "p1", name: "Meera", createdAt: "t", lastUsedAt: "t",
    birth: {
      date: "1992-08-14",
      time: { hour: "6", minute: "45", period: "am", second: null },
      where: { kind: "manual", manual: { lat: "13.087778", lng: "80.278333", utcOffsetSeconds: 19800, ...(near !== undefined ? { near } : {}) } },
    },
  });

  it("sends only the two numbers, once per pair of coordinates, and saves the label with the profile", async () => {
    store.m.set(PROFILES_KEY, serializeProfiles([manualProfile()]));
    const { nearestForProfile, lookupNearest } = await import("../components/nearest-place");
    const a = await nearestForProfile("p1", { lat: 13.087778, lng: 80.278333 });
    const b = await lookupNearest(13.087778, 80.278333);
    expect([a, b]).toEqual(["Chennai, Tamil Nadu, India", "Chennai, Tamil Nadu, India"]);
    expect(fetches).toEqual([{ url: "/api/places/nearest", body: '{"lat":13.087778,"lng":80.278333}' }]); // no date, time or name
    const saved = parseProfiles(store.m.get(PROFILES_KEY))[0]!;
    expect(saved.birth.where.kind === "manual" && saved.birth.where.manual.near).toBe("Chennai, Tamil Nadu, India");
  });

  it("none within 50 km is saved as null (not looked up again); a failure is silent and tried again later", async () => {
    store.m.set(PROFILES_KEY, serializeProfiles([manualProfile()]));
    answer = async () => new Response(JSON.stringify({ nearest: null }), { status: 200 });
    const { nearestForProfile, lookupNearest } = await import("../components/nearest-place");
    expect(await nearestForProfile("p1", { lat: 13.087778, lng: 80.278333 })).toBeNull();
    const saved = parseProfiles(store.m.get(PROFILES_KEY))[0]!;
    expect(saved.birth.where.kind === "manual" && saved.birth.where.manual.near).toBeNull();
    answer = async () => {
      throw new TypeError("offline");
    };
    expect(await lookupNearest(1, 2)).toBeUndefined();
    answer = async () => new Response("{}", { status: 500 });
    expect(await lookupNearest(1, 2)).toBeUndefined(); // asked again: the failure was not kept
    expect(fetches.filter((f) => f.body === '{"lat":1,"lng":2}')).toHaveLength(2);
  });

  it("the chart page looks up only profiles that have no label yet, and never waits for it", () => {
    const page = readFileSync(join(WEB, "app/chart-page.tsx"), "utf8");
    expect(page).toContain('shown.birth.where.manual.near === undefined');
    expect(page).toMatch(/void nearestForProfile\(/);
    const form = readFileSync(join(WEB, "app/birth-form.tsx"), "utf8");
    // Alongside the chart request, never awaited
    expect(form).toMatch(/if \(coords\) void lookupNearest\(coords\.lat, coords\.lng\);\n\s+let problem/);
    expect(form).toMatch(/if \(coords\) void nearestForProfile\(saved\.id, coords\);/);
  });

  it('shown only in the chart centre and the details bar: no "Near" in the form, Advanced settings or profile cards', () => {
    for (const f of ["app/advanced-settings.tsx", "app/birth-form.tsx", "app/profiles/profile-list.tsx", "lib/profiles-view.ts", "app/planet-table.tsx"]) {
      expect(readFileSync(join(WEB, f), "utf8"), f).not.toMatch(/shownPlace|drawing\.near|\.near\b/);
    }
    const page = readFileSync(join(WEB, "app/chart-page.tsx"), "utf8");
    expect(page.match(/shownPlace\(/g)).toHaveLength(1); // the chart centre / caption
    expect(readFileSync(join(WEB, "lib/chart-page.ts"), "utf8")).toMatch(/place: shownPlace\(birth, t\) \}\);\n\}/); // the details line
  });
});

describe("where a floating panel goes (lib/info-popup.ts floatingPosition)", () => {
  const INDEX_CARD_MAX_WIDTH = 400;
  const VIEW = { width: 1280, height: 800 };
  const button = (top: number) => ({ top, bottom: top + 44, left: 400, right: 480 });
  it("under the button, its right edge at the button's right, 400 px wide", () => {
    expect(floatingPosition(button(300), VIEW, 260, { maxWidth: INDEX_CARD_MAX_WIDTH, align: "end", minTop: 180 })).toEqual({ top: 350, left: 80, width: 400 });
  });
  it("above the button when it would run off the bottom and there is more room above", () => {
    expect(floatingPosition(button(600), VIEW, 260, { maxWidth: INDEX_CARD_MAX_WIDTH, align: "end", minTop: 180 })).toEqual({ top: 334, left: 80, width: 400 });
  });
  it("never under the fixed header and details bar (minTop)", () => {
    expect(floatingPosition(button(560), VIEW, 400, { maxWidth: INDEX_CARD_MAX_WIDTH, align: "end", minTop: 200 }).top).toBe(200);
  });
  it("inside the screen on a narrow window", () => {
    const p = floatingPosition({ top: 300, bottom: 344, left: 200, right: 280 }, { width: 360, height: 700 }, 300, { maxWidth: INDEX_CARD_MAX_WIDTH, align: "end" });
    expect(p).toEqual({ top: 350, left: 12, width: 336 });
  });
});
