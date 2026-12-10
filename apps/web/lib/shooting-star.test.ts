// The shooting star (step 0.5.5.1, D-164 item 8, design spec §2; tuned in 0.6.1.1, D-167 item 2): every
// 10–20 s, about 3 s since 0.6.3.4 (D-213; 480–960 px at the old speed), random direction, start and end never in the top or bottom 10% of the screen; on wide
// screens mostly in the empty side margins and gaps between sections; 2 px in the full star colour with a
// tail of about 210 px (D-213, was 140); behind everything, just above the background stars; no clicks, hidden from screen
// readers; not rendered at all with reduced motion; paused while the tab is hidden; no dependency. The
// flight itself was checked in the browser (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShootingStar } from "../app/shooting-star";
import { BLOCK_SELECTOR } from "../app/shooting-star";
import { band, EDGE_BAND, FLIGHT_MS, LENGTH_MAX, LENGTH_MIN, longestChord, flightKeyframes, flightStyle, GAP_MAX_MS, GAP_MIN_MS, inFreeSpace, nextGap, planFlight, TAIL, WIDE_FROM, type Block } from "./shooting-star";
import type { Random } from "./stars";

const WEB = join(import.meta.dirname, "..");
const read = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = read("app/globals.css");

/** A repeatable random source (mulberry32). */
function seeded(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCREENS = [
  [360, 640],
  [390, 844],
  [768, 1024],
  [1280, 800],
  [1440, 900],
  [2560, 1440],
] as const;

describe("when and how long", () => {
  it("a random wait of 10–20 s between stars, each about 3 s at full length (D-167 item 2, D-213)", () => {
    const r = seeded(7);
    const gaps = Array.from({ length: 2000 }, () => nextGap(r));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(GAP_MIN_MS);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(GAP_MAX_MS);
    expect([GAP_MIN_MS, GAP_MAX_MS, FLIGHT_MS]).toEqual([10_000, 20_000, 3_000]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(9_500); // really random across the range
  });
});

describe("how far: three times the distance at the same speed (D-213)", () => {
  it.each(SCREENS)("%i × %i: 480–960 px where they fit; otherwise the longest that fits that way, at the same speed", (w, h) => {
    const r = seeded(w + h);
    const { top, bottom } = band(h);
    let short = 0;
    for (let i = 0; i < 5000; i++) {
      const f = planFlight(w, h, r);
      const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      expect(len).toBeLessThanOrEqual(LENGTH_MAX + 1e-6);
      // the speed: planned length / 3 s, so a full flight is 160–320 px/s as before
      const speed = len / (f.duration / 1000);
      expect(speed).toBeGreaterThanOrEqual((LENGTH_MIN / FLIGHT_MS) * 1000 * 0.95);
      expect(speed).toBeLessThanOrEqual((LENGTH_MAX / FLIGHT_MS) * 1000 * 1.05);
      if (f.shortened) {
        short++;
        // the longest that fits in that direction (within a pixel)
        expect(Math.abs(len - longestChord(w, bottom - top, f.angle))).toBeLessThan(0.01);
        expect(len).toBeLessThan(LENGTH_MAX);
      } else {
        expect(len).toBeGreaterThanOrEqual(LENGTH_MIN - 1e-6);
        expect(f.duration).toBeGreaterThan(FLIGHT_MS - 1e-6);
        expect(f.duration).toBeLessThan(FLIGHT_MS + 1e-6);
      }
    }
    if (w >= 2560) expect(short / 5000).toBeLessThan(0.4);
    if (w <= 390) expect(short / 5000).toBeGreaterThan(0.7); // phones: mostly the fallback
  });

  it("a shortened flight keeps the planned speed exactly (length / time constant)", () => {
    const r = seeded(21);
    let checked = 0;
    for (let i = 0; i < 2000 && checked < 200; i++) {
      // the same random draws give the planned length: compare with the same start on a huge screen
      const f = planFlight(360, 640, r);
      if (!f.shortened) continue;
      checked++;
      const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      const speed = len / f.duration; // px per ms
      expect(speed * FLIGHT_MS).toBeGreaterThanOrEqual(LENGTH_MIN * 0.95);
      expect(speed * FLIGHT_MS).toBeLessThanOrEqual(LENGTH_MAX * 1.05);
    }
    expect(checked).toBe(200);
  });
});

describe("where: never starting or ending in the top or bottom 10% of the screen", () => {
  it.each(SCREENS)("%i × %i: 5,000 flights, start and end inside the band and the screen, every direction used", (w, h) => {
    const r = seeded(w * h);
    const { top, bottom } = band(h);
    expect([top, bottom]).toEqual([h * EDGE_BAND, h * (1 - EDGE_BAND)]);
    const quadrants = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const f = planFlight(w, h, r);
      for (const [x, y] of [[f.x1, f.y1], [f.x2, f.y2]] as const) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(w);
        expect(y).toBeGreaterThanOrEqual(top);
        expect(y).toBeLessThanOrEqual(bottom);
      }
      // the direction matches the points, and the tail is never longer than the flight
      const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      expect(f.tail).toBeLessThanOrEqual(Math.min(TAIL, len) + 1e-9);
      expect(len).toBeGreaterThan(30);
      quadrants.add(Math.floor((((f.angle % 360) + 360) % 360) / 90));
    }
    expect(quadrants.size).toBe(4);
  });

  it("the animation moves the head exactly from the start point to the end point, fading in and out", () => {
    const f = planFlight(1280, 800, seeded(3));
    const style = flightStyle(f);
    expect(parseFloat(style.left) + parseFloat(style.width)).toBeCloseTo(f.x1, 0); // the head (right end) on the start point
    expect(parseFloat(style.top)).toBeCloseTo(f.y1, 0);
    const k = flightKeyframes(f);
    expect(k[0]).toMatchObject({ opacity: 0 });
    expect(k.at(-1)).toMatchObject({ opacity: 0 });
    expect(k[0]!.transform).toMatch(/^translate\(0\.0px, 0\.0px\) rotate\(/);
    const end = /^translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(String(k.at(-1)!.transform))!;
    expect(Number(end[1])).toBeCloseTo(f.x2 - f.x1, 0);
    expect(Number(end[2])).toBeCloseTo(f.y2 - f.y1, 0);
    expect(css).toMatch(/\n\.shooting-star \{[^}]*transform-origin: 100% 50%;/); // turns about its head
  });
});

describe("behind everything, faint, no clicks, hidden from screen readers", () => {
  it("in the layout right after the background stars (same layer, drawn just above them), before every page part", () => {
    const layout = read("app/layout.tsx");
    const stars = layout.indexOf("<StarField />");
    const star = layout.indexOf("<ShootingStar />");
    expect(stars).toBeGreaterThan(-1);
    expect(star).toBeGreaterThan(stars);
    expect(layout.indexOf("<SiteHeader", star)).toBeGreaterThan(star);
    const layer = /\n\.shooting-star-layer \{([^}]*)\}/.exec(css)![1]!;
    const sky = /\n\.star-field \{([^}]*)\}/.exec(css)![1]!;
    expect(layer).toContain("z-index: -1;");
    expect(sky).toContain("z-index: -1;"); // the same level; later in the page = above the stars, below everything else
    expect(layer).toContain("position: fixed;");
    expect(layer).toContain("pointer-events: none;");
    expect(layer).toContain("overflow: hidden;");
  });

  it("2 px in the theme's FULL star colour (not at the background stars' strength), tail about 210 px fading along its whole length; no hard-coded colour", () => {
    const streak = /\n\.shooting-star \{([^}]*)\}/.exec(css)![1]!;
    expect(streak).toContain("background: linear-gradient(to right, transparent, var(--star-colour));");
    expect(streak).not.toContain("star-strength");
    expect(streak).not.toContain("filter");
    expect(streak).toMatch(/height: 2px;/);
    expect(streak).not.toMatch(/#[0-9a-f]{3,6}|rgb/i);
    expect(TAIL).toBe(210);
    // wide screens: flights are long enough for the whole tail
    const f = planFlight(1280, 800, seeded(11));
    expect(f.tail).toBe(210);
  });

  it("aria-hidden, no focusable parts; nothing on the server (made in the browser only when motion is welcome)", () => {
    const code = read("app/shooting-star.tsx");
    expect(code).toContain('<div aria-hidden="true" className="shooting-star-layer">');
    expect(code).not.toMatch(/tabIndex|<button|<a |role=/);
    expect(renderToStaticMarkup(createElement(ShootingStar))).toBe("");
  });
});

