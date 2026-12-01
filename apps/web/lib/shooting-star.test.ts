// The shooting star (step 0.5.5.1, D-164 item 8, design spec §2): rare (every 20–40 s), about 1 s, random
// direction, start and end never in the top or bottom 10% of the screen; behind everything, just above the
// background stars; no clicks, hidden from screen readers; not rendered at all with reduced motion; paused
// while the tab is hidden; no dependency. The flight itself was checked in the browser (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShootingStar } from "../app/shooting-star";
import { band, EDGE_BAND, FLIGHT_MS, flightKeyframes, flightStyle, GAP_MAX_MS, GAP_MIN_MS, nextGap, planFlight, TAIL } from "./shooting-star";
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
  it("a random wait of 20–40 s between stars, each about 1 s", () => {
    const r = seeded(7);
    const gaps = Array.from({ length: 2000 }, () => nextGap(r));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(GAP_MIN_MS);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(GAP_MAX_MS);
    expect([GAP_MIN_MS, GAP_MAX_MS, FLIGHT_MS]).toEqual([20_000, 40_000, 1_000]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(19_000); // really random across the range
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

  it("the theme's star colour at the stars' strength (faint gold in light, the accent in dark); no hard-coded colour", () => {
    const streak = /\n\.shooting-star \{([^}]*)\}/.exec(css)![1]!;
    expect(streak).toContain("background: linear-gradient(to right, transparent, var(--star-colour));");
    expect(streak).toContain("filter: opacity(var(--star-strength));");
    expect(streak).toMatch(/height: 1\.5px;/);
    expect(streak).not.toMatch(/#[0-9a-f]{3,6}|rgb/i);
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
