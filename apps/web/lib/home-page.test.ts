// Step 0.9.8, the home page redesign (D-292, FR-HOME-06, FR-HOME-07, FR-HOME-08, design spec §5.5): the
// order of the sections, "Sky right now", the feature cards, the questions section and its floating panel,
// what happens when the sample values cannot be worked out, the old items gone, the CSS rules (grid,
// hover, motion, phones), WCAG 2.2 AA contrast in both themes and the phone widths. The slideshow is in
// slideshow.test.ts, the live values in home-sample.test.ts, the Moon drawing in moon-phase.test.ts.
import { vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { HomeView } from "../app/home-view";
import { FEATURE_CARDS } from "../app/home-features";
import { homeSampleAt } from "./server/home-sample";

const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const sample = (await homeSampleAt("2026-12-11T06:00:00.000Z"))!;
const html = renderToStaticMarkup(createElement(HomeView, { privacyNotice: false, sample }));
const bare = renderToStaticMarkup(createElement(HomeView, { privacyNotice: false, sample: null }));
const text = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/** The part of `s` from `mark` to the end of the element it opens. */
function element(s: string, mark: string, tag: string): string {
  const start = s.indexOf(mark);
  expect(start, mark).toBeGreaterThan(-1);
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return s.slice(start, m.index + m[0].length);
  }
  throw new Error("unclosed");
}

