// Swiping between the phone tabs of the chart page (step 0.9.7b.3, D-309, D-311, FR-UI-19, design spec
// §6.14 "0.9.7b.3 (swipe)"). Pure rules, tested in lib/tab-swipe.test.ts; the browser side is
// components/use-tab-swipe.ts, hooked up in ONE place (app/chart-page.tsx, `useTabSwipe`). Removing the
// swipe = deleting these two files, their test and that one line; the tabs (lib/phone-tabs.ts) never
// know about it.
//
// A swipe counts only when all of these hold: it starts more than EDGE_PX from the screen's left and right
// edges (the browser's own Back / Forward gesture lives there); not on something that already moves
// sideways (the pill bar, a sideways-scrolling table or strip, a form field); no card, pop-up or menu is
// open; it is clearly sideways (within MAX_ANGLE_DEG of horizontal); and it is long (a quarter of the
// width) or quick (a flick). Swipe left = the next tab, swipe right = the previous one, in the pill order;
// nothing past the first or last tab (a short rubber band, then back).

import { SECTIONS, type SectionId } from "./contents";

/** No swipe starts this close to the screen's left or right edge (iPhone Safari's Back / Forward). */
export const EDGE_PX = 24;
/** How far the finger moves before the gesture is judged sideways or not (a tap moves less). */
export const DECIDE_PX = 10;
/** Sideways means within this many degrees of horizontal. */
export const MAX_ANGLE_DEG = 30;
/** A long swipe: this share of the screen width. */
export const LONG_SHARE = 0.25;
/** A flick: at least this far … */
export const FLICK_PX = 40;
/** … within this long. */
export const FLICK_MS = 250;
/** Past the first or last tab the content follows the finger this much, never further than RUBBER_MAX_PX. */
export const RUBBER = 0.25;
export const RUBBER_MAX_PX = 56;

/** What is under the finger when it touches down, and what else is on screen. */
export type SwipeStart = {
  /** The finger's distance from the screen's left edge. */
  x: number;
  /** The screen width. */
  width: number;
  /** The touch began on the pill bar, a sideways scroller, or a form field. */
  onSideways: boolean;
  /** A card, pop-up or menu is open. */
  overlayOpen: boolean;
};

/** May a swipe begin from this touch? */
export function swipeMayStart(s: SwipeStart): boolean {
  if (s.overlayOpen || s.onSideways) return false;
  return s.x > EDGE_PX && s.x < s.width - EDGE_PX;
}

/**
 * The gesture so far: "wait" (too short to tell: could still be a tap), "sideways" (the swipe takes it
 * over) or "other" (vertical or diagonal: left to the browser for the rest of this touch).
 */
export function gestureKind(dx: number, dy: number): "wait" | "sideways" | "other" {
  if (Math.hypot(dx, dy) < DECIDE_PX) return "wait";
  const angle = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
  return angle <= MAX_ANGLE_DEG ? "sideways" : "other";
}

/** The tab a swipe in that direction leads to ("left" = next, "right" = previous), or null at the ends. */
export function swipeTarget(tab: SectionId, direction: "left" | "right"): SectionId | null {
  const i = SECTIONS.indexOf(tab);
  if (i < 0) return null;
  const j = direction === "left" ? i + 1 : i - 1;
  return j >= 0 && j < SECTIONS.length ? SECTIONS[j]! : null;
}

/**
 * Where a sideways swipe ends: the tab to show, or null (snap back: too short, too slow, or past the first
 * or last tab). `dx` is the finger's sideways travel (negative = to the left), `ms` how long it took.
 */
export function swipeResult(tab: SectionId, dx: number, ms: number, width: number): SectionId | null {
  const long = Math.abs(dx) >= width * LONG_SHARE;
  const flick = Math.abs(dx) >= FLICK_PX && ms <= FLICK_MS;
  if (!long && !flick) return null;
  return swipeTarget(tab, dx < 0 ? "left" : "right");
}

/** How far the content is drawn shifted while the finger moves: 1:1, or the rubber band at the ends. */
export function dragOffset(tab: SectionId, dx: number): number {
  if (swipeTarget(tab, dx < 0 ? "left" : "right")) return dx;
  return Math.sign(dx) * Math.min(Math.abs(dx) * RUBBER, RUBBER_MAX_PX);
}

/** CSS selectors of what already moves sideways, or takes typing: a touch starting there is never a swipe. */
export const SIDEWAYS_SELECTOR = ".section-bar, input, select, textarea, [contenteditable], [data-no-swipe]";