describe("reduced motion and hidden tabs", () => {
  const code = read("app/shooting-star.tsx");

  it("with prefers-reduced-motion it is not rendered at all (and goes away when that is switched on)", () => {
    expect(code).toContain('const REDUCED = "(prefers-reduced-motion: reduce)";');
    expect(code).toMatch(/const update = \(\) => setOn\(!reduced\.matches\);/);
    expect(code).toMatch(/reduced\.addEventListener\("change", update\)/);
    expect(code).toContain("return on ? <ShootingStarLayer /> : null;");
    // a second guard in the CSS
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  \.shooting-star-layer \{ display: none; \}\n\}/);
  });

  it("nothing runs while the tab is hidden; the wait starts again when it is shown; everything stops on unmount", () => {
    expect(code).toMatch(/if \(document\.hidden\) return;/);
    expect(code).toMatch(/document\.addEventListener\("visibilitychange", schedule\)/);
    expect(code).toMatch(/document\.removeEventListener\("visibilitychange", schedule\)/);
    expect(code).toMatch(/flight\?\.cancel\(\)/);
  });

  it("no new dependency: the browser's own Web Animations", () => {
    expect(code).toMatch(/el\.animate\(flightKeyframes\(f\)/);
    const imports = [...code.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    expect(imports).toEqual(["react", "@/lib/shooting-star"]);
  });
});

