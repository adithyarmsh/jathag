// Life areas by house (step 0.6.3.3, design spec §6.6, D-194; Requirements §6.6 v1.24, FR-LA-01, FR-LA-04):
// the tiles' view (twelve houses, the active ones from the current periods), the section's markup on
// desktop (4 × 3 tiles) and phones (active rows only, "Show all 12 areas", the lid), the none-active text,
// the short names, and the page width on phones. Interaction in the browser is checked by hand (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import { LIFE_AREAS } from "@jathag/engine";
import en from "../messages/en.json";
import { LifeAreaList } from "../app/life-area-list";
import { lifeAreaSummary, lifeAreaTiles, rightNowView } from "./chart-sections";
import { listContext } from "./list-context";

const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// The sample chart (made-up R01) at the 3 Dec 2026 fixed clock of the handoff.
const R01 = { date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } };
const today = listContext(calculateChartResponse(R01, { asOf: "2026-12-03T06:00:00Z" }), en);
// Before birth: no period is running, so no house is active.
const unborn = listContext(calculateChartResponse(R01, { asOf: "1990-01-01T00:00:00Z" }), en);

const phonePart = (html: string) => /data-life-areas="phone">([\s\S]*)$/.exec(html)![1]!;
const gridPart = (html: string) => /data-life-areas="grid"[\s\S]*?<\/ul>/.exec(html)![0];

