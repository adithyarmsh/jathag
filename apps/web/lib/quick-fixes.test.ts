// Step 0.9.7a, quick fixes (D-298, D-299; design spec §4, §5.2, §6.3, §6.13, §9). The checks that do not
// belong to one older test file: the chart one-liner following South | North, the whole-chart reminder line
// once per page, the tab title after leaving a chart page, the "›" staying with its dates, names that never
// break inside a word, and the removed leftovers. (The hidden birth-time block, the footer line, the removed
// "Compare charts" and O-017 are tested beside their older tests: birth-form, about-page, chart-controls /
// declutter / divisional-charts, sade-sati-view.)

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import * as content from "@jathag/content";
import en from "../messages/en.json";

// The remembered South | North style, switchable in these tests (the server render is always South).
const styleNow = vi.hoisted(() => ({ value: "south" as "south" | "north" }));
vi.mock("../components/chart-style-store", () => ({
  useChartStyle: () => styleNow.value,
  setChartStyle: (s: "south" | "north") => (styleNow.value = s),
}));

import { BirthChartSection } from "../app/birth-chart-section";
import { ChartWords } from "../app/chart-words";
import { HouseCardBody } from "../app/house-card";
import { PeriodCardBody } from "../app/period-card";
import { RightNowReadings, SadeSatiNowReadings, SlowTransitReadings } from "../app/section-readings";
import { onChartAddress } from "./chart-page";
import { houseCardView } from "./house-card";
import { listContext } from "./list-context";
import { periodCardView } from "./period-view";
import { CHART_WORDS, loadReadings, PERIODS, SADE_SATI, TRANSITS } from "./readings-loader";
import { longestWordEm } from "./south-chart";

const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = source("app/globals.css");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const AS_OF = "2026-12-02T12:00:00Z";
/** The sample chart (the made-up R01 birth of /chart?sample). */
const sample = calculateChartResponse({ date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } }, { asOf: AS_OF });
const section = () =>
  renderToStaticMarkup(createElement(BirthChartSection, { result: sample, birth: { dateTime: "14 Aug 1992, 6:45 AM", place: "Chennai" }, heading: "Sample chart", place: "Chennai", t: en }));

// ---------------------------------------------------------------- A. the chart one-liner (§6.3 item 1)

