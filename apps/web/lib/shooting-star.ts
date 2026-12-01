// The shooting star (step 0.5.5.1, D-164 item 8, design spec §2; the one decorative exception to "nothing
// loops", FR-UI-12; tuned in step 0.6.1.1, D-167 item 2). Pure planning, tested in shooting-star.test.ts;
// drawn by app/shooting-star.tsx.
// - About once every 10–20 s (a random wait each time), about 1 s long, in a random direction.
// - Its start and end points lie anywhere in the viewport except the top and bottom 10%.
// - On wide screens (from 1024 px) it prefers the empty side margins and the gaps between sections: the
//   page's blocks (header, sections, cards, footer) are passed in as rectangles, and a flight whose start,
//   middle and end all lie outside them is chosen when one can be found; otherwise any flight (so it stays
//   "mostly", and never fails). Phones: anywhere.
// - 2 px, the theme's full star colour, a tail of about 140 px; behind everything, just above the
//   background stars.

import type { Random } from "./stars";

/** Wait between two stars: 10–20 s, random each time (D-167 item 2). */
export const GAP_MIN_MS = 10_000;
export const GAP_MAX_MS = 20_000;
/** One flight: about 1 s. */
export const FLIGHT_MS = 1_000;
/** The top and bottom bands (each 10% of the viewport's height) where a star never starts or ends. */
export const EDGE_BAND = 0.1;
/** How far a star travels, px (shorter on small screens, see flightLength). */
export const LENGTH_MIN = 160;
export const LENGTH_MAX = 320;
/** The visible streak behind the head, px (never longer than the flight; D-167 item 2: about 140 px). */
export const TAIL = 140;
/** From this width the star prefers the empty margins and gaps (D-167 item 2: "wide screens"). */
export const WIDE_FROM = 1024;
/** Tries at a flight in empty space before any flight is taken. */
const FREE_TRIES = 400;

/** A block of the page the star should rather not cross, px in the viewport. */
export interface Block {
  left: number;
  top: number;
  right: number;
  bottom: number;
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

function anyFlight(width: number, height: number, random: Random): Flight {
  const { top, bottom } = band(height);
  // Small screens get shorter flights (a phone is about 360 px wide), never more than half the width.
  const scale = Math.min(1, width / 900);
  const min = Math.max(40, LENGTH_MIN * scale);
  const max = Math.max(min, Math.min(LENGTH_MAX * scale, width / 2));
  for (let i = 0; i < 60; i++) {
    const x1 = random() * width;
    const y1 = top + random() * (bottom - top);
    const angle = random() * 360;
    const length = min + random() * (max - min);
    const rad = (angle * Math.PI) / 180;
    const x2 = x1 + Math.cos(rad) * length;
    const y2 = y1 + Math.sin(rad) * length;
    if (x2 >= 0 && x2 <= width && y2 >= top && y2 <= bottom) return { x1, y1, x2, y2, angle, tail: Math.min(TAIL, length) };
  }
  // Nearly impossible after 60 tries; a level flight through the middle keeps every rule.
  const length = Math.min(max, width / 2);
  return { x1: (width - length) / 2, y1: height / 2, x2: (width + length) / 2, y2: height / 2, angle: 0, tail: Math.min(TAIL, length) };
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
