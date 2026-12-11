// Page width on phones (step 0.3.7.3, D-119). Hidden screen-reader texts (Tailwind's `sr-only`) are
// `position: absolute`. Inside a horizontal scroll box that is not a positioning container they are
// not clipped by the box and make the whole page wider than the screen (814 px on a 390 px phone).
// So every scroll box must be a positioning container. Checked two ways:
//   1. every element in the page code with an overflow-*-auto/scroll class also has relative,
//      absolute, fixed or sticky;
//   2. the real planet table and transit list, rendered for a reference birth, put their hidden
//      texts inside a scroll box that is `relative`.
// The page width itself was measured in the browser (see the 0.3.7.3 PR report).
import { vi } from "vitest";

// The home form uses the app router (to open /chart); these server renders have none, so a stand-in.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import NotFound from "../app/not-found";
import { PlaceholderPage, type PlaceholderKey } from "../components/placeholder-page";
import { SettingsPage } from "../app/settings/settings-page";
import { SiteFooter } from "../components/site-footer";
import { HeaderBar, PhoneMenu } from "../components/site-header";
import { PlanetTable } from "../app/planet-table";
import { TransitList } from "../app/transit-list";
import { SignStrip } from "../app/sign-strip";
import { listContext } from "./list-context";
import { clockChoiceView } from "./clock-choice";
import { HomeView as Home } from "../app/home-view";
import { AdvancedSettings } from "../app/advanced-settings";
import { BirthChartSection } from "../app/birth-chart-section";
import { GuideBody } from "../app/guide-card";
import { HouseCardBody } from "../app/house-card";
import { houseCardView } from "./house-card";
import { NorthChart } from "../app/north-chart";
import { SouthChart } from "../app/south-chart";
import en from "../messages/en.json";
import { AboutPage, LegalFullText } from "../app/about/about-page";
import { LEGAL_IDS, legalPart } from "./about";

const APP = join(import.meta.dirname, "../app");
const SCROLL = /\boverflow(?:-[xy])?-(?:auto|scroll)\b/;
const POSITIONED = /\b(?:relative|absolute|fixed|sticky)\b/;

describe("scroll boxes are positioning containers (D-119)", () => {
  const files = readdirSync(APP).filter((f) => f.endsWith(".tsx"));
  const boxes = files.flatMap((f) =>
    [...readFileSync(join(APP, f), "utf8").matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
      .map((m) => m[1] ?? m[2] ?? "")
      .filter((c) => SCROLL.test(c))
      .map((c) => ({ file: f, className: c })),
  );

  it("finds the scroll boxes in the page code", () => {
    expect(boxes.map((b) => b.file).sort()).toEqual(["place-search.tsx", "planet-table.tsx", "transit-list.tsx"]);
  });

  it.each(boxes.map((b) => [`${b.file}: ${b.className}`, b] as const))("%s", (_name, b) => {
    expect(b.className).toMatch(POSITIONED);
  });

  // R01 (Chennai 1992-08-14 06:45, made-up reference birth) through the real chart API logic.
  const res = calculateChartResponse(
    { date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } },
    { asOf: "2026-11-24T12:00:00Z" },
  );

  /** Every role="region" box in the markup: its class and its inner HTML (regions are not nested). */
  function regions(html: string) {
    return [...html.matchAll(/<div class="([^"]*)" tabindex="0" role="region"[^>]*>([\s\S]*?)<\/table><\/div>/g)].map((m) => ({
      className: m[1]!,
      inner: m[2]!,
    }));
  }

  it("the planet table's hidden texts sit inside a relative scroll box", () => {
    const html = renderToStaticMarkup(createElement(PlanetTable, { result: res, t: en, labelledBy: "planets-title" }));
    const r = regions(html);
    expect(r).toHaveLength(1);
    expect(r[0]!.inner).toContain('class="sr-only"'); // Rahu/Ketu retrograde, the Sun's combust …
    expect(r[0]!.className.split(" ")).toContain("relative");
    expect(r[0]!.className.split(" ")).toContain("overflow-x-auto");
  });

  it("today's positions table (transit list) likewise", () => {
    const html = renderToStaticMarkup(createElement(TransitList, { ctx: listContext(res, en) }));
    const r = regions(html);
    expect(r).toHaveLength(1);
    expect(r[0]!.inner).toContain('class="sr-only"'); // Rahu/Ketu retrograde "—"
    expect(r[0]!.className.split(" ")).toContain("relative");
  });
});