describe("A. the line under BIRTH CHART follows South | North (D-299, D-300, D-301)", () => {
  const PLACE = "A map of the sky at the moment of birth, seen from Chennai.";
  const SOUTH = en.chartPage.chart.oneLinerSouth;
  const NORTH = en.chartPage.chart.oneLinerNorth;
  /** The text a screen reader gets: anything inside aria-hidden left out. */
  const spoken = (html: string) => text(html.replace(/<span[^>]*aria-hidden="true"[^>]*>[^<]*<\/span>/g, ""));
  const pair = (shown: "south" | "north") =>
    shown === "south"
      ? `<span class="one-liner-styles"><span>${SOUTH}</span><span class="one-liner-off" aria-hidden="true">${NORTH}</span></span>`
      : `<span class="one-liner-styles"><span class="one-liner-off" aria-hidden="true">${SOUTH}</span><span>${NORTH}</span></span>`;

  it("the words: South unchanged, North shortened in 0.9.7a.1.A (D-301); three keys since 0.9.7a.1 (D-300)", () => {
    expect(en.chartPage.chart.oneLinerPlace).toBe("A map of the sky at the moment of birth, seen from {place}.");
    expect(SOUTH).toBe("Each box is a sign; the numbers count houses from the Lagna.");
    expect(NORTH).toBe("Each box is a house, the 1st at the top, counting anticlockwise, with its sign inside.");
    expect(NORTH).toHaveLength(86);
    expect(en.chartPage.chart).not.toHaveProperty("oneLiner");
  });

  it("two lines; the second holds BOTH sentences in one grid cell, the one not in use invisible and aria-hidden (D-301)", () => {
    for (const s of ["south", "north"] as const) {
      styleNow.value = s;
      const html = section();
      // the desktop paragraph and the phones' "i" panel, the same structure
      expect(html.split(`${PLACE}${pair(s)}`).length - 1, s).toBe(2);
      expect(html).toContain(`<p class="section-intro max-sm:hidden">${PLACE}${pair(s)}</p>`);
    }
    styleNow.value = "south";
    // the CSS: a block-level grid (its own line), both in cell 1 / 1, the unused one invisible
    expect(css).toMatch(/\n\.one-liner-styles \{\s*display: grid;\s*\}/);
    expect(css).toMatch(/\n\.one-liner-styles > span \{\s*grid-area: 1 \/ 1;\s*\}/);
    expect(css).toMatch(/\n\.one-liner-styles > \.one-liner-off \{\s*visibility: hidden;\s*\}/);
  });

  it("screen readers hear only the shown sentence; switching changes it at once", () => {
    styleNow.value = "south";
    const south = spoken(section());
    expect(south).toContain(`${PLACE} ${SOUTH}`);
    expect(south).not.toContain(NORTH);
    styleNow.value = "north";
    const north = spoken(section());
    expect(north).toContain(`${PLACE} ${NORTH}`);
    expect(north).not.toContain(SOUTH);
    expect(north.split(NORTH).length - 1).toBe(south.split(SOUTH).length - 1);
    styleNow.value = "south";
  });
  it("the PDF and the chart image do not use the chart one-liner (unchanged)", () => {
    for (const f of ["lib/pdf/report.ts", "lib/chart-image.ts"]) expect(source(f)).not.toMatch(/chart\.oneLiner|oneLinerNorth/);
  });
});

// ---------------------------------------------------------------- C. no "Compare charts" (§6.3 item 6)

describe("C. no \"Compare charts\" on the chart page (D-299, FR-CH-11)", () => {
  it("at any width: not in the section, not in the CSS, not in en.json", () => {
    for (const s of ["south", "north"] as const) {
      styleNow.value = s;
      const html = section();
      expect(html).not.toContain("Compare charts");
      expect(html).not.toContain("Coming soon");
    }
    styleNow.value = "south";
    expect(css).not.toContain("compare-soon");
    expect(JSON.stringify(en)).not.toContain("Compare charts");
  });
});

// ---------------------------------------------------------------- D. the whole-chart line once (§6.13)

describe("D. the whole-chart reminder line, once on the chart page (D-299)", () => {
  beforeAll(() => loadReadings([...CHART_WORDS, ...PERIODS, ...SADE_SATI, ...TRANSITS]));
  const LINE = content.reminderLine();
  /** The line shown on the page (not inside an "i" pop-up's panel). */
  const shown = (html: string) => html.split(`<p class="reading-reminder">${LINE}</p>`).length - 1;
  const inI = (html: string) => html.split(`<p class="info-panel-more" data-reminder="">${LINE}</p>`).length - 1;

  it("the sample chart's page: shown exactly once, under \"Your chart in words\"; elsewhere only inside an \"i\"", () => {
    const words = renderToStaticMarkup(createElement(ChartWords, { result: sample, t: en }));
    const page = [
      words,
      renderToStaticMarkup(createElement(RightNowReadings, { result: sample, t: en })),
      renderToStaticMarkup(createElement(SadeSatiNowReadings, { result: sample, t: en })),
      renderToStaticMarkup(createElement(SlowTransitReadings, { result: sample, t: en })),
    ].join("");
    expect(shown(page)).toBe(1);
    expect(shown(words)).toBe(1);
    expect(words).toMatch(new RegExp(`<h2 id="chart-words-title"[^>]*>Your chart in words</h2><p class="reading-reminder">${LINE}</p>`));
    // the sample is in a Mahadasha and in Sade Sati: the line sits in the "Mahadasha" and "Sade Sati" term "i"s
    expect(inI(page)).toBe(2);
  });

  it("every house card (D1, with all its readings): no whole-chart line (it has no \"i\" of its own)", () => {
    const ctx = listContext(sample, en);
    for (let h = 1; h <= 12; h++) {
      const html = renderToStaticMarkup(
        createElement(HouseCardBody, { view: houseCardView("d1", h, ctx), result: sample, readings: { status: "ready", src: content }, t: en, titleId: "h" }),
      );
      expect(html, `house ${h}`).not.toContain(LINE);
      expect(html).not.toContain("reading-reminder");
    }
  });

  it("the loading placeholder is kept only where the line is still shown (\"Your chart in words\")", () => {
    const users = ["app/section-readings.tsx", "app/house-card.tsx", "app/period-card.tsx", "app/sade-sati-card.tsx", "app/transit-card.tsx", "app/chart-page.tsx"];
    for (const f of users) expect(source(f), f).not.toContain("ReadingGroupLine");
    expect(source("app/chart-words.tsx")).toContain('<ReadingGroupLine text={view.reminder} pending={state.status === "loading"} />');
  });

  it("the PDF keeps its own lines (unchanged)", () => {
    expect(source("lib/pdf/report.ts")).toContain("reminderBoxes");
  });
});