describe("order: hero (with the form) → feature section → questions section", () => {
  it("in the page, so phones get intro → form → features → questions", () => {
    const at = (m: string) => html.indexOf(m);
    expect(at('aria-labelledby="hero-title"')).toBeLessThan(at("<form"));
    expect(at("<form")).toBeLessThan(at('aria-labelledby="features-heading"'));
    expect(at('aria-labelledby="features-heading"')).toBeLessThan(at('aria-labelledby="good-to-know-title"'));
  });
  it("sections 48 px apart, 72 px from 1024 px (spacing tokens)", () => {
    expect(css).toMatch(/\.home-main \{\s*gap: var\(--space-7\);/);
    expect(css).toMatch(/@media \(width >= 64rem\) \{\s*\.home-main \{ gap: var\(--space-8\); \}/);
  });
  it("the sky card is the last thing in the hero, after the intro", () => {
    const hero = element(html, '<section aria-labelledby="hero-title"', "section");
    expect(hero).toContain('<section aria-labelledby="sky-now-title" class="sky-now">');
    expect(hero.indexOf("sky-now")).toBeGreaterThan(hero.indexOf("soft-highlight"));
  });
});

describe("Sky right now (FR-HOME-08)", () => {
  const sky = element(html, '<section aria-labelledby="sky-now-title"', "section");
  it("label as its heading, the Moon now, Saturn and Jupiter, the closing line", () => {
    expect(sky).toContain('<span class="sky-now-dot" aria-hidden="true"></span><h2 id="sky-now-title" class="sky-now-label">Sky right now</h2>');
    expect(text(sky)).toContain(sample.sky!.moon);
    expect(text(sky)).toContain(sample.sky!.tithi);
    for (const p of sample.sky!.planets) expect(text(sky)).toContain(`${p.name} ${p.sign} ${p.until}`);
    expect(text(sky)).toContain("The same sky for everyone. Make your chart to see which of your houses it touches.");
    expect(sky).toMatch(/<svg aria-hidden="true"[^>]*width="64" height="64"/);
  });
  it("from 1024 px only, 460 px wide, 40 px under the intro; the teal dot pulses over 2.4 s, still with reduced motion", () => {
    expect(css).toMatch(/\.sky-now \{\s*display: none;\s*\}\s*@media \(width >= 64rem\) \{\s*\.sky-now \{\s*display: flex;[^}]*width: 460px;[^}]*margin-top: 40px;/);
    expect(css).toMatch(/\.sky-now-dot \{[^}]*background-color: var\(--tier-2\);\s*animation: sky-pulse 2\.4s ease-in-out infinite;/);
    expect(css).toMatch(/\.sky-now-label \{[^}]*text-transform: uppercase;/);
  });
  it("names from the Panchanga section's words (no new spellings)", () => {
    expect(en.chart.nakshatras.some((n) => sample.sky!.moon.endsWith(n))).toBe(true);
    expect(JSON.stringify(en.home)).not.toMatch(/Pratipada|Ashtami|Purnima|Amavasya|Ashwini|Rohini/);
  });
});

describe("feature section (FR-HOME-07)", () => {
  const section = element(html, '<section aria-labelledby="features-heading"', "section");
  it("heading and the one-line intro (never wraps from 1024 px)", () => {
    expect(section).toContain('<h2 id="features-heading" class="home-section-title">Everything your chart holds, made clear</h2>');
    expect(section).toContain('<p class="home-features-intro">No complicated terminology. No dramatic predictions. Just a clear look at what your chart shows.</p>');
    expect(css).toMatch(/@media \(width >= 64rem\) \{\s*\.home-features-intro \{ font-size: 16px; white-space: nowrap; \}/);
  });
  it("six cards in order, words exactly as §5.5, tiles in the tier colours (gold, teal, violet, twice each)", () => {
    const cards = [...section.matchAll(/<article class="feature-card" data-size="(\w+)"[^>]*>[\s\S]*?<span class="feature-tile tile-(\d)"[\s\S]*?<h3[^>]*>([^<]+)<\/h3><\/div><p class="feature-card-text feature-wide-line">([^<]+)<\/p><p class="feature-card-text feature-phone-line">([^<]+)<\/p>/g)];
    expect(cards.map((c) => [c[3], c[1], c[2]])).toEqual([
      ["An accurate chart", "big", "1"],
      ["Your life timeline", "wide", "2"],
      ["Plain-language readings", "wide", "3"],
      ["Today&#x27;s sky", "small", "1"],
      ["Your Panchanga", "small", "2"],
      ["Private by design", "small", "3"],
    ]);
    expect(cards.map((c) => text(c[4]!))).toEqual([
      "Your Rasi and Navamsa side by side, in the South or North style, with 18 more divisional charts. Every calculation is checked against independent reference charts.",
      "The dasha periods of your life, from the long chapters down to the short ones, with where you are today.",
      "Over 700 short readings on your Lagna, planets, houses and periods. No jargon, no fear.",
      "Where the planets are now, the sign changes of the next 10 years, and your Sade Sati.",
      "The day you were born in the Hindu calendar: tithi, weekday, nakshatra, yoga, karana, and the lunar month and year.",
      "No account needed. Your birth details are used to calculate your chart and aren't saved on our servers.",
    ]);
    // Phones (0.9.7b.1, D-309, spec §5.6): the approved short lines
    expect(cards.map((c) => text(c[5]!))).toEqual([
      "Rasi, Navamsa and 18 more charts, checked against reference charts.",
      "Your dasha periods, and where you are today.",
      "Over 700 short readings. No jargon, no fear.",
      "Where the planets are now, and your Sade Sati.",
      "Your birth day in the Hindu calendar.",
      "No account needed. Birth details aren't saved on our servers.",
    ]);
    expect(FEATURE_CARDS.map((c) => c.tier)).toEqual([1, 2, 3, 1, 2, 3]);
  });
  it("symbols are inline SVG (no icon package), hidden from screen readers", () => {
    expect([...section.matchAll(/<span class="feature-tile tile-\d" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"/g)]).toHaveLength(6);
  });
  it("cards are not links or buttons; the only controls inside are the slideshow's", () => {
    const cards = [...section.matchAll(/<article [\s\S]*?<\/article>/g)].map((m) => m[0]);
    expect(cards).toHaveLength(6);
    for (const c of cards) {
      expect(c).not.toMatch(/<a\b/);
      expect(c.slice(0, c.indexOf(">"))).not.toMatch(/tabindex|role=|onclick/i);
    }
    expect(cards.slice(1).join("")).not.toContain("<button");
    expect(section).not.toMatch(/<a[^>]*>\s*<article/);
  });
  it("hover: the border turns accent over 0.3 s on pointer devices only; no lift or grow (D-140); instant with reduced motion", () => {
    expect(css).toMatch(/\.feature-card \{[^}]*transition: border-color 300ms var\(--ease\);/);
    expect(css).toMatch(/@media \(hover: hover\) \{\s*\.feature-card:hover \{ border-color: var\(--accent\); \}/);
    expect(css).not.toMatch(/\.feature-card[^{]*\{[^}]*(transform|scale|translate|--grow)/);
    expect(css).toMatch(/\.feature-card,\s*\.float-card \{\s*transition: none;/);
  });
  it("grid: 6 columns from 1024 px (big 3 × 2, wide 3, small 2), 2 at 640–1023 px (big across both), 1 on phones", () => {
    expect(css).toMatch(/\.feature-grid \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\);\s*gap: 12px;/);
    expect(css).toMatch(/@media \(width >= 40rem\) \{\s*\.feature-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); gap: 16px; \}\s*\.feature-card\[data-size="big"\] \{ grid-column: span 2; \}/);
    expect(css).toMatch(
      /@media \(width >= 64rem\) \{\s*\.feature-grid \{ grid-template-columns: repeat\(6, minmax\(0, 1fr\)\); grid-auto-rows: minmax\(196px, auto\); \}\s*\.feature-card\[data-size="big"\] \{ grid-column: span 3; grid-row: span 2; \}\s*\.feature-card\[data-size="wide"\] \{ grid-column: span 3; \}\s*\.feature-card\[data-size="small"\] \{ grid-column: span 2; \}/,
    );
  });
  it("Your life timeline: the sample's nine Mahadashas from birth with 'Now · age n', decorative", () => {
    const tl = element(section, '<div class="timeline" aria-hidden="true">', "div");
    expect([...tl.matchAll(/class="timeline-seg" data-state="(\w+)"/g)].map((m) => m[1])).toEqual(sample.timeline.segments.map((s) => s.state));
    expect(tl).toContain(`<span class="timeline-now-label">${sample.timeline.label}</span>`);
    expect(tl).toContain(`style="left:${(sample.timeline.now * 100).toFixed(2)}%"`);
    expect(css).toMatch(/\.timeline-now-label \{[^}]*text-transform: uppercase;/);
  });
  it("Plain-language readings: the Leo Lagna nutshell from the reading data", () => {
    expect(section).toContain(`<figcaption class="nutshell-label">Leo Lagna · in a nutshell</figcaption><blockquote class="nutshell-text">${sample.nutshell!.text}</blockquote>`);
  });
  it("'Why we built Jathag ›' under the grid, to /about, 44 px tall", () => {
    // the phones' nutshell box of 0.9.7b.1 is gone again (0.9.7b.2, D-310): the link follows the grid
    expect(section).toMatch(/<\/div><\/div><a class="home-why" href="\/about">Why we built Jathag ›<\/a><\/section>$/);
    expect(section).not.toContain("nutshell-phone");
    expect(section.match(/<figure class="nutshell/g)).toHaveLength(1);
  });
});

describe("questions section (FR-HOME-06) and its panel", () => {
  const section = element(html, '<section aria-labelledby="good-to-know-title"', "section");
  it("the panel: decorative, three cards from the sample chart", () => {
    const panel = element(section, '<div class="sample-panel" aria-hidden="true">', "div");
    expect(panel).toContain('<span class="sample-panel-label">From the sample chart</span>');
    expect([...panel.matchAll(/<div class="float-card float-(\w+)">/g)].map((m) => m[1])).toEqual(["now", "birth", "sade"]);
    for (const x of sample.panel.tiers) expect(text(panel)).toContain(`${x.name} ${x.until}`);
    expect(text(panel)).toContain("Krishna Pratipada 1st day of the waning Moon Dhanishta Shravana");
    expect(panel).toMatch(/Setting phase · until \d{1,2} \w{3} \d{4}/);
  });
  it("from 1024 px only; slide in once, then float: Right now 9 s, Your birth day and Sade Sati one shared 10 s rhythm in opposite directions", () => {
    expect(css).toMatch(/\.sample-panel \{\s*display: none;\s*\}\s*@media \(width >= 64rem\) \{\s*\.sample-panel \{[^}]*display: block;[^}]*width: 480px;\s*height: 440px;/);
    expect(css).toMatch(/\.float-now \{[^}]*animation: float-in 700ms var\(--ease\) both, float-a 9s ease-in-out 900ms infinite;/);
    expect(css).toMatch(/\.float-birth \{[^}]*animation: float-in 700ms var\(--ease\) 150ms both, float-b 10s ease-in-out 1200ms infinite;/);
    expect(css).toMatch(/\.float-sade \{[^}]*animation: float-in 700ms var\(--ease\) 300ms both, float-c 10s ease-in-out 1200ms infinite;/);
    expect(css).toMatch(/@keyframes float-b \{\s*0%, 100% \{ transform: translate\(0, 0\); \}\s*50% \{ transform: translate\(10px, -20px\); \}/);
    expect(css).toMatch(/@keyframes float-c \{\s*0%, 100% \{ transform: translate\(0, 0\); \}\s*50% \{ transform: translate\(-10px, 20px\); \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.sky-now-dot,\s*\.slideshow-fill\[data-running\],\s*\.float-card,\s*\.float-now,\s*\.float-birth,\s*\.float-sade \{\s*animation: none;/);
  });
});

describe("when the sample values cannot be worked out", () => {
  it("no sky card, no panel, no sample pictures; everything else is there", () => {
    expect(bare).not.toContain("sky-now");
    expect(bare).not.toContain("sample-panel");
    expect(bare).not.toMatch(/class="(slideshow|timeline|nutshell)/);
    expect([...bare.matchAll(/<article class="feature-card"/g)]).toHaveLength(6);
    expect(bare).toContain('aria-labelledby="good-to-know-title"');
    expect(bare).toContain("<form");
  });
  it("a failing sky alone leaves out only the sky card", () => {
    const noSky = renderToStaticMarkup(createElement(HomeView, { sample: { ...sample, sky: null } }));
    expect(noSky).not.toContain("sky-now");
    expect(noSky).toContain("sample-panel");
    expect(noSky).toContain("slideshow");
  });
});

describe("the old home items are gone", () => {
  it("no 'What you'll discover' words, keys or classes", () => {
    const all = JSON.stringify(en);
    for (const old of ["What you'll discover", "Plain-language explanations", "featuresLabel", "featuresIntro", "Good to know"]) expect(all, old).not.toContain(old);
    expect(en.hero).not.toHaveProperty("features");
    for (const cls of [".hero-features", ".feature-item", ".feature-text", ".feature-tag"]) expect(css, cls).not.toContain(cls);
    expect(html).not.toMatch(/features-title|hero-features|divider-star/);
  });
  it("no 'Coming soon' anywhere on the home page outside the form", () => {
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
    expect(html.replace(form, "")).not.toMatch(/Coming soon|tag-soon/);
  });
});

// WCAG 2.2 AA in both themes: text 4.5:1 (all new text is under 18.66 px bold / 24 px), the symbol
// drawings and bars 3:1 against what they sit on.
describe("contrast (both themes)", () => {
  const values = (name: string) => [...css.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`, "g"))].map((m) => m[1]!);
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a: string, pct: number, b: string) => "#" + rgb(a).map((v, i) => Math.round((v * pct + rgb(b)[i]! * (100 - pct)) / 100).toString(16).padStart(2, "0")).join("");
  const lum = (hex: string) => {
    const [r, g, b] = rgb(hex).map((v) => v / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };
  it.each([
    ["light", 0],
    ["dark", 1],
  ] as const)("%s", (theme, i) => {
    const v = (n: string) => values(n)[i]!;
    const [card, bg, raised, ink, muted, line, accent, accentText] = ["card", "bg", "raised", "ink", "muted", "line", "accent", "accent-text"].map(v) as string[];
    const tiles = [theme === "light" ? v("accent-soft") : mix(v("tier-1"), 16, card!), mix(v("tier-2"), 16, card!), mix(v("tier-3"), 16, card!)];
    const panel = theme === "light" ? mix(line!, 30, bg!) : mix(card!, 60, bg!);
    const text: [string, string, string][] = [
      ["ink on card", ink!, card!],
      ["muted on card", muted!, card!],
      ["muted on bg (section intro)", muted!, bg!],
      ["accent-text on bg (links)", accentText!, bg!],
      ["accent-text on card (Now · age)", accentText!, card!],
      ["muted on raised (nutshell label)", muted!, raised!],
      ["ink on raised (nutshell)", ink!, raised!],
      ["muted on panel (its label)", muted!, panel],
      ["tier-1 on card (Mahadasha name)", v("tier-1"), card!],
      ["tier-2 on card", v("tier-2"), card!],
      ["tier-3 on card", v("tier-3"), card!],
      ["tier-2 pill", v("tier-2"), tiles[1]!],
      ["tier-3 pill", v("tier-3"), tiles[2]!],
    ];
    for (const [name, a, b] of text) expect(ratio(a, b), `${theme}: ${name}`).toBeGreaterThanOrEqual(4.5);
    const graphics: [string, string, string][] = [
      ["gold symbol on its tile", v("tier-1"), tiles[0]!],
      ["teal symbol on its tile", v("tier-2"), tiles[1]!],
      ["violet symbol on its tile", v("tier-3"), tiles[2]!],
      ["lit Moon on the disc", accent!, line!],
      ["running Mahadasha on the card", accent!, card!],
      ["sky dot on the card", v("tier-2"), card!],
      ["timer bar fill on its track", accent!, v("accent-soft")],
    ];
    for (const [name, a, b] of graphics) expect(ratio(a, b), `${theme}: ${name}`).toBeGreaterThanOrEqual(3);
  });
});

// Measured in the browser at 360, 390, 768, 1024, 1280 and 1440 px with each question open and on every
// slideshow frame: the page is never wider than the screen (0.9.8 PR report). Here, the rules that keep it.
describe("phones: nothing wider than a 360 px screen", () => {
  const PHONE_CONTENT = 360 - 2 * 16;
  it("no fixed or minimum width in the markup wider than a phone", () => {
    const widths = [...html.matchAll(/(?<![\w-])(?:min-)?w-\[(\d+(?:\.\d+)?)(px|rem)\]/g)].map((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1));
    const inline = [...html.matchAll(/style="[^"]*(?<![\w-])(?:min-)?width:\s*(\d+)px/g)].map((m) => Number(m[1]));
    for (const w of [...widths, ...inline]) expect(w).toBeLessThanOrEqual(PHONE_CONTENT);
  });
  it("the wide pieces only from 640 / 1024 px; the phone chart fits a card (260 ≤ 328 − 2 × 16)", () => {
    expect(css).toMatch(/\.slideshow-stage \{[^}]*width: 260px;\s*height: 260px;/);
    expect(260).toBeLessThanOrEqual(PHONE_CONTENT - 2 * 16);
    expect(css).toMatch(/@media \(width >= 40rem\) \{\s*\.slideshow-stage \{ width: 280px; height: 280px; \}/);
    expect(css).toMatch(/@media \(width >= 64rem\) \{\s*\.home-features-intro \{ font-size: 16px; white-space: nowrap; \}/);
  });
});
