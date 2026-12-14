// Step 0.9.7b.1 Phone polish (D-309, FR-HOME-09, FR-UI-19, design spec §5.6, §6.14): the current-section
// rule on phones, the solid section bar, the 12 px floor, the tile rows that stack instead of shrinking,
// the home slideshow's swipe and ‹ ›, and the sideways row of feature boxes.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { coverIndex, SECTIONS } from "./contents";
import { rowDot } from "./feature-row";
import { FRAME_COUNT, initialSlide, nextSlide, prevSlide, Slideshow, swipeStep, SWIPE_MIN_PX } from "./slideshow";
import { MIN_TEXT_PX, tileRowStackAt } from "./south-chart";
import en from "../messages/en.json";

const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const source = (p: string) => readFileSync(join(WEB, p), "utf8");

/** Sections laid out one after another from `start` (px from the screen's top), with these heights. */
const layout = (start: number, heights: readonly number[]) => {
  let top = start;
  return heights.map((h) => {
    const s = { top, bottom: top + h - 32 }; // 32 px gap + hairline after each section
    top += h;
    return s;
  });
};

describe("the current pill on phones: the section covering most of the screen (D-309)", () => {
  const BAR = 118; // the section bar's bottom (61 + 57)
  const SCREEN = 780;
  const heights = [1500, 1300, 600, 600, 600, 700, 1300, 700];

  it("the reported bug: the next section fills the screen while its heading has not reached the bar yet", () => {
    // Right now ends 200 px under the bar; Dasha periods fills the rest (462 px of 662)
    const spans = layout(BAR + 200 - 1500 - 1300, heights);
    expect(coverIndex(spans, BAR, SCREEN, false)).toBe(2);
  });

  it("scrolling slowly through the whole page: the pill is always the section with the most of the screen", () => {
    const total = heights.reduce((a, b) => a + b, 0);
    let last = -1;
    const order: number[] = [];
    for (let y = 0; y <= total - (SCREEN - BAR); y += 10) {
      const spans = layout(BAR - y, heights);
      const i = coverIndex(spans, BAR, SCREEN, false);
      // check against a direct count of every section's share of the screen
      const shares = spans.map((s, k) => {
        const end = k + 1 < spans.length ? spans[k + 1]!.top : s.bottom;
        return Math.max(0, Math.min(end, SCREEN) - Math.max(s.top, BAR));
      });
      expect(shares[i]).toBe(Math.max(...shares));
      if (i !== last) order.push(i);
      last = i;
    }
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 6, 7]); // every section once, in order, never back
  });

  it("after a tap on a pill the section's heading lands under the bar and it is current", () => {
    for (let i = 0; i < SECTIONS.length; i++) {
      const before = heights.slice(0, i).reduce((a, b) => a + b, 0);
      const spans = layout(BAR + 16 - before, heights); // jumps land 16 px under the bar
      expect(coverIndex(spans, BAR, SCREEN, false)).toBe(i);
    }
  });

  it("the end of the page: the last section, even when a longer one still covers more", () => {
    const spans = layout(BAR - 6000, heights);
    expect(coverIndex(spans, BAR, SCREEN, true)).toBe(7);
    expect(coverIndex([], BAR, SCREEN, false)).toBe(0);
  });

  it("only phones use it (the bar is shown); tablets and desktop keep the heading line (D-139)", () => {
    const src = source("app/contents-panel.tsx");
    expect(src).toContain("coverIndex(rects, bar.getBoundingClientRect().bottom, window.innerHeight, atEnd)");
    expect(src).toContain("activeIndex(rects.map((r) => r.top), readingLine(pad), atEnd)");
    expect(src).toContain('bar && bar.offsetParent !== null');
    // house-card.tsx keeps its own use of activeIndex, unchanged
    expect(source("app/house-card.tsx")).toContain("setActive(CARD_PARTS[activeIndex(tops, line, atEnd)]!);");
  });
});

