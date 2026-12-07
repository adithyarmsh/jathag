// Twinkling background stars (step 0.6.3.4, D-213, spec §1.6): the queue (every star on screen once
// before any repeats, a different order each load), the timing (one start about every 0.2 s since D-216,
// about 10 glowing at once, never a star twice at once), the look (2× size and brightness, capped at 1) and the guards (nothing with reduced motion or
// a hidden tab). The twinkle itself was watched in the browser (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { starsInRect, type Random, type Star } from "./stars";
import {
  inView,
  runTwinkles,
  shuffled,
  starsInView,
  TWINKLE_EVERY_MS,
  TWINKLE_GROW,
  TWINKLE_MS,
  TwinkleQueue,
  twinkleKeyframes,
  viewMovedALot,
  type View,
} from "./twinkle";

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

const stars: Star[] = starsInRect(0, 0, 1280, 4000, seeded(1));
const screen: View = { left: 0, top: 0, width: 1280, height: 800 };

describe("the queue", () => {
  it("every star on the screen twinkles once before any repeats, and none off the screen", () => {
    const q = new TwinkleQueue(seeded(2));
    const onScreen = starsInView(stars, screen);
    expect(onScreen.length).toBeGreaterThan(300); // 38 per 320 × 320 px
    const firstRound = Array.from({ length: onScreen.length }, () => q.next(stars, screen)!);
    expect(new Set(firstRound).size).toBe(onScreen.length);
    expect([...firstRound].sort((a, b) => a - b)).toEqual(onScreen);
    // then a new round in a new order
    const secondRound = Array.from({ length: onScreen.length }, () => q.next(stars, screen)!);
    expect(new Set(secondRound).size).toBe(onScreen.length);
    expect(secondRound).not.toEqual(firstRound);
  });

  it("a different order on every load", () => {
    const a = Array.from({ length: 20 }, ((q) => () => q.next(stars, screen))(new TwinkleQueue(seeded(3))));
    const b = Array.from({ length: 20 }, ((q) => () => q.next(stars, screen))(new TwinkleQueue(seeded(4))));
    expect(a).not.toEqual(b);
  });

  it("after a big scroll the queue is made again from the stars now in view; small scrolls only skip stars that left", () => {
    const q = new TwinkleQueue(seeded(5));
    q.next(stars, screen);
    const nudged = { ...screen, top: 100 };
    expect(viewMovedALot(screen, nudged)).toBe(false);
    for (let k = 0; k < 50; k++) expect(inView(stars[q.next(stars, nudged)!]!, nudged)).toBe(true);
    const far = { ...screen, top: 2400 };
    expect(viewMovedALot(nudged, far)).toBe(true);
    const seen = new Set<number>();
    const inFar = starsInView(stars, far);
    for (let k = 0; k < inFar.length; k++) seen.add(q.next(stars, far)!);
    expect([...seen].sort((a, b) => a - b)).toEqual(inFar);
  });

  it("a star still glowing is skipped; no star on screen gives nothing", () => {
    const q = new TwinkleQueue(seeded(6));
    const i = q.next(stars, screen, () => false)!;
    const q2 = new TwinkleQueue(seeded(6));
    expect(q2.next(stars, screen, (j) => j === i)).not.toBe(i);
    expect(new TwinkleQueue(seeded(7)).next([], screen)).toBeNull();
  });

  it("the shuffle keeps every item", () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const s = shuffled(items, seeded(8));
    expect([...s].sort((a, b) => a - b)).toEqual(items);
    expect(s).not.toEqual(items);
  });
});

describe("the look", () => {
  it("about 2× size and brightness over about 1 s and back over about 1 s, from the star's own centre, ease-in-out", () => {
    expect([TWINKLE_GROW, TWINKLE_MS]).toEqual([2, 2_000]);
    const s: Star = { x: 100, y: 50, size: 4, opacity: 0.8 };
    const k = twinkleKeyframes(s, 0.38);
    expect(k).toHaveLength(3);
    expect(k[0]).toMatchObject({ transform: "translate(100.0px, 50.0px) scale(2.000)", easing: "ease-in-out" });
    expect(k[1]).toMatchObject({ transform: "translate(100.0px, 50.0px) scale(4.000)", offset: 0.5, easing: "ease-in-out" });
    expect(k[2]!.transform).toBe(k[0]!.transform);
    expect(k[0]!.opacity).toBeCloseTo(0.304, 3);
    expect(k[1]!.opacity).toBeCloseTo(0.608, 3);
    // the effective opacity is capped at 1
    expect(twinkleKeyframes({ ...s, opacity: 1 }, 0.6)[1]!.opacity).toBe(1);
  });
});

