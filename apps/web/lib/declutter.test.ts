// The phone declutter of the chart page (step 0.7.5.1, design spec §6.13, D-244, D-246) and the red "!"
// on birth-form errors (D-231). Server renders of the real sections for the sample chart (made-up R01),
// plus the CSS rules that make them phone-only. What needs a real browser (the bar sticking, a jump's
// landing, page width at 360 / 390 px with every fold open) was measured in the browser too (PR report);
// here the same numbers are checked from the CSS.
import { vi } from "vitest";

// chart-page.tsx uses the app router; these server renders have none, so a stand-in.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/chart" }));
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { BirthChartSection } from "../app/birth-chart-section";
import { PlanetsSection } from "../app/chart-page";
import { PhoneContents, SectionBar } from "../app/contents-panel";
import { DashaList } from "../app/dasha-list";
import { ChartSection } from "../app/list-bits";
import { LifeAreaList } from "../app/life-area-list";
import { PanchangaSection } from "../app/panchanga-section";
import { RightNow } from "../app/right-now";
import { SadeSatiSection } from "../app/sade-sati-section";
import { TransitList } from "../app/transit-list";
import { FieldError } from "../components/field";
import { ErrorIcon } from "../components/icons";
import { activeIndex, readingLine, SECTIONS } from "./contents";
import { dashaFoldLabel, foldedDashaRows, nextChangesLabel, sadeSatiFoldLabel, SLOW_PLANETS, slowFirst, type RowStatus } from "./declutter";
import { listContext } from "./list-context";
import { mahaRows } from "./period-view";
import { sadeSatiRows } from "./sade-sati-view";

const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const text = (h: string) =>
  h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