// Step 0.4.5 (D-120, design spec §15): the new pages (placeholders, 404) and the open phone menu. The
// width itself was measured in the browser at 360 and 390 px for every page, menu open (0.4.5 PR
// report: always exactly the screen width). Here, the rules that keep it so:
//   1. scroll boxes in the shared components are positioning containers too;
//   2. nothing in the rendered markup has a fixed or minimum width a 360 px phone can't hold
//      (360 minus the 16 px page padding on each side = 328 px);
//   3. the open menu is pinned to both edges of the screen and has no minimum width.
describe("new pages and the open phone menu stay within a 360 / 390 px screen (0.4.5)", () => {
  const COMPONENTS = join(import.meta.dirname, "../components");
  const PHONE_CONTENT = 360 - 2 * 16;

  it("scroll boxes in components/ are positioning containers", () => {
    for (const f of readdirSync(COMPONENTS).filter((f) => f.endsWith(".tsx"))) {
      for (const m of readFileSync(join(COMPONENTS, f), "utf8").matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
        const c = m[1] ?? m[2] ?? "";
        if (SCROLL.test(c)) expect(c, f).toMatch(POSITIONED);
      }
    }
  });

  const t = { header: en.header, menu: en.menu, footer: en.footer };
  const pages: PlaceholderKey[] = ["settings"];
  const screens: [string, string][] = [
    ["header + open menu", renderToStaticMarkup(createElement(HeaderBar, { t, current: "about", open: true })) + renderToStaticMarkup(createElement(PhoneMenu, { t, current: "about" }))],
    ["footer", renderToStaticMarkup(createElement(SiteFooter, { t: en.footer, commit: "7e5a8dc" }))],
    ["404", renderToStaticMarkup(createElement(NotFound))],
    ...pages.map((p): [string, string] => [`placeholder /${p}`, renderToStaticMarkup(createElement(PlaceholderPage, { page: p }))]),
    // Step 0.8.2: the real Settings page (its advanced card is in the markup, hidden until opened)
    ["/settings", renderToStaticMarkup(createElement(SettingsPage, { t: { page: en.pages.settings, s: en.settingsPage, theme: en.header.theme } }))],
    // Step 0.9.5: the About page and its four full texts (the pop-ups' content)
    ["/about", renderToStaticMarkup(createElement(AboutPage, { start: "about", privacyNotice: true }))],
    ...LEGAL_IDS.map((id): [string, string] => [`/${id} full text`, renderToStaticMarkup(createElement(LegalFullText, { part: legalPart(id), newTab: en.about.newTab }))]),
  ];

  it.each(screens)("%s: no fixed or minimum width wider than a phone", (_name, html) => {
    const widths = [...html.matchAll(/(?<![\w-])(?:min-)?w-\[(\d+(?:\.\d+)?)(px|rem)\]/g)].map((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1));
    const inline = [...html.matchAll(/style="[^"]*(?<![\w-])(?:min-)?width:\s*(\d+)px/g)].map((m) => Number(m[1]));
    for (const w of [...widths, ...inline]) expect(w).toBeLessThanOrEqual(PHONE_CONTENT);
  });

  it("the open menu is fixed to both screen edges, with no minimum width", () => {
    const css = readFileSync(join(APP, "globals.css"), "utf8");
    const menu = /\n\.site-menu \{([^}]*)\}/.exec(css)![1]!;
    expect(menu).toContain("position: fixed");
    expect(menu).toMatch(/right: 0;[\s\S]*left: 0;/);
    expect(menu).not.toMatch(/min-width|width:/);
  });
});

// Step 0.4.6: the home page with the full form, and Advanced settings open (coordinates ticked, and with
// the "Which clock?" section). Measured in the browser at 360 and 390 px too, with the "i" note open and
// a result calculated (0.4.6 PR report).
describe("home page and the full form stay within a 360 px screen (0.4.6)", () => {
  const PHONE_CONTENT = 360 - 2 * 16;
  const IDS = { panel: "a", manual: "b", lat: "c", lng: "d", latError: "f", lngError: "g", clockLegend: "h", clockPrefix: "i", seconds: "j" };
  const MUMBAI = { geonameId: 1275339, countryCode: "IN", admin1Code: "16", admin2Code: "", lng: 72.88261 };
  const clock = clockChoiceView(MUMBAI, "1943-03-01", en.form.advanced.clock, en.clockNote);
  const noop = () => {};
  const adv = (manualOn: boolean) =>
    renderToStaticMarkup(
      createElement(AdvancedSettings, {
        t: en.form.advanced, comingSoon: en.hero.comingSoon, ids: IDS, open: true, manualOn, onManual: noop, lat: "", lng: "",
        onLat: noop, onLng: noop, onCoordLeave: noop, clock, clockChoice: null, onClock: noop,
        secondsOn: true, onSeconds: noop,
      }),
    );
  const screens: [string, string][] = [
    ["home page with the form", renderToStaticMarkup(createElement(Home, { privacyNotice: true }))],
    ["Advanced settings open, clock section", adv(false)],
    ["Advanced settings open, coordinates ticked", adv(true)],
  ];
  it.each(screens)("%s: no fixed or minimum width wider than a phone", (_name, html) => {
    const widths = [...html.matchAll(/(?<![\w-])(?:min-)?w-\[(\d+(?:\.\d+)?)(px|rem)\]/g)].map((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1));
    const inline = [...html.matchAll(/style="[^"]*(?<![\w-])(?:min-)?width:\s*(\d+)px/g)].map((m) => Number(m[1]));
    for (const w of [...widths, ...inline]) expect(w).toBeLessThanOrEqual(PHONE_CONTENT);
  });
});

