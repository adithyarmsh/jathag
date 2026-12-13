// Step 0.9.7a.1.B, home polish (D-303, FR-HOME-06, FR-HOME-07, FR-HOME-08, design spec §5.5): the date in
// "Sky right now", the Moon drawing that fills only the lit part (checked against the approved canvas's
// MoonB maths at new, crescent, half, gibbous, full and waning phases), its colours as tokens in light and
// both dark blocks, "Make your own chart ↑" (scroll + focus in Name, instant with reduced motion), "Explore
// the sample chart ›" under the panel on wide screens, and the Saturn symbol on "Today's sky". The Moon's
// sign and the date's values are in home-sample.test.ts.
import { vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { HomeView } from "../app/home-view";
import { SkyNow } from "../app/sky-now";
import type { SkyView } from "./home-sample";
import { goToBirthForm, HOME_FORM_SELECTOR } from "./home-start";
import type { Messages } from "./i18n";
import { MOON_CRATERS, moonPhase, moonPhasePath } from "./moon-phase";
import { homeSampleAt } from "./server/home-sample";

const t = en as unknown as Messages;
const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const sample = (await homeSampleAt("2026-12-11T06:00:00.000Z"))!;
const html = renderToStaticMarkup(createElement(HomeView, { privacyNotice: false, sample }));
const bare = renderToStaticMarkup(createElement(HomeView, { privacyNotice: false, sample: null }));

/** The approved canvas's own lit path (component MoonB), for an elongation `a` in degrees. */
function canvasLit(a: number): string {
  const r = 28;
  const top = "32 4";
  const bottom = "32 60";
  if (a < 0.5 || a > 359.5) return "";
  if (Math.abs(a - 180) < 0.5) return `M${top} A${r} ${r} 0 1 1 ${bottom} A${r} ${r} 0 1 1 ${top} Z`;
  const waxing = a < 180;
  const phi = waxing ? a : 360 - a;
  const rx = Math.max(0.01, Math.abs(Math.cos((phi * Math.PI) / 180)) * r).toFixed(2);
  const gibbous = phi > 90;
  const outer = waxing ? 1 : 0;
  const term = waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1;
  return `M${top} A${r} ${r} 0 0 ${outer} ${bottom} A${rx} ${r} 0 0 ${term} ${top} Z`;
}
/** The two arcs of a lit path: [rim rx, rim sweep, terminator rx, terminator sweep]. */
function arcs(d: string): number[] {
  const a = [...d.matchAll(/A\s*([\d.]+)\s+[\d.]+\s+0\s+[01]\s+([01])/g)];
  expect(a, d).toHaveLength(2);
  return a.flatMap((m) => [Number(m[1]), Number(m[2])]);
}

describe("the lit path equals the approved canvas (MoonB) at every kind of phase", () => {
  const sun = 200;
  it.each([
    ["New Moon", 0.2],
    ["waxing crescent", 42],
    ["first quarter (half)", 90],
    ["waxing gibbous", 135],
    ["waning gibbous", 225],
    ["last quarter (half, waning)", 270],
    ["waning crescent", 318],
  ] as const)("%s (%s°)", (_n, e) => {
    const mine = moonPhasePath(moonPhase(sun, sun + e), 32, 28);
    const theirs = canvasLit(e);
    if (theirs === "") return expect(mine).toBe("");
    const [r1, s1, t1, u1] = arcs(mine);
    const [r2, s2, t2, u2] = arcs(theirs);
    expect([r1, s1]).toEqual([r2, s2]);
    expect(t1).toBeCloseTo(t2!, 1);
    // at a half Moon the terminator is a straight line, so which way it would bow does not matter
    if (t2! > 0.05) expect(u1).toBe(u2);
  });
  it("Full Moon: the whole disc", () => {
    const d = moonPhasePath(moonPhase(sun, sun + 180), 32, 28);
    expect(d).toBe("M32 4A28 28 0 0 0 32 60A28 28 0 0 0 32 4Z"); // two half-rims: the full circle
  });
  it("waxing is lit on the right, waning on the left", () => {
    expect(arcs(moonPhasePath(moonPhase(sun, sun + 42), 32, 28))[1]).toBe(1);
    expect(arcs(moonPhasePath(moonPhase(sun, sun + 318), 32, 28))[1]).toBe(0);
  });
});

describe("the Moon drawing in the card (spec §5.5)", () => {
  const view = (e: number): SkyView => ({ ...sample.sky!, phase: moonPhase(0, e) });
  const svg = (e: number) => /<svg[\s\S]*?<\/svg>/.exec(renderToStaticMarkup(createElement(SkyNow, { sky: view(e), t })))![0];
  it("New Moon: only the faint outline (no fill, no craters, no edge)", () => {
    const s = svg(0);
    expect(s).toContain('<circle cx="32" cy="32" r="28" class="sky-now-disc"></circle>');
    expect(s).not.toMatch(/sky-now-lit|sky-now-crater|sky-now-edge|clipPath/);
  });
  it.each([42, 90, 135, 180, 270])("%s°: outline, lit fill, craters clipped to the lit part, the edge last", (e) => {
    const s = svg(e);
    const lit = moonPhasePath(moonPhase(0, e), 32, 28);
    const order = ["sky-now-disc", "<clipPath", "sky-now-lit", 'clip-path="url(#sky-now-lit-clip)"', "sky-now-crater", "sky-now-edge"].map((m) => s.indexOf(m));
    for (const i of order) expect(i).toBeGreaterThan(-1);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(s).toContain(`<clipPath id="sky-now-lit-clip"><path d="${lit}"></path></clipPath>`);
    expect(s.match(/class="sky-now-crater"/g)).toHaveLength(MOON_CRATERS.length);
    expect(s).toContain(`<path d="${lit}" class="sky-now-edge"></path>`);
  });
  it("four or five small craters inside the disc", () => {
    expect(MOON_CRATERS.length).toBeGreaterThanOrEqual(4);
    expect(MOON_CRATERS.length).toBeLessThanOrEqual(5);
    for (const [x, y, r] of MOON_CRATERS) expect(Math.hypot(x - 32, y - 32) + r).toBeLessThan(28);
  });
  it("decoration only", () => expect(svg(90)).toMatch(/^<svg aria-hidden="true" focusable="false"/));
});

describe("the Moon colours are tokens (light, dark, Match device in dark)", () => {
  const block = (sel: string, from = 0) => {
    const start = css.indexOf(`${sel} {`, from);
    return css.slice(start, css.indexOf("}", start));
  };
  const light = block(":root");
  const device = block(':root[data-theme="system"]', css.indexOf("@media (prefers-color-scheme: dark)"));
  const dark = block(':root[data-theme="dark"]');
  it.each([
    ["moon-lit", "#F4E8C8", "#BFA46A"],
    ["moon-crater", "#E0CC97", "#A68D58"],
    ["moon-unlit", "#8C8270", "#8A92B0"],
    ["moon-unlit-opacity", "0.55", "0.7"],
  ])("--%s", (name, l, d) => {
    expect(light).toContain(`--${name}: ${l};`);
    expect(device).toContain(`--${name}: ${d};`);
    expect(dark).toContain(`--${name}: ${d};`);
  });
  it("the edge is accent (#76560F light, #D4AE5A dark), the disc a 1 px outline, nothing fixed in the component", () => {
    expect(light).toContain("--accent: #76560F;");
    expect(dark).toContain("--accent: #D4AE5A;");
    expect(css).toMatch(/\.sky-now-disc \{ fill: none; stroke: var\(--moon-unlit\); stroke-opacity: var\(--moon-unlit-opacity\); stroke-width: 1; \}/);
    expect(css).toMatch(/\.sky-now-lit \{ fill: var\(--moon-lit\); \}/);
    expect(css).toMatch(/\.sky-now-crater \{ fill: var\(--moon-crater\); \}/);
    expect(css).toMatch(/\.sky-now-edge \{ fill: none; stroke: var\(--accent\); stroke-width: 1;/);
    expect(readFileSync(join(WEB, "app/sky-now.tsx"), "utf8")).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
});

describe("Sky right now: the date beside the label", () => {
  it("right of the label, in its style (12 px, 600, 0.06em, capitals, muted)", () => {
    expect(html).toContain(`<h2 id="sky-now-title" class="sky-now-label">Sky right now</h2><p class="sky-now-date">11 Dec 2026</p>`);
    expect(css).toMatch(/\.sky-now-date \{\s*margin-left: auto;\s*color: var\(--muted\);\s*font-size: 12px;\s*line-height: 16px;\s*font-weight: 600;\s*letter-spacing: 0\.06em;\s*text-transform: uppercase;/);
  });
  it("built from the date words, no month list of its own", () => {
    expect(en.home.sky.date).toBe("{day} {month} {year}");
    expect(readFileSync(join(WEB, "lib/home-sample.ts"), "utf8")).not.toMatch(/"Dec"|"DEC"/);
  });
  it("the Moon line", () => {
    expect(en.home.sky.moon).toBe("The Moon is in {sign}, in the star {nakshatra}");
    expect(html).toContain(`<p class="sky-now-title">${sample.sky!.moon}</p>`);
    expect(sample.sky!.moon).toMatch(/^The Moon is in [A-Z][a-z]+, in the star [A-Z]/);
  });
});

describe("questions section: Make your own chart ↑ and Explore the sample chart ›", () => {
  it("the pill sits in the row with More questions and answers ›, after it", () => {
    expect(html).toMatch(
      /<div class="home-more-row"><a class="home-more" href="\/faq">More questions and answers ›<\/a><button type="button" class="home-start">Make your own chart ↑<\/button><\/div>/,
    );
    expect(bare).toContain('<button type="button" class="home-start">Make your own chart ↑</button>');
  });
  it("pill: 44 px, 1 px field-border, ink, 15 px 600, wraps under the link when narrow", () => {
    expect(css).toMatch(/\.home-more-row \{\s*display: flex;\s*flex-wrap: wrap;/);
    expect(css).toMatch(/\.home-start \{[^}]*min-height: 44px;[^}]*border: 1px solid var\(--field-border\);[^}]*border-radius: var\(--radius-pill\);[^}]*color: var\(--ink\);\s*font-size: 15px;[^}]*font-weight: 600;/);
  });
  it("the link under the panel, to the sample chart; wide screens only; the panel's cards stay unclickable", () => {
    expect(html).toMatch(/<div class="sample-side"><div class="sample-panel" aria-hidden="true">[\s\S]*?<\/div><a class="home-more" href="\/chart\?sample">Explore the sample chart ›<\/a><\/div>/);
    expect(css).toMatch(/\.sample-side \{\s*display: none;\s*\}\s*@media \(width >= 64rem\) \{\s*\.sample-side \{\s*display: flex;/);
    const panel = /<div class="sample-panel"[\s\S]*?<a class="home-more" href="\/chart\?sample">/.exec(html)![0];
    expect(panel.slice(0, -40)).not.toMatch(/<a |<button/);
    expect(bare).not.toContain("Explore the sample chart");
  });

  // A tiny page: the hero's form card with its first box, and the questions section's button.
  function page(reduce: boolean) {
    const calls: { scroll?: ScrollIntoViewOptions; focus?: FocusOptions } = {};
    const first = { focus: (o: FocusOptions) => (calls.focus = o) } as unknown as HTMLElement;
    const card = {
      querySelector: (s: string) => (s.startsWith("form input") ? first : null),
      scrollIntoView: (o: ScrollIntoViewOptions) => (calls.scroll = o),
    } as unknown as HTMLElement;
    const doc = {
      querySelector: (s: string) => (s === HOME_FORM_SELECTOR ? card : null),
      defaultView: { matchMedia: () => ({ matches: reduce }) },
    } as unknown as Document;
    return { doc, calls };
  }
  it("scrolls to the form smoothly and puts the focus in its first box without a second scroll", () => {
    const { doc, calls } = page(false);
    expect(goToBirthForm(doc)).toBe(true);
    expect(calls).toEqual({ scroll: { block: "start", behavior: "smooth" }, focus: { preventScroll: true } });
  });
  it("instantly with reduced motion", () => {
    const { doc, calls } = page(true);
    goToBirthForm(doc);
    expect(calls.scroll).toEqual({ block: "start", behavior: "instant" });
  });
  it("the first box of the home form is Name; the selector finds the home form only", () => {
    const form = /<section class="birth-form card-outer[^"]*">[\s\S]*?<form[\s\S]*?<(input|select|textarea)\b[^>]*>/.exec(html)![0];
    expect(form).toMatch(/<input id="[^"]*-name"/);
    expect(html.indexOf('class="home-grid')).toBeLessThan(html.indexOf('class="birth-form card-outer'));
    expect(HOME_FORM_SELECTOR).toBe(".home-grid .birth-form");
  });
});

describe("Today's sky symbol: Saturn", () => {
  const card = /<article class="feature-card"[^>]*aria-labelledby="feature-sky">[\s\S]*?<\/svg>/.exec(html)![0];
  it("turned −20°: back half of the ring, the body hiding it, the front half", () => {
    expect(card).toContain(
      '<g transform="rotate(-20 12 12)"><path d="M1.8 12A10.2 3.6 0 0 1 22.2 12"></path><circle cx="12" cy="12" r="5.6" class="tile-hide"></circle><path d="M1.8 12A10.2 3.6 0 0 0 22.2 12"></path></g>',
    );
    expect(card).toMatch(/stroke-width="1\.6"/);
  });
  it("the body is filled with the tile's own background in every theme", () => {
    expect(css).toMatch(/\.feature-tile \{ background-color: var\(--tile-bg\); \}/);
    expect(css).toMatch(/\.tile-1 \{ color: var\(--tier-1\); --tile-bg: var\(--accent-soft\); \}/);
    expect(css).toMatch(/:root\[data-theme="dark"\] \.tile-1 \{ --tile-bg: color-mix/);
    expect(css).toMatch(/:root\[data-theme="system"\] \.tile-1 \{ --tile-bg: color-mix/);
    expect(css).toMatch(/\.tile-hide \{ fill: var\(--tile-bg\); \}/);
  });
});