/** The CSS rules inside `@media (width < 40rem) { … }` blocks (one level of nesting). */
const phoneCss = [...css.matchAll(/@media \(width < 40rem\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");
const wideCss = [...css.matchAll(/@media \(width >= 40rem\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");
const rule = (sel: string, from = css) => {
  const m = new RegExp(`(?:^|\\n|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(from);
  expect(m, sel).not.toBeNull();
  return m![1]!;
};

// The sample chart (made-up R01) at a fixed moment: Jupiter Mahadasha now, Saturn next.
const R01 = { date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } };
const res = calculateChartResponse(R01, { asOf: "2026-12-03T06:00:00Z" });
const ctx = listContext(res, en);
// Before birth: no Mahadasha is running.
const unborn = listContext(calculateChartResponse(R01, { asOf: "1990-01-01T00:00:00Z" }), en);
const BIRTH = { dateTime: "14 Aug 1992, 6:45 AM", place: "Chennai, Tamil Nadu, India" };
const p = en.chartPage;

describe("section bar (spec §6.13, §3.10)", () => {
  const bar = html(createElement(SectionBar, { t: p.contents, active: "dashas" }));
  const chips = [...bar.matchAll(/<a href="#([^"]+)" data-section="[^"]+" aria-label="([^"]+)"( aria-current="true")? class="chip section-chip">([^<]+)<\/a>/g)];

  it("one chip per section in page order, with the approved short labels", () => {
    expect(chips.map((c) => c[1])).toEqual([...SECTIONS]);
    expect(chips.map((c) => c[4])).toEqual(["Chart", "Now", "Dashas", "Life areas", "Panchanga", "Sade Sati", "Transits", "Positions"]);
  });

  it('a nav named "Sections of this chart"; each chip named by the full section name, which contains its label', () => {
    expect(bar).toMatch(/^<nav aria-label="Sections of this chart" class="section-bar sm:hidden">/);
    expect(chips.map((c) => c[2])).toEqual(["Birth chart", "Right now", "Dashas", "Life areas", "Panchanga", "Sade Sati", "Transits", "Planet positions"]);
    for (const c of chips) expect(c[2]!.toLowerCase()).toContain(c[4]!.toLowerCase());
  });

  it("the current chip is marked (aria-current), one at a time", () => {
    expect(chips.filter((c) => c[3]).map((c) => c[1])).toEqual(["dashas"]);
    expect(css).toMatch(/\.chip\[aria-current="true"\] \{\s*background-color: var\(--accent\);/);
  });

  it("keyboard: every chip is a real link (Tab reaches it, Enter follows it), no tabindex games", () => {
    expect(chips).toHaveLength(8);
    expect(bar).not.toContain("tabindex");
    expect(source("app/contents-panel.tsx")).toMatch(/onClick=\{\(e\) => \{\s*e\.preventDefault\(\);\s*goToSection\(id\);/);
  });

  it("phones only: hidden from 640 px; the round Contents button is hidden on phones and still there on tablets", () => {
    expect(bar).toContain('class="section-bar sm:hidden"');
    const fab = html(createElement(PhoneContents, { t: p.contents, active: "chart" }));
    expect(fab).toContain('class="contents-fab max-sm:hidden"');
    // .contents-fab sets its own display, so the phone rule must also be in the CSS (unlayered beats Tailwind)
    expect(rule(".contents-fab", phoneCss)).toContain("display: none");
    expect(rule(".contents-fab")).not.toContain("display: none");
    expect(css).toMatch(/@media \(width >= 64rem\) \{\s*\.contents-phone \{ display: none; \}/);
  });

  it("sticky right under the header, scrolls sideways with no visible scrollbar", () => {
    const r = rule(".section-bar");
    expect(r).toMatch(/position: sticky;/);
    expect(r).toMatch(/top: 61px;/); // header 60 + its 2 px line, the lower pixel over the bar (0.8.5.B)
    expect(r).toMatch(/overflow-x: auto;/);
    expect(r).toMatch(/scrollbar-width: none;/);
    expect(css).toMatch(/\.section-bar::-webkit-scrollbar \{\s*display: none;/);
    expect(rule(".section-bar-list")).toMatch(/width: max-content;/);
    expect(rule(".section-chip")).toMatch(/white-space: nowrap;/);
  });

  it("a jump lands with the heading visible below the bar: scroll-padding = bar top 61 + bar 57 + 16", () => {
    const top = Number(/top: (\d+)px;/.exec(rule(".section-bar"))![1]);
    const height = Number(/height: (\d+)px;/.exec(rule(".section-bar"))![1]);
    const pad = Number(/scroll-padding-top: (\d+)px;/.exec(rule("html:has(.section-bar)", phoneCss))![1]);
    expect(top + height).toBe(118);
    expect(pad).toBe(134);
    // the section's top (its eyebrow, then the heading) lands at the padding line, 16 px under the bar
    expect(pad - (top + height)).toBe(16);
  });

  it("the current chip follows scrolling on the same line (the last section whose top passed just under the bar)", () => {
    const line = readingLine(134);
    // the sections' tops while scrolling: Dashas has just passed the line, Life areas has not
    expect(activeIndex([-2000, -1200, 140, 700, 1400, 2100, 2800, 3500], line, false)).toBe(2);
    expect(activeIndex([-2000, -1200, -400, 120, 1400, 2100, 2800, 3500], line, false)).toBe(3);
    expect(line).toBe(150); // 1 px lower since the 2 px header line (0.8.5.B)
    // the end of the page: the last section
    expect(activeIndex([-5000, -4000, -3000, -2000, -1000, -500, 200, 500], line, true)).toBe(7);
  });

  it("the current chip is kept in view inside the row (sideways only)", () => {
    const src = source("app/contents-panel.tsx");
    expect(src).toContain("nav.scrollTo({ left: Math.max(0, to)");
    expect(src).not.toMatch(/chip\.scrollIntoView/);
  });
});

describe('section intros move into an "i" on phones', () => {
  const rendered = {
    chart: html(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en })),
    "right-now": html(createElement(RightNow, { ctx })),
    dashas: html(createElement(DashaList, { ctx })),
    "sade-sati": html(createElement(SadeSatiSection, { ctx })),
    transits: html(createElement(TransitList, { ctx })),
    planets: html(createElement(PlanetsSection, { result: res, t: en })),
  };
  const intro = (h: string) => /<p class="section-intro max-sm:hidden">([\s\S]*?)<\/p>/.exec(h)![1]!;
  const popup = (h: string) => {
    const info = /<span class="section-info sm:hidden"[\s\S]*?<\/div><\/div><\/span><\/span>/.exec(h)![0]; // the panel's end (its text may hold spans, D-301)
    return {
      label: /aria-label="([^"]+)"/.exec(info)![1],
      title: /class="info-panel-title">([^<]+)</.exec(info)![1],
      body: /<div class="info-panel-body"><p>([\s\S]*?)<\/p><\/div>/.exec(info)![1]!,
    };
  };

  it.each(Object.entries(rendered))("%s: the same words in the pop-up, titled by the eyebrow, button \"About this section\"", (_id, h) => {
    const pop = popup(h);
    expect(pop.label).toBe("About this section");
    expect(pop.title).toBe(text(/<p class="type-label section-eyebrow max-sm:sr-only">([^<]+)<\/p>/.exec(h)![1]!));
    expect(pop.body).toBe(intro(h));
  });

  it('e.g. Dasha periods: title "Dasha periods", the Vimshottari line (tap / click switched as under the heading)', () => {
    const pop = popup(rendered.dashas);
    expect(pop.title).toBe("Dasha periods");
    expect(text(pop.body)).toContain(p.dashas.oneLinerTap);
    expect(text(pop.body)).toContain(p.dashas.oneLinerClick);
  });

  it("from 640 px the intro stays under the heading and the i is not shown", () => {
    for (const h of Object.values(rendered)) {
      expect(h).toContain('<p class="section-intro max-sm:hidden">');
      expect(h).toContain('class="section-info sm:hidden"');
    }
    expect(rule(".section-intro")).not.toContain("display");
  });

  it("Life areas and Panchanga (one-liners already hidden on phones, D-194, D-205) get no i", () => {
    for (const h of [html(createElement(LifeAreaList, { ctx })), html(createElement(PanchangaSection, { ctx, birthDate: R01.date }))]) {
      expect(h).not.toContain("section-info");
      expect(h).toContain('<p class="section-intro max-sm:hidden">');
    }
  });

  it("a section with no intro gets no i", () => {
    const h = html(createElement(ChartSection, { id: "planets", eyebrow: "E", heading: "H", infoLabel: "About this section" } as Parameters<typeof ChartSection>[0], null));
    expect(h).not.toContain("section-info");
    expect(h).not.toContain("section-intro");
  });

  it("section headings 20/27 on phones (0.9.7b.1, D-309); a very long name wraps instead of widening the page", () => {
    expect(rule(".chart-section .section-heading.type-h2", phoneCss)).toMatch(/font-size: 20px;\s*line-height: 27px;/);
    expect(rendered.chart).toMatch(/<h1 id="chart-title" tabindex="-1" class="type-h1 section-heading min-w-0 \[overflow-wrap:anywhere\]">/);
  });
});

describe("chart section top (spec §6.13)", () => {
  const block = createElement("p", { className: "title-block-test" }, "14 Aug 1992 · 6:45 AM · Chennai, Tamil Nadu, India");
  const chart = html(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en, titleBlock: block }));

  it("one title block: eyebrow (screen readers only on phones since 0.9.7b.1), h1, then the title block right under the heading row", () => {
    expect(chart).toMatch(/<p class="type-label section-eyebrow max-sm:sr-only">Birth chart<\/p><div class="section-title-row mt-2 max-sm:mt-0"><h1[^>]*>Sample chart<\/h1>[\s\S]*?<\/div><p class="title-block-test">/);
  });

  it("the sample's block (date and place once, the note, Make your own chart) is phones only, and its separate bar is hidden there", () => {
    const page = source("app/chart-page.tsx");
    expect(page).toContain('<div className="chart-title-block sm:hidden">');
    expect(page).toContain('shown.source.kind === "sample" ? "details-sticky max-sm:hidden" : "details-sticky"');
    expect(page).toMatch(/chart-title-block sm:hidden">\s*<p[^>]*>\{detailsLine\(shown\.birth, t, timeFormat\)\}<\/p>\s*<p[^>]*>\{p\.details\.sampleNote\}<\/p>\s*<div className="mt-3 flex flex-wrap gap-2">\s*<NewChartButton/);
  });

  it("a saved chart keeps its details bar; on phones its name is not shown twice (the h1 has it)", () => {
    expect(source("app/chart-page.tsx")).toContain('<p className="font-display text-[22px] leading-7 break-words max-sm:sr-only">{names.barName}</p>');
  });

  it("the date and place are not repeated above the chart on phones; no Compare charts at any width (0.9.7a)", () => {
    expect(chart).toContain('<p class="chart-caption max-sm:hidden" aria-hidden="true">');
    expect(chart).not.toContain("compare-soon");
    expect(chart).toContain("guide-link"); // How to read your chart stays
    expect(chart).toContain("chart-arrow-select"); // the second-chart control stays
  });

  it("Lagna, Moon sign, Birth star: one row of three small tiles on phones (12 px label since 0.9.7b.1, Fraunces 16–19 since 0.7.5.4, long values wrap)", () => {
    expect([...chart.matchAll(/<li class="fact-tile">/g)]).toHaveLength(3);
    expect(rule(".fact-tiles", phoneCss)).toMatch(/display: flex;\s*flex-wrap: wrap;/); // three in a row, one column only where a name would need < 12 px (D-309)
    expect(rule(".fact-tile", phoneCss)).toMatch(/flex: 1 1 calc\(\(var\(--stack-at, 0px\) - 100%\) \* 999\);/);
    expect(rule(".fact-tile-label", phoneCss)).toMatch(/font-size: 12px;/);
    const v = rule(".fact-tile-value", phoneCss);
    expect(v).toMatch(/font-size: max\(12px, min\(clamp\(16px, 4\.4vw, 19px\), calc\(\(100cqi - 4px\) \/ var\(--word-em, 1\)\)\)\);/); // D-255, 0.9.7a; never under 12 px (D-309)
    expect(v).toMatch(/overflow-wrap: normal;/); // never inside a word (D-251)
  });
});

describe("folded lists (phones only; desktop shows everything)", () => {
  // Folded on EVERY screen size since 0.9.7a.1 (D-300, spec §6.5): phones 3 rows, tablets and desktop 4.
  describe("Dashas", () => {
    const statuses = mahaRows(ctx).map((r) => r.status as RowStatus);
    const folded = html(createElement(DashaList, { ctx }));
    const open = html(createElement(DashaList, { ctx, defaultOpen: true }));
    const marks = (h: string, size: "phone" | "wide") =>
      [...h.matchAll(/<li data-fold-phone="(shown|hidden)" data-fold-wide="(shown|hidden)">[\s\S]*?data-status="([a-zA-Z]+)"/g)].map((m) => ({ fold: size === "phone" ? m[1] : m[2], status: m[3] }));
    const names = (h: string, size: "phone" | "wide") =>
      [...h.matchAll(/<li data-fold-phone="(shown|hidden)" data-fold-wide="(shown|hidden)">[\s\S]*?class="maha-title">([^<]+)</g)]
        .filter((m) => (size === "phone" ? m[1] : m[2]) === "shown")
        .map((m) => m[3]);

    it("the sample (R01, Jupiter Mahadasha now): phones Jupiter, Saturn, Mercury; desktop Rahu (done), Jupiter, Saturn, Mercury", () => {
      expect(statuses.indexOf("now")).toBe(2); // Jupiter
      expect(foldedDashaRows(statuses, "phone")).toEqual([2, 3, 4]);
      expect(foldedDashaRows(statuses, "wide")).toEqual([1, 2, 3, 4]);
      expect(names(folded, "phone")).toEqual(["Jupiter Mahadasha", "Saturn Mahadasha", "Mercury Mahadasha"]);
      expect(names(folded, "wide")).toEqual(["Rahu Mahadasha", "Jupiter Mahadasha", "Saturn Mahadasha", "Mercury Mahadasha"]);
      expect(marks(folded, "wide").filter((m) => m.fold === "shown").map((m) => m.status)).toEqual(["done", "now", "next", "later"]);
      expect(folded).toContain('data-folded=""');
      expect(folded).not.toMatch(/<li class=/); // no Tailwind class: CSS hides by the marks while folded
    });

    it("the CSS: phones hide the rows marked for phones, wider screens the rows marked for them, only while folded", () => {
      expect(phoneCss).toMatch(/\.maha-rows\[data-folded\] > li\[data-fold-phone="hidden"\],\s*\.fold-wide \{\s*display: none;/);
      expect(wideCss).toMatch(/\.maha-rows\[data-folded\] > li\[data-fold-wide="hidden"\],\s*\.fold-phone \{\s*display: none;/);
      // the Dasha button stays at every size; the other fold buttons stay phones only
      expect(wideCss).toContain(".fold-button:not(.fold-all-sizes)");
    });

    it('the button at every size: "Show all 9 periods (…)" counting the rows hidden at that size, aria-expanded', () => {
      expect(dashaFoldLabel(statuses, p.dashas, "phone")).toBe("Show all 9 periods (2 done, 4 later)");
      expect(dashaFoldLabel(statuses, p.dashas, "wide")).toBe("Show all 9 periods (1 done, 4 later)");
      expect(folded).toMatch(
        /<button type="button" class="fold-button fold-all-sizes" aria-expanded="false" aria-controls="[^"]+" data-fold-button="dashas"><span class="fold-phone">Show all 9 periods \(2 done, 4 later\)<\/span><span class="fold-wide">Show all 9 periods \(1 done, 4 later\)<\/span><\/button>/,
      );
      expect(folded).not.toMatch(/fold-button[^"]*\bsm:hidden/); // not phones only any more
    });

    it('opened: all nine in their usual order, the button reads "Show fewer"', () => {
      expect(open).not.toContain("data-folded");
      expect([...open.matchAll(/<li data-fold-phone=/g)]).toHaveLength(9);
      expect(open).toMatch(/aria-expanded="true"[^>]*>Show fewer<\/button>/);
      const keys = [...open.matchAll(/data-period="([^"]+)"/g)].map((m) => m[1]);
      expect(keys).toEqual(mahaRows(ctx).map((r) => r.key));
    });

    it("tablet and desktop: at most ONE finished Mahadasha; none finished yet: the current one and the next three", () => {
      const L = (n: number) => Array<RowStatus>(n).fill("later");
      const D = (n: number) => Array<RowStatus>(n).fill("done");
      // the birth Mahadasha still running: nothing finished
      const first: RowStatus[] = ["now", "next", ...L(7)];
      expect(foldedDashaRows(first, "wide")).toEqual([0, 1, 2, 3]);
      expect(foldedDashaRows(first, "phone")).toEqual([0, 1, 2]);
      // several finished: only the latest one
      const late: RowStatus[] = [...D(5), "now", "next", ...L(2)];
      expect(foldedDashaRows(late, "wide")).toEqual([4, 5, 6, 7]);
      expect(foldedDashaRows(late, "phone")).toEqual([5, 6, 7]);
      // a period that ended before birth is not a finished one
      const pre: RowStatus[] = ["beforeBirth", "now", "next", ...L(6)];
      expect(foldedDashaRows(pre, "wide")).toEqual([1, 2, 3, 4]);
      // near the end of the cycle the list stops at the last period
      const end: RowStatus[] = [...D(7), "now", "next"];
      expect(foldedDashaRows(end, "wide")).toEqual([6, 7, 8]);
      expect(foldedDashaRows(end, "phone")).toEqual([7, 8]);
    });

    it("the counts in the label follow the rows hidden at that size; a part that is 0 is left out", () => {
      const first: RowStatus[] = ["now", "next", "later", "later", "later", "later", "later", "later", "later"];
      expect(dashaFoldLabel(first, p.dashas, "phone")).toBe("Show all 9 periods (6 later)");
      expect(dashaFoldLabel(first, p.dashas, "wide")).toBe("Show all 9 periods (5 later)");
      const end: RowStatus[] = ["done", "done", "done", "done", "done", "done", "done", "now", "next"];
      expect(dashaFoldLabel(end, p.dashas, "phone")).toBe("Show all 9 periods (7 done)");
      expect(dashaFoldLabel(end, p.dashas, "wide")).toBe("Show all 9 periods (6 done)");
      const pre: RowStatus[] = ["beforeBirth", "done", "done", "done", "done", "done", "done", "done", "now"];
      expect(dashaFoldLabel(pre, p.dashas, "phone")).toBe("Show all 9 periods (8 done)");
      expect(dashaFoldLabel(pre, p.dashas, "wide")).toBe("Show all 9 periods (7 done)");
    });

    it("no running Mahadasha: the first three / four rows (before birth, or more than 120 years after it)", () => {
      const s = mahaRows(unborn).map((r) => r.status as RowStatus);
      expect(s).not.toContain("now");
      expect(foldedDashaRows(s, "phone")).toEqual([0, 1, 2]);
      expect(foldedDashaRows(s, "wide")).toEqual([0, 1, 2, 3]);
      expect(dashaFoldLabel(s, p.dashas, "phone")).toBe("Show all 9 periods (6 later)");
      expect(dashaFoldLabel(s, p.dashas, "wide")).toBe("Show all 9 periods (5 later)");
      const h = html(createElement(DashaList, { ctx: unborn }));
      expect([...h.matchAll(/data-fold-phone="shown"/g)]).toHaveLength(3);
      expect([...h.matchAll(/data-fold-wide="shown"/g)]).toHaveLength(4);
      // every period over (a birth more than 120 years ago)
      const old = calculateChartResponse(R01, { asOf: "2140-01-01T00:00:00Z" });
      const os = mahaRows(listContext(old, en)).map((r) => r.status as RowStatus);
      expect(os).not.toContain("now");
      expect(foldedDashaRows(os, "phone")).toEqual([0, 1, 2]);
      expect(foldedDashaRows(os, "wide")).toEqual([0, 1, 2, 3]);
      expect(dashaFoldLabel(os, p.dashas, "wide")).toBe("Show all 9 periods (5 done)");
    });
  });

  describe("Sade Sati", () => {
    const rows = sadeSatiRows(ctx);
    const folded = html(createElement(SadeSatiSection, { ctx }));
    const open = html(createElement(SadeSatiSection, { ctx, defaultOpen: true }));

    it("the status card stays; the period rows fold behind the button (count from the chart)", () => {
      expect(rows).toHaveLength(5);
      expect(folded).toContain("ss-status");
      expect(folded).toMatch(/<button type="button" class="fold-button sm:hidden" aria-expanded="false" aria-controls="([^"]+)" data-fold-button="sade-sati">All 5 Sade Sati periods, birth to 120 years<\/button>/);
      const id = /data-fold-button="sade-sati"/.test(folded) && /aria-controls="([^"]+)" data-fold-button="sade-sati"/.exec(folded)![1];
      expect(folded).toContain(`<div id="${id}" class="max-sm:hidden" data-fold="folded">`);
      // the sub-heading is said by the button on phones
      expect(folded).toContain('class="sub-heading ss-rows-title mt-8 max-sm:hidden"');
    });

    it('opened: every row, the button reads "Hide the other periods"', () => {
      expect(open).toMatch(/aria-expanded="true"[^>]*>Hide the other periods<\/button>/);
      expect(open).toMatch(/<div id="[^"]+" data-fold="open">/);
      expect([...open.matchAll(/data-sade-sati="\d+" data-status/g)]).toHaveLength(5);
    });

    it('one period: "The Sade Sati period, birth to 120 years"', () => {
      expect(sadeSatiFoldLabel(1, p.sadeSati)).toBe("The Sade Sati period, birth to 120 years");
      expect(sadeSatiFoldLabel(3, p.sadeSati)).toBe("All 3 Sade Sati periods, birth to 120 years");
    });
  });

  describe("Transits", () => {
    const planets = (h: string) => [...h.matchAll(/<tr class="(transit-row[^"]*)" data-planet="([A-Za-z]+)"/g)].map((m) => ({ code: m[2], hidden: m[1]!.includes("max-sm:hidden") }));
    const phone = html(createElement(TransitList, { ctx, phone: true }));
    const phoneAll = html(createElement(TransitList, { ctx, phone: true, defaultAll: true }));
    const wide = html(createElement(TransitList, { ctx }));

    it("phones: Saturn, Jupiter, Rahu, Ketu first; the five others after them, hidden until opened", () => {
      expect(planets(phone)).toEqual([
        ...["Sa", "Ju", "Ra", "Ke"].map((code) => ({ code, hidden: false })),
        ...["Su", "Mo", "Ma", "Me", "Ve"].map((code) => ({ code, hidden: true })),
      ]);
      expect(phone).toMatch(/aria-expanded="false" aria-controls="[^"]+" data-fold-button="transits">Show all 9 planets<\/button>/);
    });

    it('opened: all nine, the button reads "Show the slow planets only"', () => {
      expect(planets(phoneAll).every((r) => !r.hidden)).toBe(true);
      expect(planets(phoneAll)).toHaveLength(9);
      expect(phoneAll).toMatch(/aria-expanded="true"[^>]*>Show the slow planets only<\/button>/);
    });

    it("wider screens: the usual order (the fold only hides on phones)", () => {
      expect(planets(wide).map((r) => r.code)).toEqual(["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]);
      expect(slowFirst(planets(wide).map((r) => ({ code: r.code! as (typeof SLOW_PLANETS)[number] }))).map((r) => r.code)).toEqual(["Sa", "Ju", "Ra", "Ke", "Su", "Mo", "Ma", "Me", "Ve"]);
    });

    it('"Next sign changes · 3" and "The next 10 years" are closed openers on phones', () => {
      expect(nextChangesLabel(3, p.transits)).toBe("Next sign changes · 3");
      expect(nextChangesLabel(0, p.transits)).toBe("Next sign changes");
      for (const [name, label] of [
        ["next-changes", "Next sign changes · 3"],
        ["next-years", "The next 10 years"],
      ] as const) {
        const m = new RegExp(`<button type="button" class="phone-opener sm:hidden" aria-expanded="false" aria-controls="([^"]+)" data-fold-button="${name}"><span>${label}</span>`).exec(wide);
        expect(m, name).not.toBeNull();
        expect(wide).toContain(`<div id="${m![1]}" class="contents max-sm:hidden" data-fold="folded">`);
      }
    });
  });

  describe("Planet positions", () => {
    const h = html(createElement(PlanetsSection, { result: res, t: en }));
    it('the heading stays; the table sits behind "Show the table" on phones', () => {
      expect(h).toContain(">The exact numbers</h2>");
      const m = /<button type="button" class="phone-opener mt-5 sm:hidden" aria-expanded="false" aria-controls="([^"]+)" data-fold-button="planets"><span>Show the table<\/span>/.exec(h);
      expect(m).not.toBeNull();
      expect(h).toContain(`<div id="${m![1]}" class="mt-6 max-sm:hidden" data-fold="folded"><div class="card-outer`);
      expect(source("app/chart-page.tsx")).toContain("{open ? p.hideTable : p.showTable}");
    });
  });

  it("desktop and tablets: fold buttons and openers never show, folded items are hidden only below 640 px", () => {
    expect(rule(".fold-button:not(.fold-all-sizes),\n  .phone-opener", wideCss)).toContain("display: none");
    for (const f of ["app/dasha-list.tsx", "app/sade-sati-section.tsx", "app/transit-list.tsx", "app/chart-page.tsx"]) {
      const src = source(f);
      // class strings: a plain `hidden` (all widths) only where something shows it again (lg:inline, older)
      const classes = [...src.matchAll(/className=\{?(?:"([^"]*)"|`([^`]*)`|[^}]*?"([^"]*)"\s*:\s*"([^"]*)")/g)].flatMap((m) => m.slice(1).filter(Boolean));
      for (const c of classes) if (c.split(/\s+/).includes("hidden")) expect(c, f).toMatch(/\b(?:sm|md|lg):(?:inline|block|flex|table-cell)\b/);
    }
  });

  it("nothing about a fold is stored (open state lives in the component only)", () => {
    for (const f of ["app/dasha-list.tsx", "app/sade-sati-section.tsx", "app/transit-list.tsx"]) expect(source(f)).not.toMatch(/localStorage|browserStore|sessionStorage/);
  });
});