describe("the section bar and the sections on phones (spec §6.14)", () => {
  const rule = (sel: string) => new RegExp(`\\n${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)![1]!;

  it("the bar is fully solid", () => {
    expect(rule(".section-bar")).toContain("background-color: var(--bg);");
    expect(rule(".section-bar")).not.toContain("color-mix");
  });

  it("the eyebrow names the section for screen readers only on phones; seen from 640 px as before", () => {
    expect(source("app/list-bits.tsx")).toContain('<p className="type-label section-eyebrow max-sm:sr-only">{eyebrow}</p>');
  });

  it("nothing under 12 px in the stylesheet or the sign strip, on any screen size", () => {
    for (const m of css.matchAll(/font-size: (\d+(?:\.\d+)?)px/g)) expect(Number(m[1])).toBeGreaterThanOrEqual(MIN_TEXT_PX);
    expect(source("app/sign-strip.tsx")).toContain("const fontPx = 12;");
    for (const dir of ["app", "components"]) {
      for (const f of ["home-features.tsx", "list-bits.tsx", "dasha-list.tsx", "birth-chart-section.tsx", "panchanga-section.tsx"]) {
        let s = "";
        try {
          s = source(`${dir}/${f}`);
        } catch {
          continue;
        }
        expect(s, f).not.toMatch(/text-\[(\d|1[01])(\.\d+)?px\]/);
      }
    }
  });

  it("slimmer Dasha rows on phones: title 18/24, dates and ages 14/20, bar 6 px", () => {
    const phone = /\/\* Phones, slimmer since 0\.9\.7b\.1[\s\S]*?@media \(width < 40rem\) \{([\s\S]*?)\n\}/.exec(css)![1]!;
    expect(phone).toContain(".maha-title { font-size: 18px; line-height: 24px; }");
    expect(phone).toContain(".maha-when { font-size: 14px; line-height: 20px;");
    expect(phone).toContain(".maha-progress .bar { height: 6px; }");
  });
});

describe("tile rows stack instead of going under 12 px (D-309)", () => {
  // Phones: the fact tiles' row = the screen less 2 × 16 px; a fact tile's non-value width is 24 px.
  const factRow = (screen: number) => screen - 32;

  it("Shatabhisha and Purva Bhadrapada: one column at 320 px, one row from 360 px", () => {
    for (const star of ["Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada"]) {
      const at = tileRowStackAt(["Leo", "Aquarius", star], 24);
      expect(factRow(320), star).toBeLessThan(at);
      expect(factRow(360), star).toBeGreaterThanOrEqual(at);
    }
  });

  it("short names never stack", () => {
    expect(factRow(320)).toBeGreaterThanOrEqual(tileRowStackAt(["Leo", "Leo", "Hasta"], 24));
  });

  it("the CSS: a flex row whose tiles take one line each below --stack-at; values never below 12 px", () => {
    expect(css).toMatch(/\.fact-tile \{\s*flex: 1 1 calc\(\(var\(--stack-at, 0px\) - 100%\) \* 999\);/);
    expect(css).toMatch(/\.house-tile \{\s*flex: 1 1 calc\(\(var\(--stack-at, 0px\) - 100%\) \* 999\);/);
    expect(css).toContain("font-size: max(12px, min(18px, calc(100cqi / var(--word-em, 1))));");
    expect(css).toContain("font-size: max(12px, min(clamp(16px, 4.4vw, 19px), calc((100cqi - 4px) / var(--word-em, 1))));");
  });
});

describe("the home slideshow: swipe and ‹ › (spec §5.6)", () => {
  it("‹ goes back a frame (from the first to the last), › forward; both restart the bar", () => {
    const s = initialSlide(false);
    expect(prevSlide(s)).toEqual({ index: FRAME_COUNT - 1, running: true, run: 1 });
    expect(nextSlide(prevSlide(s))).toEqual({ index: 0, running: true, run: 2 });
    expect(prevSlide({ index: 2, running: false, run: 5 })).toEqual({ index: 1, running: false, run: 6 }); // a stopped show stays stopped
  });

  it("a swipe: left = next, right = previous; too short or not clearly sideways = nothing", () => {
    expect(swipeStep(-80, 10)).toBe(1);
    expect(swipeStep(80, -10)).toBe(-1);
    expect(swipeStep(-(SWIPE_MIN_PX - 1), 0)).toBe(0);
    expect(swipeStep(-SWIPE_MIN_PX, 0)).toBe(1);
    expect(swipeStep(-100, 57)).toBe(1); // within 30°
    expect(swipeStep(-100, 58)).toBe(0); // steeper: the page scrolls
    expect(swipeStep(0, 0)).toBe(0);
  });

  it("the timer: a swipe back restarts the 7 s, reduced motion still never advances on its own", () => {
    const states: number[] = [];
    const show = new Slideshow(true, (s) => states.push(s.index));
    show.prev();
    show.next();
    expect(states).toEqual([3, 0]);
    expect(show.state.running).toBe(false);
    show.dispose();
  });

  it("the buttons: phones only, named Previous chart / Next chart, 44 px; the chart takes sideways swipes only", () => {
    const src = source("app/chart-slideshow.tsx");
    expect(src).toContain('aria-label={w.previous} onClick={() => show.current?.prev()}');
    expect(src).toContain('aria-label={w.next} onClick={() => show.current?.next()}');
    expect(en.home.features.previous).toBe("Previous chart");
    expect(en.home.features.next).toBe("Next chart");
    expect(css).toMatch(/\.slideshow-arrow \{\s*display: flex;[^}]*width: 44px;\s*height: 44px;/);
    expect(css).toMatch(/\.slideshow-stage \{[^}]*touch-action: pan-y;/);
    // hidden from 640 px (the base rule), so wider screens are unchanged
    expect(css).toMatch(/\.slideshow-arrow,\s*\.feature-phone-line,\s*\.feature-dots,\s*\.nutshell-phone \{\s*display: none;/);
  });
});

describe("the home feature row on phones (spec §5.6)", () => {
  it("the dot follows the box nearest the left edge, the last at the end", () => {
    const step = 246;
    expect(rowDot(0, step, 892, 5)).toBe(0);
    expect(rowDot(120, step, 892, 5)).toBe(0);
    expect(rowDot(130, step, 892, 5)).toBe(1);
    expect(rowDot(738, step, 892, 5)).toBe(3);
    expect(rowDot(892, step, 892, 5)).toBe(4);
    expect(rowDot(0, 0, 0, 5)).toBe(0);
  });

  it("slim boxes 236 px, radius 14, padding 12, snapping, to the screen's right edge; a list from 640 px laid out as before", () => {
    expect(css).toMatch(/\.feature-row-item \{\s*display: flex;\s*flex: none;\s*width: 236px;\s*scroll-snap-align: start;/);
    expect(css).toMatch(/\.feature-row \{[^}]*scroll-snap-type: x mandatory;/);
    expect(css).toMatch(/\.feature-row-wrap \{\s*min-width: 0;\s*margin-right: -16px;/);
    expect(css).toMatch(/\.feature-row \.feature-card \{[^}]*padding: 12px;\s*border-radius: 14px;/);
    expect(css).toMatch(/@media \(width >= 40rem\) \{\s*\.slideshow-row,\s*\.feature-row-wrap,\s*\.feature-row,\s*\.feature-row-item \{\s*display: contents;/);
    expect(source("app/feature-row.tsx")).toContain('<div className="feature-dots" aria-hidden="true">');
  });
});