// Step 0.5.2: the drawn charts (South and North, D1 and D9), their controls, the index (open) and
// Advanced settings with the DMS boxes. Measured in the browser at 360 and 390 px too (0.5.2 PR report).
describe("drawn charts, the index and the DMS boxes stay within a 360 px screen (0.5.2)", () => {
  const PHONE_CONTENT = 360 - 2 * 16;
  const res = calculateChartResponse(
    { date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } },
    { asOf: "2026-11-28T12:00:00Z" },
  );
  const birth = { dateTime: "14 Aug 1992, 6:45 AM", place: "Near Chennai, Tamil Nadu, India" };
  const noop = () => {};
  const IDS = { panel: "a", manual: "b", lat: "c", lng: "d", offset: "e", latError: "f", lngError: "g", clockLegend: "h", clockPrefix: "i", seconds: "j" };
  const screens: [string, string][] = [
    ["birth chart section (South D1, controls, index)", renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth, heading: "Your chart", place: "Chennai", t: en }))],
    ...(["d1", "d9"] as const).flatMap((kind): [string, string][] => [
      [`North ${kind}`, renderToStaticMarkup(createElement(NorthChart, { chart: res.chart, kind, label: "x", t: en.chart }))],
      [`South ${kind}`, renderToStaticMarkup(createElement(SouthChart, { chart: res.chart, kind, centre: "t", label: "x", t: en.chart }))],
    ]),
    [
      "Advanced settings with DMS boxes and an error",
      renderToStaticMarkup(
        createElement(AdvancedSettings, {
          t: en.form.advanced, comingSoon: en.hero.comingSoon, ids: IDS, open: true, manualOn: true, onManual: noop, lat: "", lng: "",
          onLat: noop, onLng: noop, onCoordLeave: noop, clock: null, clockChoice: null, onClock: noop,
          secondsOn: false, onSeconds: noop, latDmsError: { message: en.missing.dmsDegreesLat, part: "d" },
        }),
      ),
    ],
  ];
  it.each(screens)("%s: no fixed or minimum width wider than a phone", (_name, html) => {
    const widths = [...html.matchAll(/(?<![\w-])(?:min-)?w-\[(\d+(?:\.\d+)?)(px|rem)\]/g)].map((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1));
    const inline = [...html.matchAll(/style="[^"]*(?<![\w-])(?:min-)?width:\s*(\d+)px/g)].map((m) => Number(m[1]));
    for (const w of [...widths, ...inline]) expect(w).toBeLessThanOrEqual(PHONE_CONTENT);
  });
  it("the drawings scale to the width they get (no fixed width)", () => {
    for (const [, html] of screens.slice(1, 5)) expect(html).toMatch(/^<svg viewBox="0 0 400 400"[^>]*class="drawn-chart block h-auto w-full/);
  });
});