describe("Panchanga 2 × 3 on phones and spacing", () => {
  it("six tiles two per row, value Fraunces 18, plain line 13/18 (0.9.7b.1), long values wrap", () => {
    expect(rule(".panchanga-tiles", phoneCss)).toMatch(/grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(rule(".panchanga-value", phoneCss)).toMatch(/font-size: 18px;\s*line-height: 23px;/);
    expect(rule(".panchanga-line,\n  .panchanga-extra", phoneCss)).toMatch(/font-size: 13px;[^\n]*\s*line-height: 18px;/);
    expect(rule(".panchanga-value")).toMatch(/overflow-wrap: anywhere;/);
  });

  it("32 px between sections on phones, a 1 px hairline without the star (0.9.7b.1, D-309); desktop keeps 64 and the star", () => {
    expect(rule(".chart-divider", phoneCss)).toMatch(/gap: 0;\s*padding: 16px 0;/);
    expect(rule(".chart-divider .divider-star", phoneCss)).toMatch(/display: none;/);
    expect(css).toMatch(/@media \(width >= 64rem\) \{\s*\.divider \{ padding: 64px 0; \}/);
    expect([...source("app/chart-page.tsx").matchAll(/<Divider className="chart-divider" \/>/g)]).toHaveLength(7);
  });
});

describe('the red "!" before every birth-form error (D-231)', () => {
  const icon = html(createElement(ErrorIcon));

  it("a filled triangle in the error colour, the mark in the card colour, decorative only", () => {
    expect(icon).toMatch(/^<svg aria-hidden="true" focusable="false"/);
    expect(rule(".field-error-icon-sign")).toContain("fill: var(--error)");
    expect(rule(".field-error-icon-mark")).toContain("stroke: var(--card)");
  });

  it("comes first, and the message text is unchanged (still the element the field points to)", () => {
    const h = html(createElement(FieldError, { id: "e", text: en.missing.latitude }));
    expect(h).toBe(`<p id="e" class="field-error mt-2">${icon}<span>${en.missing.latitude.replace(/</g, "")}</span></p>`);
    expect(text(h)).toBe(en.missing.latitude);
  });

  it("every error message of the form has it: home / New chart / Edit details / Make your own chart (one form), Advanced settings, the place field", () => {
    const form = source("app/birth-form.tsx");
    expect(form).toMatch(/<p id=\{id\} className="field-error mt-2">\s*<ErrorIcon \/>\s*<span>\{text\}<\/span>/);
    for (const id of ["dateError", "timeError", "placeError", "formError"]) expect(form).toContain(`<ErrorText id={ids.${id}}`);
    const adv = source("app/advanced-settings.tsx");
    expect([...adv.matchAll(/className="field-error mt-1">\s*<ErrorIcon \/>/g)]).toHaveLength(2);
    // no field-error paragraph anywhere without the sign
    for (const f of ["app/birth-form.tsx", "app/advanced-settings.tsx", "app/place-search.tsx", "components/field.tsx"]) {
      const src = source(f);
      const all = [...src.matchAll(/className=\{?[`"]field-error[^>]*>/g)].length;
      const withIcon = [...src.matchAll(/className=\{?[`"]field-error[^>]*>\s*<ErrorIcon \/>/g)].length;
      expect(withIcon, f).toBe(all);
    }
  });
});

describe("words (en.json, exactly as approved)", () => {
  it("the new texts", () => {
    expect(p.contents.barLabel).toBe("Sections of this chart");
    expect(p.aboutSection).toBe("About this section");
    expect(p.dashas.showFewer).toBe("Show fewer");
    expect(p.sadeSati.hideOthers).toBe("Hide the other periods");
    expect(p.transits.showAll).toBe("Show all 9 planets");
    expect(p.transits.showSlow).toBe("Show the slow planets only");
    expect(p.planets.showTable).toBe("Show the table");
    expect(p.planets.hideTable).toBe("Hide the table");
  });
});