describe("the twelve tiles (spec §6.6)", () => {
  it("one per house in house order, named by the approved headings, ids as the engine's", () => {
    const tiles = lifeAreaTiles(today);
    expect(tiles.map((x) => x.area)).toEqual([...LIFE_AREAS]);
    expect(tiles.map((x) => x.house)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(tiles.map((x) => x.name)).toEqual([
      "Identity, personality & self",
      "Wealth, family & speech",
      "Communication, courage & siblings",
      "Home, mother, property & inner peace",
      "Intelligence, education, creativity & children",
      "Health, service, debts & competition",
      "Marriage, relationships & partnerships",
      "Transformation, shared resources & the hidden",
      "Fortune, dharma, higher learning & mentors",
      "Career, profession & public reputation",
      "Income, gains, networks & aspirations",
      "Foreign lands, expenditure, solitude & liberation",
    ]);
    expect(Object.values(en.lists.lifeAreas.short)).toEqual(["Self", "Wealth", "Communication", "Home", "Education", "Health", "Relationships", "Transformation", "Fortune", "Career", "Gains", "Solitude"]);
  });

  it("sample chart on 3 Dec 2026 (Jupiter Mahadasha, Rahu Antardasha, Venus Pratyantardasha): 1st, 3rd, 5th, 8th, 10th active", () => {
    const cur = today.result.dashas.current;
    expect([cur.mahadasha?.lord, cur.antardasha?.lord, cur.pratyantardasha?.lord]).toEqual(["Ju", "Ra", "Ve"]);
    const s = lifeAreaSummary(today);
    expect(s.tiles.filter((x) => x.active).map((x) => x.house)).toEqual([1, 3, 5, 8, 10]);
    expect(s.countLine).toBe("Active now · 5 of 12");
    expect(s.none).toBeNull();
    expect(s.tiles[4]!.label).toBe("5th house: Intelligence, education, creativity & children, active now");
    expect(s.tiles[5]!.label).toBe("6th house: Health, service, debts & competition");
  });

  it("Right now's link: the short names in lower case, in house order", () => {
    expect(rightNowView(today).lifeAreasLink).toBe("Active life areas: self, communication, education, transformation, career");
  });

  it("no running Mahadasha: nothing active, no count line, the none text", () => {
    const s = lifeAreaSummary(unborn);
    expect(s.activeCount).toBe(0);
    expect(s.countLine).toBeNull();
    expect(s.none).toBe("No house is active in your current periods.");
    const words = text(phonePart(renderToStaticMarkup(createElement(LifeAreaList, { ctx: unborn }))));
    expect(words).toContain("No house is active in your current periods. Tap Show all 12 areas to see every area of your life. Click Show all 12 areas to see every area of your life.");
    expect(words).not.toContain("Active now ·");
    expect(words.endsWith("Show all 12 areas ▾")).toBe(true);
  });
});

describe("the section's markup", () => {
  const collapsed = renderToStaticMarkup(createElement(LifeAreaList, { ctx: today }));
  const expanded = renderToStaticMarkup(createElement(LifeAreaList, { ctx: today, defaultExpanded: true }));

  it("desktop: twelve card buttons, the active ones with the filled circle class and 'Active now', no tint class on the box", () => {
    const grid = gridPart(collapsed);
    expect(grid.match(/<button type="button" class="life-area-tile/g)).toHaveLength(12);
    expect(grid.match(/life-area-tile life-area-on/g)).toHaveLength(5);
    expect(grid.match(/class="life-area-active"/g)).toHaveLength(5);
    expect(text(grid)).toContain("1 Identity, personality & self Active now › 2 Wealth, family & speech ›");
    // the 6th tile: no wellness line (it is on its house card)
    expect(grid).not.toContain("wellness");
    // the active look changes only the number circle (and the words); never the tile's fill or border
    const on = [...css.matchAll(/\.life-area-on([^{]*)\{([^}]*)\}/g)];
    expect(on.length).toBeGreaterThan(0);
    for (const m of on) expect(m[1]!.trim()).toBe(".life-area-number");
    // 4 × 3 from 64rem, 10 px gaps, tiles min 68 px, padding 10 × 14
    expect(css).toMatch(/@media \(width >= 64rem\) \{\n  \.life-area-grid \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); \}/);
    expect(css).toMatch(/\.life-area-tile \{\n    min-height: 68px;\n    padding: 10px 14px;/);
  });

  it("phones collapsed: the count line, only the active houses shown, the others inert and hidden, the button closed", () => {
    const phone = phonePart(collapsed);
    expect(text(phone).startsWith("Active now · 5 of 12")).toBe(true);
    const rows = [...phone.matchAll(/<li class="(life-area-lid[^"]*)"([^>]*)>[\s\S]*?data-house="(\d+)"/g)];
    expect(rows).toHaveLength(12);
    const shown = rows.filter((r) => r[1]!.includes("life-area-lid-shown")).map((r) => Number(r[3]));
    expect(shown).toEqual([1, 3, 5, 8, 10]);
    for (const r of rows) {
      const hidden = !r[1]!.includes("life-area-lid-shown");
      expect(r[2]!.includes('inert=""'), `house ${r[3]}`).toBe(hidden); // out of the tab order
      expect(r[2]!.includes('aria-hidden="true"'), `house ${r[3]}`).toBe(hidden); // and the accessibility tree
    }
    // no "ACTIVE NOW" word on the rows while collapsed (the line says it)
    expect(/data-expanded/.test(phone)).toBe(false);
    expect(phone.match(/class="life-area-active"/g)).toBeNull();
    expect(phone).toMatch(/<button type="button" class="life-area-toggle" aria-expanded="false" aria-controls="[^"]+">Show all 12 areas<span aria-hidden="true"> ▾<\/span><\/button>/);
  });

  it("phones expanded: all twelve in house order, none inert, the active ones with 'Active now', the button 'Show only active areas ▴'", () => {
    const phone = phonePart(expanded);
    expect(text(phone)).not.toContain("Active now · 5 of 12");
    const rows = [...phone.matchAll(/<li class="(life-area-lid[^"]*)"([^>]*)>[\s\S]*?data-house="(\d+)"/g)];
    expect(rows.map((r) => Number(r[3]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const r of rows) {
      expect(r[1]).toContain("life-area-lid-shown");
      expect(r[2]).not.toMatch(/inert|aria-hidden/);
    }
    expect(phone.match(/class="life-area-active"/g)).toHaveLength(5);
    expect(phone).toMatch(/aria-expanded="true"[^>]*>Show only active areas<span aria-hidden="true"> ▴<\/span>/);
  });

  it("the lid motion: grid rows 0fr → 1fr, opacity, scaleY 0.7, about 340 ms ease-out; instant with reduced motion", () => {
    const lid = /\n\.life-area-lid \{([^}]*)\}/.exec(css)![1]!;
    expect(lid).toContain("grid-template-rows: 0fr;");
    expect(lid).toContain("opacity: 0;");
    expect(lid).toContain("transform: scaleY(0.7);");
    expect(lid).toContain("grid-template-rows 340ms var(--ease)");
    expect(/\n\.life-area-lid-shown \{([^}]*)\}/.exec(css)![1]).toContain("grid-template-rows: 1fr;");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  \.life-area-lid \{ transition: none; \}/);
  });

  it("the one-liner is hidden on phones; the two lists switch at 48rem; the toggle is a 44 px pill", () => {
    expect(collapsed).toContain('<span class="life-area-intro">');
    expect(css).toMatch(/@media \(width < 48rem\) \{\n  \.section-intro:has\(\.life-area-intro\) \{ display: none; \}/);
    expect(css).toMatch(/@media \(width >= 48rem\) \{\n  \.life-area-phone \{ display: none; \}/);
    expect(/\n\.life-area-grid \{ display: none; \}/.test(css)).toBe(true);
    const toggle = /\n\.life-area-toggle \{([^}]*)\}/.exec(css)![1]!;
    expect(toggle).toContain("min-height: 44px;");
    expect(toggle).toContain("border-radius: 999px;");
  });

  it("every tile opens that house's D1 card through the card host, growing from the tile", () => {
    const src = readFileSync(join(WEB, "app/life-area-list.tsx"), "utf8");
    expect(src).toContain('host?.openHouse({ kind: "d1", house, origin: "area", source: () => rectOf(el), focusBack: () => el })');
    expect(src).toContain("onClick={(e) => onOpen(tile.house, e.currentTarget)}");
  });
});

describe("page width on phones (D-120): 360 and 390 px", () => {
  it("no fixed or minimum width and no scroll box in the section, collapsed or expanded; long headings wrap", () => {
    for (const html of [renderToStaticMarkup(createElement(LifeAreaList, { ctx: today })), renderToStaticMarkup(createElement(LifeAreaList, { ctx: today, defaultExpanded: true }))]) {
      expect(html).not.toMatch(/(?<![\w-])(?:min-)?w-\[|style="[^"]*width/);
      expect(html).not.toMatch(/\boverflow(?:-[xy])?-(?:auto|scroll)\b/);
    }
    for (const cls of ["life-area-tile", "life-area-name", "life-area-text", "life-area-toggle", "area-chip", "area-chips"]) {
      const rule = new RegExp(`\\n\\.${cls} \\{([^}]*)\\}`).exec(css)![1]!;
      expect(rule, cls).not.toMatch(/white-space: nowrap|min-width: [1-9]|(?<!-)width: \d+px/);
    }
    // the text column may shrink (min-width 0), so a long heading wraps inside a 328 px phone column
    expect(/\n\.life-area-text \{([^}]*)\}/.exec(css)![1]).toContain("min-width: 0;");
  });
});

describe("the sample chart's 'Make your own chart' opens the New chart pop-up (D-188, spec §6.1)", () => {
  const source = (f: string) => readFileSync(join(WEB, f), "utf8");

  it("the details bar of /chart?sample uses the Saved profiles NewChartButton with the sample's label (no link home)", () => {
    const page = source("app/chart-page.tsx");
    expect(page).toContain('import { EditDetailsButton, NewChartButton } from "./profiles/new-chart";');
    expect(page).toMatch(/shown\.source\.kind === "sample" \? \(\s*<NewChartButton t=\{t\} label=\{p\.details\.makeOwn\} onDone=\{openOwnChart\} \/>/);
    // on /chart already: the new profile opens in place with the form's result (the same hand-off as from
    // home), the address becomes /chart?profile=<id>, and Back / Forward reload the birth for the address
    expect(page).toMatch(/const openOwnChart = \(done: FormDone\) => \{\s*leaveHandoff\(\{ id: done\.id, name: done\.name, birth: done\.birth, result: done\.result \}\);\s*window\.history\.pushState\(withTab\(null, DEFAULT_TAB\), "", chartHref\(done\.id\)\);\s*loadFromAddress\(\);/);
    expect(page).toContain('window.addEventListener("popstate", onPop);');
    expect(page).not.toMatch(/<ButtonLink href="\/">\{p\.details\.makeOwn\}/);
    expect(en.chartPage.details.makeOwn).toBe("Make your own chart");
  });

  it("the same pop-up: house-card frame, ✕, Esc and (since 0.6.3.3.1) an outside click close it, submit saves and opens the chart as from home", () => {
    const pop = source("app/profiles/new-chart.tsx");
    expect(pop).toContain("{label ?? t.profiles.newChart}");
    expect(pop).toContain('className="house-card guide-card new-chart-card card-float"');
    expect(pop).not.toContain("closeOnOutside"); // an outside click closes it (D-197 Q1 A; the frame's default)
    expect(pop).toMatch(/aria-label=\{closeLabel\} onClick=\{onClose\}/); // ✕ (the shared birth-form pop-up, 0.6.3.4)
    expect(pop).toMatch(/closeLabel=\{n\.close\}\s+onClose=\{popup\.close\}/);
    expect(source("app/card-frame.tsx")).toMatch(/e\.key === "Escape"/); // Esc (the shared frame)
    // submit: the home page's form and hand-off (saves the profile, then opens /chart?profile=<id>)
    expect(pop).toMatch(/<BirthFormCard\s+t=\{t\}\s+start=\{NEW_FORM_START\}\s+editing=\{null\}\s+bare\s+draft=\{draft\}\s+onDraft=\{onDraft\}/);
    expect(pop).toMatch(/onDone=\{\(done\) => onFinish\(done, onDone \?\? openChart\)\}/); // after the pop-up has closed (0.6.3.4.A)
    // the header's "New chart" still goes home
    expect(source("lib/shell.ts")).toContain('newChart: "/"');
  });
});