// Step 0.5.5 (D-158, D-120): the house card with every "More about" opener open and the guide card (with
// the index) on a 360 / 390 px phone. Measured in the browser at 360 and 390 px too (PR report: the page
// and the cards' scrolling parts never wider than the screen).
describe("the house card (openers open) and the guide card stay within a 360 / 390 px screen (0.5.5)", () => {
  const WEB = join(import.meta.dirname, "..");
  const PHONE_CONTENT = 360 - 2 * 16;
  const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
  const res = calculateChartResponse(
    { date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } },
    { asOf: "2026-11-24T12:00:00Z" },
  );
  const ctx = listContext(res, en);
  const screens: [string, string][] = [
    ["guide card", renderToStaticMarkup(createElement(GuideBody, { t: en, titleId: "g" }))],
    ...Array.from({ length: 12 }, (_, i) => {
      const view = houseCardView("d1", i + 1, ctx);
      // every planet's opener open: render it once per planet with that one open
      return view.planets.map((p) => [`house ${i + 1}, ${p.code} open`, renderToStaticMarkup(createElement(HouseCardBody, { view, t: en, titleId: "h", initialOpen: p.code }))] as [string, string]);
    }).flat(),
  ];
  it.each(screens)("%s: no fixed or minimum width wider than a phone; no scroll box", (_name, html) => {
    const widths = [...html.matchAll(/(?<![\w-])(?:min-)?w-\[(\d+(?:\.\d+)?)(px|rem)\]/g)].map((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1));
    for (const w of widths) expect(w).toBeLessThanOrEqual(PHONE_CONTENT);
    expect(html).not.toMatch(SCROLL);
  });
  it("the cards span the screen minus 8 px each side on phones and scroll inside; the guide card is capped at 640 px on desktop", () => {
    expect(/\n\.house-card \{([^}]*)\}/.exec(css)![1]).toMatch(/left: 8px;\n  right: 8px;/);
    expect(/\n\.house-card-scroll \{([^}]*)\}/.exec(css)![1]).toContain("overflow-y: auto;");
    expect(css).toMatch(/@media \(min-width: 1024px\) \{\n  \.guide-card \{\n    left: max\(24px, calc\(\(100% - 640px\) \/ 2\)\);\n    right: max\(24px, calc\(\(100% - 640px\) \/ 2\)\);/);
    // long words in the titles wrap rather than widen the card
    expect(/\n\.guide-card-title \{([^}]*)\}/.exec(css)![1]).toContain("overflow-wrap: anywhere;");
    expect(/\n\.chart-switch \{([^}]*)\}/.exec(css)![1]).toContain("width: 100%;");
  });
});