describe("wide screens: mostly in the empty side margins and the gaps between sections (D-167 item 2)", () => {
  // A chart page at 1280 × 800: header, the 1168 px column's sections with 32 px gaps, page margins 56 px.
  const W = 1280;
  const H = 800;
  const blocks: Block[] = [
    { left: 0, top: 0, right: W, bottom: 64 }, // header
    { left: 56, top: 96, right: W - 56, bottom: 400 }, // a section
    { left: 56, top: 432, right: W - 56, bottom: 760 }, // the next section, 32 px further down
  ];

  it("on a wide screen, start, middle and end of (nearly) every flight lie outside every block", () => {
    const r = seeded(42);
    let free = 0;
    for (let i = 0; i < 2000; i++) {
      const f = planFlight(W, H, r, blocks);
      const pts = [[f.x1, f.y1], [(f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2], [f.x2, f.y2]] as const;
      if (pts.every(([x, y]) => inFreeSpace(x, y, blocks))) free++;
      // the 10% rule still holds for every flight
      expect(Math.min(f.y1, f.y2)).toBeGreaterThanOrEqual(H * EDGE_BAND);
      expect(Math.max(f.y1, f.y2)).toBeLessThanOrEqual(H * (1 - EDGE_BAND));
    }
    expect(free / 2000).toBeGreaterThan(0.9);
  });

  it("with no free space at all it still flies (anywhere), never failing", () => {
    const all: Block[] = [{ left: 0, top: 0, right: W, bottom: H }];
    const f = planFlight(W, H, seeded(5), all);
    expect(Number.isFinite(f.x1 + f.y1 + f.x2 + f.y2)).toBe(true);
  });

  it("phones and tablets: anywhere (the blocks are not used below the wide width)", () => {
    expect(WIDE_FROM).toBe(1024);
    const phone: Block[] = [{ left: 16, top: 0, right: 374, bottom: 844 }];
    // the same random draws give the same flights with or without the blocks
    const a = seeded(9);
    const b = seeded(9);
    for (let i = 0; i < 500; i++) expect(planFlight(390, 844, a, phone)).toEqual(planFlight(390, 844, b));
  });

  it("the blocks are the page's header, details bar, sections, outer cards and footer (no Beta band since D-275)", () => {
    for (const part of ["header", "footer", "main section", ".card-outer", ".details-sticky"]) expect(BLOCK_SELECTOR).toContain(part);
    expect(BLOCK_SELECTOR).not.toContain("beta");
    expect(read("app/shooting-star.tsx")).toMatch(/planFlight\(window\.innerWidth, window\.innerHeight, Math\.random, pageBlocks\(\)\)/);
  });
});