// ---------------------------------------------------------------- G. small fixes

describe("G. small fixes (D-298 item 1 Q3)", () => {
  it("1. the unused theme card is gone, and nothing imports it", () => {
    expect(existsSync(join(WEB, "components/theme-choice.tsx"))).toBe(false);
  });

  it("2. the tab title: the chart page keeps its title only while the address is /chart", () => {
    expect(onChartAddress("/chart")).toBe(true);
    expect(onChartAddress("/chart/")).toBe(true);
    for (const p of ["/", "/profiles", "/about", "/faq", "/settings", "/privacy", "/charts", "/chart-x"]) expect(onChartAddress(p), p).toBe(false);
    // the watcher checks the address before writing the title, so the next page's own title stays
    const page = source("app/chart-page.tsx");
    expect(page).toMatch(/const apply = \(\) => \{\s*if \(!onChartAddress\(window\.location\.pathname\)\) return;\s*if \(document\.title !== title\) document\.title = title;/);
  });

  it("3. the \"›\" of an Antardasha row wraps together with its dates, never alone (D-199)", () => {
    const ctx = listContext(sample, en);
    for (let m = 0; m < 9; m++) {
      const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: periodCardView(ctx, [m])!, t: en, titleId: "p" }));
      const rows = [...html.matchAll(/<button type="button" class="period-row period-row-button[\s\S]*?<\/button>/g)].map((x) => x[0]);
      expect(rows).toHaveLength(9);
      for (const r of rows) expect(r).toMatch(/<span class="period-row-end"><span class="period-row-dates tabular-nums">[^<]+<\/span><span aria-hidden="true" class="period-row-arrow">›<\/span><\/span><\/button>$/);
    }
    expect(/\n\.period-row-end \{([^}]*)\}/.exec(css)![1]).toMatch(/display: flex;[\s\S]*margin-left: auto;/);
    expect(/\n\.period-row-end \{([^}]*)\}/.exec(css)![1]).not.toContain("wrap");
  });

  describe("4. sign and nakshatra names never break inside a word (D-251)", () => {
    const names = [...en.chart.nakshatras, ...en.chart.signs];
    // Fraunces 400 widths of the widest words, measured in the browser at 12 px (0.9.7a), in em
    const MEASURED: Record<string, number> = { Shatabhisha: 5.813, Bhadrapada: 5.744, Sagittarius: 5.096, Dhanishta: 4.864 };

    it("the estimate is never narrower than the browser's width", () => {
      for (const [w, em] of Object.entries(MEASURED)) expect(longestWordEm(w), w).toBeGreaterThanOrEqual(em);
      expect(longestWordEm("Purva Bhadrapada")).toBe(longestWordEm("Bhadrapada"));
      expect(longestWordEm("")).toBe(0);
    });

    it("the fact tiles at 320, 360 and 390 px: every widest word fits its room; only long words get smaller", () => {
      for (const W of [320, 360, 390]) {
        // phones: three tiles in the 16 px page margins with 8 px gaps; tile border 1 + padding 10 / 8; value padding 4
        const room = (W - 32 - 16) / 3 - 2 - 18 - 4;
        const base = Math.max(16, Math.min(19, 0.044 * W));
        for (const n of names) {
          const font = Math.min(base, room / longestWordEm(n));
          for (const w of n.split(" ")) expect(font * (MEASURED[w] ?? longestWordEm(w)), `${n} at ${W}`).toBeLessThanOrEqual(room);
          if (longestWordEm(n) * base <= room) expect(font).toBe(base); // a short name keeps the usual size
        }
      }
    });

    it("CSS: the value's room is a size container outside the tile (the \"i\" panel is never held); no break-anywhere", () => {
      // inside the phone block (< 640 px), as in the D-255 test
      expect(css).toMatch(/@media \(width < 40rem\) \{[^@]*?\n {2}\.fact-tile-room \{\n {4}container-type: inline-size;\n {2}\}/);
      expect(css).toMatch(/@media \(width < 40rem\) \{[^@]*?\n {2}\.fact-tile-label::before \{\n {4}height: 14px;\n {2}\}/); // one label line: never beside the room
      expect(css).not.toMatch(/\.fact-tile \{[^}]*container-type/);
      const html = section();
      expect([...html.matchAll(/<div class="fact-tile-room"><p class="fact-tile-value[^"]*" style="--word-em:(\d+\.\d{3})">/g)]).toHaveLength(3);
    });
  });

  it("5. the unused life-area wellness line is gone; the two on screen stay", () => {
    expect(en.lists.lifeAreas).not.toHaveProperty("healthNote");
    expect(en.periodCard.healthNote).toBe("General wellness only, not medical advice.");
    expect(en.houseCard.healthNote).toBe("General wellness only, not medical advice.");
  });

  it("6. quiet buttons keep their hover (D-298 Q4)", () => {
    expect(css).toMatch(/@media \(hover: hover\) \{\s*\.btn-quiet:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\),\s*\.chip:hover \{\s*border-color: var\(--accent\);/);
  });
});

// ---------------------------------------------------------------- 0.9.7a.1 (D-300): "More settings"

describe("0.9.7a.1: the form's panel is \"More settings\", the header menu's link \"All settings\" (D-300)", () => {
  const about = JSON.parse(source("messages/en-about.json")) as unknown;

  it("the words", () => {
    expect(en.form.advanced.toggle).toBe("More settings");
    expect(en.clockNote.changeLink).toBe("Change it in More settings");
    expect(en.clockNote.choosePlaceFirst).toBe("Once you've chosen the place, you can change the clock in More settings.");
    expect(en.clockNote.chosen).toBe("You've chosen {clock} ({offset}) in More settings, so your chart will use that clock.");
    expect(en.form.place.setAside).toBe("Not used: the coordinates in More settings are used instead.");
    expect(en.header.settingsMenu.advanced).toBe("All settings");
  });

  it("no visible \"Advanced settings\" anywhere in the site's words (en.json, the About and FAQ texts)", () => {
    expect(JSON.stringify(en)).not.toMatch(/advanced settings/i);
    expect(JSON.stringify(about)).not.toMatch(/advanced settings/i);
    // the two FAQ answers (place search, old clocks) name the panel by its new name
    expect(JSON.stringify(about).match(/More settings/g)?.length).toBeGreaterThanOrEqual(2);
    // the Settings page keeps its own "Show advanced options" and its ADVANCED card
    expect(en.settingsPage.advanced.button).toBe("Show advanced options");
    expect(en.settingsPage.advanced.eyebrow).toBe("Advanced");
  });
});