// Step 0.5.2.2 (D-148 item 3): the chart caption wraps. Step 0.6.3.2 (D-191): the "All sign changes"
// opener and its switch are gone; "The next 10 years" sign strip takes its place (tests in
// sign-strip.test.ts). Measured in the browser at 360 and 390 px too (PR report).
describe("the sign strip and the chart caption stay within a 360 / 390 px screen (0.5.2.2, 0.6.3.2)", () => {
  const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
  const res = calculateChartResponse(
    { date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } },
    { asOf: "2026-11-24T12:00:00Z" },
  );
  const ctx = listContext(res, en);
  // A phone's content is 360 − 2 × 16 = 328 px wide; inside the strip card (14 px padding) the track is 298 px.
  const screens: [string, string][] = [
    ["360 px", renderToStaticMarkup(createElement(SignStrip, { ctx, initialWidth: 360 - 2 * 16 - 2 * 14 - 2 }))],
    ["390 px", renderToStaticMarkup(createElement(SignStrip, { ctx, initialWidth: 390 - 2 * 16 - 2 * 14 - 2 }))],
  ];
  it.each(screens)("%s: no fixed or minimum width, no scroll box; every block inside its strip", (_name, html) => {
    expect(html).not.toMatch(/(?<![\w-])(?:min-)?w-\[/);
    expect(html).not.toMatch(SCROLL);
    for (const m of html.matchAll(/style="left:min\(([\d.]+)%, calc\(100% - 8px\)\);width:max\(([\d.]+)%, 8px\)/g)) {
      expect(Number(m[1]) + Number(m[2])).toBeLessThanOrEqual(100.0001);
    }
    expect(html.match(/class="strip-block/g)!.length).toBeGreaterThan(20);
  });
  it("the TransitList keeps one scroll box (today's table); the strip's only fixed width is the 110 px name column, gone on phones; the caption wraps", () => {
    expect(renderToStaticMarkup(createElement(TransitList, { ctx })).match(/overflow-x-auto/g)).toHaveLength(1);
    expect(/\n\.strip-row \{([^}]*)\}/.exec(css)![1]).toContain("grid-template-columns: 110px minmax(0, 1fr);");
    expect(css).toMatch(/\n  \.strip-row \{ grid-template-columns: minmax\(0, 1fr\); row-gap: 6px; \}\n  \.strip-name-spacer \{ display: none; \}/);
    expect(css).not.toMatch(/\.(sign-lines|chart-caption)[^{]*\{[^}]*(white-space: nowrap|min-width)/);
  });
});

// Step 0.6.2.A (D-181): the settings menu (open), the period cards' new phone layout and the New chart
// pop-up's form. Measured in the browser at 360 and 390 px too (PR report).
describe("the settings menu and the New chart pop-up stay within a 360 / 390 px screen (0.6.2.A)", () => {
  const WEB = join(import.meta.dirname, "..");
  const css = readFileSync(join(WEB, "app/globals.css"), "utf8");

  it("the open settings menu: 240 px, anchored to the right edge of its button (16 px in from a phone's edge)", async () => {
    const { SettingsMenu } = await import("../components/settings-menu");
    const html = renderToStaticMarkup(createElement(SettingsMenu, { t: en.header, defaultOpen: true }));
    expect(html).toContain('class="settings-menu"');
    expect(html).not.toMatch(SCROLL);
    const rule = /\n\.settings-menu \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain("width: 240px;");
    expect(rule).toContain("right: 0;");
    // the button sits at the right of the header (16 px padding), so the menu ends there: 240 ≤ 360 − 16
    expect(240).toBeLessThanOrEqual(360 - 16);
  });

  it("the New chart pop-up is a house card (8 px from each phone edge, scrolling inside), the form without a card of its own", async () => {
    const src = readFileSync(join(WEB, "app/profiles/new-chart.tsx"), "utf8");
    expect(src).toContain('className="house-card guide-card new-chart-card card-float"');
    expect(src).toContain('<div className="house-card-scroll relative">');
    expect(/\n\.house-card \{([^}]*)\}/.exec(css)![1]).toMatch(/left: 8px;\n  right: 8px;/);
    expect(readFileSync(join(WEB, "app/birth-form.tsx"), "utf8")).toContain('editing || bare ? "birth-form" : "birth-form card-outer');
  });
});

// Steps 0.9.2 + 0.9.3 (D-202): the Panchanga section on a 360 / 390 px phone is one card with five rows
// (from 40rem tiles); nothing in it has a fixed width or scrolls sideways, and long values wrap. Measured in
// the browser at 360 and 390 px too (PR report).
describe("the Panchanga section stays within a 360 / 390 px screen (0.9.3, six tiles since 0.9.3.1)", () => {
  const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
  const res = calculateChartResponse(
    { date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } },
    { asOf: "2026-11-24T12:00:00Z" },
  );
  it.each([360, 390])("%i px: no fixed or minimum width, no scroll box; values wrap", async (screen) => {
    const { PanchangaSection } = await import("../app/panchanga-section");
    const html = renderToStaticMarkup(createElement(PanchangaSection, { ctx: listContext(res, en), birthDate: "1992-08-14" }));
    expect(html).not.toMatch(/(?<![\w-])(?:min-)?w-\[/);
    expect(html).not.toMatch(/style="[^"]*width/);
    expect(html).not.toMatch(SCROLL);
    expect(html.match(/class="panchanga-tile"/g)).toHaveLength(6);
    // phones: the list is one card (no grid until 40rem); the tile padding leaves room for the "i"
    const phone = /\n\.panchanga-tile \{([^}]*)\}/.exec(css)![1]!;
    expect(phone).toContain("padding: 14px 56px 14px 16px;");
    expect(phone).not.toMatch(/(?<!-)width/);
    expect(/\n\.panchanga-value \{([^}]*)\}/.exec(css)![1]).toContain("overflow-wrap: anywhere;");
    expect(css).not.toMatch(/\.panchanga[^{]*\{[^}]*(white-space: nowrap|min-width)/);
    // no transform around the "i": it would hold the floating panel (position: fixed) and push it off screen
    expect(css).not.toMatch(/\.panchanga[^{]*\{[^}]*transform/);
    expect(screen - 2 * 16).toBeGreaterThan(56 + 16 + 100); // label, value and line keep at least 100 px
  });
  // D-205 (replaces D-203): from 40rem six tiles 3 × 2 (six columns, two each); only when there are five
  // (month and year missing) the last two share the second row (three columns each). No other breakpoint.
  it("3 × 2 from 40rem, 3 + 2 only for five tiles, no one-row rule", () => {
    const block = (q: string) => css.split(`@media (${q}) {`).slice(1).map((b) => b.split("\n}\n")[0]!);
    const wide = block("width >= 40rem").find((b) => b.includes(".panchanga-tiles {"))!;
    expect(wide).toContain("grid-template-columns: repeat(6, minmax(0, 1fr));");
    expect(wide).toMatch(/\.panchanga-tile \{[^}]*grid-column: span 2;/);
    expect(wide).toContain(".panchanga-tile:nth-child(4):nth-last-child(2),\n  .panchanga-tile:nth-child(5):last-child { grid-column: span 3; }");
    expect(css).not.toContain("repeat(5, minmax(0, 1fr))");
    // the phone card, the 40rem grid, and since 0.7.5.1 the phones' 2 × 3 grid (spec §6.13)
    expect(css.match(/\.panchanga-tiles \{/g)).toHaveLength(3);
  });
});
