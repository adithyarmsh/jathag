// Tapping the drawn chart (step 0.5.3, D-151 item 4, FR-CH-04), the pure part:
// - which box a point of the 400 × 400 drawing is in (South: a sign box; North: a house), the centre
//   and the lines between boxes count as no box;
// - the bodies in that box (the same list the drawing shows, lib/drawn-chart.ts chartSigns);
// - the box's outline as a rectangle in drawing units, and where the small pop-up goes on the screen.
// The component is app/chart-taps.tsx; tested in chart-taps.test.ts.

import type { ChartResponse } from "@jathag/api";
import { chartSigns, signOfHouse, type BodyLabel, type ChartKind, type ChartStyleName } from "./drawn-chart";
import type { Messages } from "./i18n";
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

/** The sign shown in a box of this chart (North houses count from the chart's own Lagna). */
export function boxSign(chart: ChartResponse["chart"], kind: ChartKind, box: TapBox, t: Messages["chart"]): number {
  if (box.style === "south") return box.id;
  const lagna = chartSigns(chart, kind, t).find((s) => s.isLagna)!.sign;
  return signOfHouse(box.id, lagna);
}

/** The bodies drawn in a box, in the planet table's order (La first). */
export function boxBodies(chart: ChartResponse["chart"], kind: ChartKind, box: TapBox, t: Messages["chart"]): BodyLabel[] {
  return chartSigns(chart, kind, t)[boxSign(chart, kind, box, t) - 1]!.bodies;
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

/** Pop-up width (px) and the margin it keeps from the screen edges. */
export const TAP_POPUP_WIDTH = 220;
export const TAP_POPUP_EDGE = 12;
export const TAP_POPUP_GAP = 6;

/**
 * Where the pop-up goes (position: fixed): under the box, its left edge at the box's left, kept inside
 * the screen; above the box when there is no room below. Never wider than the screen minus its margins.
 */
export function tapPopupPosition(
  box: { top: number; bottom: number; left: number },
  viewport: { width: number; height: number },
  panelHeight: number,
): { top: number; left: number; width: number } {
  const width = Math.min(TAP_POPUP_WIDTH, viewport.width - 2 * TAP_POPUP_EDGE);
  const left = Math.min(Math.max(box.left, TAP_POPUP_EDGE), viewport.width - TAP_POPUP_EDGE - width);
  const below = box.bottom + TAP_POPUP_GAP;
  const above = box.top - TAP_POPUP_GAP - panelHeight;
  const top = below + panelHeight <= viewport.height - TAP_POPUP_EDGE || above < TAP_POPUP_EDGE ? below : above;
  return { top: Math.round(top), left: Math.round(left), width };
}
