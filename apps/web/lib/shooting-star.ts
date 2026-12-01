// The shooting star (step 0.5.5.1, D-164 item 8, design spec §2; the one decorative exception to "nothing
// loops", FR-UI-12). Pure planning, tested in shooting-star.test.ts; drawn by app/shooting-star.tsx.
// - About once every 20–40 s (a random wait each time), about 1 s long, in a random direction.
// - Its start and end points lie anywhere in the viewport except the top and bottom 10%.
// - Faint gold (the theme's star colour), behind everything, just above the background stars.

import type { Random } from "./stars";

/** Wait between two stars: 20–40 s, random each time. */
export const GAP_MIN_MS = 20_000;
export const GAP_MAX_MS = 40_000;
/** One flight: about 1 s. */
export const FLIGHT_MS = 1_000;
/** The top and bottom bands (each 10% of the viewport's height) where a star never starts or ends. */
export const EDGE_BAND = 0.1;
/** How far a star travels, px (shorter on small screens, see flightLength). */
export const LENGTH_MIN = 160;
export const LENGTH_MAX = 320;
/** The visible streak behind the head, px (never longer than the flight). */
export const TAIL = 90;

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

/** A random flight inside the viewport, start and end outside the top and bottom 10%. */
export function planFlight(width: number, height: number, random: Random): Flight {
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