describe("the timing and the guards", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const run = (over: Partial<Parameters<typeof runTwinkles>[0]> = {}) => {
    const started: number[] = [];
    const glowing = new Map<number, number>(); // star → end time
    const runner = runTwinkles({
      random: seeded(9),
      reduced: () => false,
      hidden: () => false,
      view: () => screen,
      stars: () => stars,
      busy: (i) => (glowing.get(i) ?? 0) > Date.now(),
      start: (i) => {
        started.push(i);
        glowing.set(i, Date.now() + TWINKLE_MS);
      },
      ...over,
    });
    return { started, glowing, runner };
  };

  it("one new twinkle about every 0.2 s (D-216: three times the 0.6 s of D-213), so about 10 glow at once", () => {
    expect(TWINKLE_EVERY_MS).toBe(200);
    const { started, glowing } = run();
    let most = 0;
    for (let t = 0; t < 150; t++) {
      vi.advanceTimersByTime(TWINKLE_EVERY_MS);
      most = Math.max(most, [...glowing.values()].filter((end) => end > Date.now()).length);
    }
    expect(started).toHaveLength(150); // 30 s
    expect(most).toBeGreaterThanOrEqual(9);
    expect(most).toBeLessThanOrEqual(11);
  });

  it("never the same star twice at once, even with very few stars on screen (the queue comes round faster)", () => {
    const few = stars.slice(0, 4);
    const tiny: View = { left: 0, top: 0, width: 1280, height: 4000 };
    const glowingNow = new Map<number, number>();
    const started: number[] = [];
    runTwinkles({
      random: seeded(10),
      reduced: () => false,
      hidden: () => false,
      view: () => tiny,
      stars: () => few,
      busy: (i) => (glowingNow.get(i) ?? 0) > Date.now(),
      start: (i) => {
        expect((glowingNow.get(i) ?? 0) > Date.now()).toBe(false);
        started.push(i);
        glowingNow.set(i, Date.now() + TWINKLE_MS);
      },
    });
    vi.advanceTimersByTime(20_000);
    // 4 stars, each 2 s: at most 4 glow at once, so some ticks start nothing
    expect(started.length).toBeGreaterThan(30);
    expect(started.length).toBeLessThan(100);
    expect(new Set(started)).toEqual(new Set([0, 1, 2, 3]));
  });

  it("nothing at all is scheduled with reduced motion", () => {
    const { started } = run({ reduced: () => true });
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(started).toHaveLength(0);
  });

  it("nothing while the tab is hidden; it starts again when shown; stop clears the timer", () => {
    let hidden = true;
    const { started, runner } = run({ hidden: () => hidden });
    vi.advanceTimersByTime(10_000);
    expect(started).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
    hidden = false;
    runner.wake();
    vi.advanceTimersByTime(TWINKLE_EVERY_MS * 5);
    expect(started).toHaveLength(5);
    runner.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the star layer", () => {
  const code = readFileSync(join(import.meta.dirname, "..", "app/star-field.tsx"), "utf8");
  it("Web Animations on the stars themselves, transform and opacity only; paused while hidden; cancelled with reduced motion", () => {
    expect(code).toMatch(/el\.animate\(twinkleKeyframes\(star, strength\), \{ duration: TWINKLE_MS \}\)/);
    expect(code).toContain('const REDUCED = "(prefers-reduced-motion: reduce)";');
    expect(code).toMatch(/if \(reduced\.matches\) a\.cancel\(\);\s+else if \(document\.hidden\) a\.pause\(\);/);
    expect(code).toMatch(/document\.addEventListener\("visibilitychange", change\)/);
    expect(code).not.toMatch(/requestAnimationFrame|setState\(.*twinkle/i);
  });
});
