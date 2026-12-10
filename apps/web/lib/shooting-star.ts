// The shooting star (step 0.5.5.1, D-164 item 8, design spec §2; the one decorative exception to "nothing
// loops", FR-UI-12; tuned in step 0.6.1.1, D-167 item 2). Pure planning, tested in shooting-star.test.ts;
// drawn by app/shooting-star.tsx.
// - About once every 10–20 s (a random wait each time), in a random direction; since 0.6.3.4 (D-213) about
//   3 s and 480–960 px (three times the distance at the same speed); where that does not fit (phones,
//   short windows), the longest flight that fits in that direction, in less time, at the same speed.
// - Its start and end points lie anywhere in the viewport except the top and bottom 10%.
// - On wide screens (from 1024 px) it prefers the empty side margins and the gaps between sections: the
//   page's blocks (header, sections, cards, footer) are passed in as rectangles, and a flight whose start,
//   middle and end all lie outside them is chosen when one can be found; otherwise any flight (so it stays
//   "mostly", and never fails). Phones: anywhere.
// - 2 px, the theme's full star colour, a tail of about 210 px (D-213, was 140) fading from the full colour
//   at the head to nothing at its end; behind everything, just above the background stars.

import type { Random } from "./stars";

/** Wait between two stars: 10–20 s, random each time (D-167 item 2). */
export const GAP_MIN_MS = 10_000;
export const GAP_MAX_MS = 20_000;
/** One flight of the planned length: about 3 s (D-213: three times the distance at the same speed; was 1 s). */
export const FLIGHT_MS = 3_000;
/** The top and bottom bands (each 10% of the viewport's height) where a star never starts or ends. */
export const EDGE_BAND = 0.1;
/** How far a star travels, px (D-213: 480–960, was 160–320; shorter only where that does not fit). */
export const LENGTH_MIN = 480;
export const LENGTH_MAX = 960;
/** The visible streak behind the head, px (never longer than the flight; D-213: about 210 px, was 140). */
export const TAIL = 210;
/** From this width the star prefers the empty margins and gaps (D-167 item 2: "wide screens"). */
export const WIDE_FROM = 1024;
/** Tries at a flight in empty space before any flight is taken. */
const FREE_TRIES = 1000; // 400 before D-213; longer flights find free space less often

/** A block of the page the star should rather not cross, px in the viewport. */
export interface Block {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The attribute that takes a part of the page off the avoid list (D-269 item 4): the home page's hero
 * (and everything inside it) is not a block, so a flight may pass behind its text. Every other block stays.
 */
export const STAR_THROUGH = "data-star-through";

/** The blocks the planner gets: every page block on the screen except those inside a STAR_THROUGH part. */
export function blocksFrom(items: readonly { rect: Block; starThrough: boolean }[]): Block[] {
  return items.filter((i) => !i.starThrough).map((i) => i.rect);
}

/** True when the point is outside every block. */
export function inFreeSpace(x: number, y: number, blocks: readonly Block[]): boolean {
  return !blocks.some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);
}

export interface Flight {
  /** Start and end of the head, px from the viewport's top-left corner. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Direction of travel, degrees (0 = to the right, 90 = down). */
  angle: number;
  /** The streak's length, px. */
  tail: number;
  /** How long it flies, ms: 3 s for the planned length, less when a shorter flight had to do (same speed). */
  duration: number;
  /** True when the planned length did not fit and the longest flight that fits that way was taken. */
  shortened: boolean;
}

/** The wait before the next star, ms. */
export function nextGap(random: Random): number {
  return GAP_MIN_MS + random() * (GAP_MAX_MS - GAP_MIN_MS);
}

/** The allowed band for start and end points: [top, bottom] in px. */
export function band(height: number): { top: number; bottom: number } {
  return { top: height * EDGE_BAND, bottom: height * (1 - EDGE_BAND) };
}

/**
 * A random flight inside the viewport, start and end outside the top and bottom 10%. On wide screens with
 * `blocks`, a flight whose start, middle and end are all in free space is preferred.
 */
export function planFlight(width: number, height: number, random: Random, blocks: readonly Block[] = []): Flight {
  if (width >= WIDE_FROM && blocks.length) {
    for (let i = 0; i < FREE_TRIES; i++) {
      const f = anyFlight(width, height, random);
      if ([[f.x1, f.y1], [(f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2], [f.x2, f.y2]].every(([x, y]) => inFreeSpace(x!, y!, blocks))) return f;
    }
  }
  return anyFlight(width, height, random);
}

/** The longest straight flight in direction `angle` inside a box of width × span: its chord that way. */
export function longestChord(width: number, span: number, angle: number): number {
  const rad = (angle * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  return Math.min(c > 1e-9 ? width / c : Infinity, s > 1e-9 ? span / s : Infinity);
}

/**
 * A random direction and a planned length of 480–960 px (D-213). When the allowed band has no room for
 * that length in that direction (phones, short windows), the flight is the longest that fits in that
 * direction and its time is cut to match, so the speed stays the same.
 */
function anyFlight(width: number, height: number, random: Random): Flight {
  const { top, bottom } = band(height);
  const span = bottom - top;
  const planned = LENGTH_MIN + random() * (LENGTH_MAX - LENGTH_MIN);
  const angle = random() * 360;
  const rad = (angle * Math.PI) / 180;
  // a hair under the chord, so rounding never puts an end point outside the screen or the band
  const length = Math.min(planned, longestChord(width, span, angle) * (1 - 1e-9));
  const dx = Math.cos(rad) * length;
  const dy = Math.sin(rad) * length;
  // a start from which the whole flight stays inside, uniform over every such start
  const x1 = (dx >= 0 ? 0 : -dx) + random() * Math.max(0, width - Math.abs(dx));
  const y1 = top + (dy >= 0 ? 0 : -dy) + random() * Math.max(0, span - Math.abs(dy));
  return {
    x1,
    y1,
    x2: x1 + dx,
    y2: y1 + dy,
    angle,
    tail: Math.min(TAIL, length),
    duration: (FLIGHT_MS * length) / planned,
    shortened: length < planned,
  };
}

/** The streak's place before it moves: its head (right end) on the start point, turned to the direction. */
export function flightStyle(f: Flight): { left: string; top: string; width: string } {
  return { left: `${(f.x1 - f.tail).toFixed(1)}px`, top: `${f.y1.toFixed(1)}px`, width: `${f.tail.toFixed(1)}px` };
}

/** The flight as Web Animations keyframes: the head moves from start to end; fades in, then out. */
export function flightKeyframes(f: Flight): Keyframe[] {
  const turn = `rotate(${f.angle.toFixed(1)}deg)`;
  const at = (t: number) => `translate(${((f.x2 - f.x1) * t).toFixed(1)}px, ${((f.y2 - f.y1) * t).toFixed(1)}px) ${turn}`;
  return [
    { transform: at(0), opacity: 0 },
    { transform: at(0.2), opacity: 1, offset: 0.2 },
    { transform: at(0.7), opacity: 1, offset: 0.7 },
    { transform: at(1), opacity: 0 },
  ];
}
