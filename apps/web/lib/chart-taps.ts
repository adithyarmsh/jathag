// The boxes of the drawn chart (step 0.5.3, D-151; since 0.5.4 every box opens its house card, D-154,
// spec §7.4), the pure part:
// - which box a point of the 400 × 400 drawing is in (South: a sign box; North: a house), the centre
//   and the outside count as no box;
// - which HOUSE a box is for this chart (South boxes are fixed signs, so the house depends on the chart's
//   own Lagna, D1 or D9; North boxes are fixed houses);
// - a box's outline as a rectangle in drawing units (where the house card grows from).
// The component is app/chart-boxes.tsx; tested in chart-taps.test.ts.

import type { ChartResponse } from "@jathag/api";
import { houseFromLagna, signIn, signOfHouse, type ChartKind, type ChartStyleName } from "./drawn-chart";
import { insideHouse, NORTH_HOUSES } from "./north-chart";
import { CELL, SIGN_CELLS } from "./south-chart";

export const DRAWING = 400;

/** A box of one drawing: its sign (South) or house (North) number. */
export interface TapBox {
  style: ChartStyleName;
  /** South: the sign 1–12; North: the house 1–12. */
  id: number;
}

/** The box under a point (drawing units), or null (centre, outside). */
export function boxAt(style: ChartStyleName, x: number, y: number): TapBox | null {
  if (!(x >= 0 && x < DRAWING && y >= 0 && y < DRAWING)) return null;
  if (style === "south") {
    const col = Math.floor(x / CELL);
    const row = Math.floor(y / CELL);
    for (const [sign, [c, r]] of Object.entries(SIGN_CELLS)) if (c === col && r === row) return { style, id: Number(sign) };
    return null; // the centre
  }
  for (let house = 1; house <= 12; house++) if (insideHouse(house, x, y)) return { style, id: house };
  return null;
}

/** The house (1–12, from this chart's Lagna) a box stands for. */
export function houseOfBox(chart: ChartResponse["chart"], kind: ChartKind, box: TapBox): number {
  return box.style === "north" ? box.id : houseFromLagna(box.id, signIn(chart, "La", kind));
}

/** The box that shows a house of this chart. */
export function boxOfHouse(chart: ChartResponse["chart"], kind: ChartKind, style: ChartStyleName, house: number): TapBox {
  return { style, id: style === "north" ? house : signOfHouse(house, signIn(chart, "La", kind)) };
}

/** The house under a point of the drawing, or null. */
export function houseAt(chart: ChartResponse["chart"], kind: ChartKind, style: ChartStyleName, x: number, y: number): number | null {
  const box = boxAt(style, x, y);
  return box ? houseOfBox(chart, kind, box) : null;
}

/** The box's bounding rectangle in drawing units. */
export function boxRect(box: TapBox): { x: number; y: number; width: number; height: number } {
  if (box.style === "south") {
    const [c, r] = SIGN_CELLS[box.id]!;
    return { x: c * CELL, y: r * CELL, width: CELL, height: CELL };
  }
  const pts = NORTH_HOUSES[box.id]!.polygon;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

// ---- The hover / focus lift on the chart's edge (step 0.5.5.1, D-164 item 7, spec §7.4)
// A lifted box is scaled ×1.03 about its own centre (`.chart-box-lift`: transform-box fill-box, origin
// centre) and outlined with a stroke that keeps its screen width (2 px, 3 px with keyboard focus). A box
// on the chart's edge therefore reaches a little past the drawing; the drawing lets it paint there
// (`.drawn-chart { overflow: visible }`) instead of cutting the outline off.

/** The lift's scale (globals.css `@keyframes chart-box-lift`). */
export const LIFT_SCALE = 1.03;
/** The widest outline stroke in screen px (the focus ring, `.chart-box-lift[data-focus]`). */
export const OUTLINE_STROKE_PX = 3;
/** The most any lifted outline reaches past the drawing's edge, in screen px, at the largest chart (520 px): a North diamond (200 units wide, ×1.03 = 3 units each side) + half the 3 px focus stroke = 5.4 px. */
export const OUTLINE_REACH_PX = 5.5;

/** A lifted box's outer bounds in drawing units (the scaled box, before the stroke). */
export function liftedRect(box: TapBox): { x: number; y: number; width: number; height: number } {
  const r = boxRect(box);
  const w = r.width * LIFT_SCALE;
  const h = r.height * LIFT_SCALE;
  return { x: r.x + (r.width - w) / 2, y: r.y + (r.height - h) / 2, width: w, height: h };
}

/** How far (screen px) a lifted box's outline, stroke included, reaches past each edge of a drawing `px` wide (≤ 0 = inside). */
export function outlineReach(box: TapBox, px: number): { top: number; right: number; bottom: number; left: number } {
  const r = liftedRect(box);
  const unit = px / DRAWING;
  const half = OUTLINE_STROKE_PX / 2;
  return {
    top: -r.y * unit + half,
    right: (r.x + r.width - DRAWING) * unit + half,
    bottom: (r.y + r.height - DRAWING) * unit + half,
    left: -r.x * unit + half,
  };
}
