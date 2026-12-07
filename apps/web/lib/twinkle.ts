// Twinkling background stars (step 0.6.3.4, D-213; three times as many since 0.6.3.4.A, D-216; design spec §1.6; the second decorative exception to
// "nothing loops", FR-UI-10, FR-UI-12). Pure planning, tested in twinkle.test.ts; wired to the star layer
// by app/star-field.tsx.
// - A few stars at a time grow to about 2× their size and 2× their brightness (the effective opacity
//   capped at 1) over about 1 s and back over about 1 s, ease-in-out, from their own centre.
// - A new twinkle starts about every 0.2 s, so about 10 glow at once (2 s ÷ 0.2 s; 0.6.3.4.A, D-216:
//   three times the first version's one every 0.6 s). A star still glowing is never started again; with
//   very few stars on screen the queue simply comes round faster.
// - Only stars on the screen, taken from a shuffled queue: every star on the screen twinkles once before
//   any repeats; the queue is made again from the stars in view when it runs out or the view has moved a
//   lot. A different order on every load (Math.random in the browser).
// - Nothing at all with reduced motion; nothing while the tab is hidden.

import type { Random, Star } from "./stars";

/** A new twinkle about every 0.2 s (D-216; was 0.6 s). */
export const TWINKLE_EVERY_MS = 200;
/** One twinkle: about 1 s up and about 1 s back. */
export const TWINKLE_MS = 2_000;
/** Size and brightness at the peak, × the star's own. */
export const TWINKLE_GROW = 2;
export const TWINKLE_EASING = "ease-in-out";

/** The part of the page on the screen, px in page coordinates (the star layer's own). */
export interface View {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function inView(s: Star, v: View): boolean {
  return s.x >= v.left && s.x <= v.left + v.width && s.y >= v.top && s.y <= v.top + v.height;
}

/** The indexes of the stars on the screen, in page order. */
export function starsInView(stars: readonly Star[], v: View): number[] {
  const out: number[] = [];
  stars.forEach((s, i) => {
    if (inView(s, v)) out.push(i);
  });
  return out;
}

/** A shuffled copy (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** True when the view has moved or changed size by more than a third of the screen. */
export function viewMovedALot(a: View, b: View): boolean {
  return (
    Math.abs(a.left - b.left) > a.width / 3 ||
    Math.abs(a.top - b.top) > a.height / 3 ||
    Math.abs(a.width - b.width) > a.width / 3 ||
    Math.abs(a.height - b.height) > a.height / 3
  );
}

/** Which star twinkles next: a shuffled queue of the stars on screen, every one once before any repeats. */
export class TwinkleQueue {
  private queue: number[] = [];
  private view: View | undefined;

  constructor(private readonly random: Random) {}

  /** The next star's index, or null when no star is on the screen. `busy` stars (still glowing) are skipped. */
  next(stars: readonly Star[], view: View, busy: (i: number) => boolean = () => false): number | null {
    if (!this.view || viewMovedALot(this.view, view)) this.refill(stars, view);
    for (let round = 0; round < 2; round++) {
      while (this.queue.length) {
        const i = this.queue.pop()!;
        const s = stars[i];
        if (s && inView(s, view) && !busy(i)) return i;
      }
      this.refill(stars, view); // ran out: every star on screen has had its turn
    }
    return null;
  }

  private refill(stars: readonly Star[], view: View) {
    this.queue = shuffled(starsInView(stars, view), this.random);
    this.view = view;
  }
}

/** The star's own transform: centred on its point, tips at ± size / 2 (the path's tips are at ±1). */
function placed(s: Star, grow: number): string {
  return `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) scale(${((s.size / 2) * grow).toFixed(3)})`;
}

/** The star's resting opacity: its own brightness × the theme's strength (--star-strength). */
export function restingOpacity(s: Star, strength: number): number {
  return Math.min(1, s.opacity * strength);
}

/** One twinkle as Web Animations keyframes: up to 2× size and brightness (capped at 1) and back. */
export function twinkleKeyframes(s: Star, strength: number): Keyframe[] {
  const rest = restingOpacity(s, strength);
  const peak = Math.min(1, rest * TWINKLE_GROW);
  return [
    { transform: placed(s, 1), opacity: rest, easing: TWINKLE_EASING },
    { transform: placed(s, TWINKLE_GROW), opacity: peak, easing: TWINKLE_EASING, offset: 0.5 },
    { transform: placed(s, 1), opacity: rest },
  ];
}

export interface TwinkleRunner {
  /** Call when the tab is shown or hidden, or the reduced-motion setting changes. */
  wake(): void;
  stop(): void;
}

/**
 * The timer: one twinkle about every 0.2 s while motion is welcome and the tab is shown; nothing is
 * scheduled at all otherwise. `start(i)` draws star i's twinkle.
 */
export function runTwinkles(o: {
  random: Random;
  reduced: () => boolean;
  hidden: () => boolean;
  view: () => View;
  stars: () => readonly Star[];
  busy: (i: number) => boolean;
  start: (i: number) => void;
}): TwinkleRunner {
  const queue = new TwinkleQueue(o.random);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const tick = () => {
    timer = undefined;
    if (o.reduced() || o.hidden()) return;
    const i = queue.next(o.stars(), o.view(), o.busy);
    if (i !== null) o.start(i);
    timer = setTimeout(tick, TWINKLE_EVERY_MS);
  };
  const wake = () => {
    clear();
    if (o.reduced() || o.hidden()) return;
    timer = setTimeout(tick, TWINKLE_EVERY_MS);
  };
  wake();
  return { wake, stop: clear };
}
