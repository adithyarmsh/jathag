// The South Indian chart (step 0.5.2, design spec §7.1, D-101, D-143): chart response → the 12 boxes
// of a 400 × 400 drawing (4 × 4 boxes of 100, the middle 2 × 2 is the centre), for Rasi (D1) or
// Navamsa (D9). The signs never move; the house ordinal in each box counts from that chart's Lagna.
// Display only (the signs come from lib/drawn-chart.ts); the drawing is app/south-chart.tsx.
// No degrees in the boxes (D-108) and no Moon lines in the centre (D-129 item 5).

import type { ChartResponse } from "@jathag/api";
import { chartSigns, fitLabels, houseFromLagna, type BodyLabel, type ChartKind, type LabelArea, type LabelLayout } from "./drawn-chart";
import type { Messages } from "./i18n";

export { houseFromLagna };

export const CHART_SIZE = 400;
export const CELL = CHART_SIZE / 4;

/** Text sizes in SVG units (spec §7.1, D-143 item 7). */
export const PLANET_FONT = 17;
export const SIGN_FONT = 11;
export const HOUSE_FONT = 10;
/** Sign name bottom-left, house ordinal top-right (inside a box). */
export const SIGN_POS = { x: 8, y: 92 } as const;
export const HOUSE_POS = { x: 92, y: 15 } as const;
/** The Lagna's gold diagonal across the top-left corner of its box: from (0, MARK) to (MARK, 0). */
export const LAGNA_MARK = 26;

/**
 * Classic South Indian layout: the signs never move. [column, row] of each sign's box, 0-based from
 * the top left, by sign number (1 = Aries … 12 = Pisces).
 * Top row left → right: Pisces, Aries, Taurus, Gemini; right column down: Cancer, Leo;
 * bottom row right → left: Virgo, Libra, Scorpio, Sagittarius; left column up: Capricorn, Aquarius.
 */
export const SIGN_CELLS: Readonly<Record<number, readonly [col: number, row: number]>> = {
  12: [0, 0],
  1: [1, 0],
  2: [2, 0],
  3: [3, 0],
  4: [3, 1],
  5: [3, 2],
  6: [3, 3],
  7: [2, 3],
  8: [1, 3],
  9: [0, 3],
  10: [0, 2],
  11: [0, 1],
};

/**
 * The room for planet labels inside a box (box units): below the house ordinal (top right, ends at
 * y 15) and above the sign name (bottom left, starts at about y 84), 4 units from the sides.
 */
export const LABEL_AREA = { x: 4, y: 19, width: CELL - 8, height: 63 } as const;
/** Planet sizes tried, largest first (shrink rule in lib/drawn-chart.ts fitLabels). */
export const FONT_SIZES = [17, 16, 15, 14, 13, 12, 11, 10, 9.5] as const;

const AREA: LabelArea = {
  centreX: CELL / 2,
  centreY: LABEL_AREA.y + LABEL_AREA.height / 2,
  minY: LABEL_AREA.y,
  maxY: LABEL_AREA.y + LABEL_AREA.height,
  span: () => [LABEL_AREA.x, LABEL_AREA.x + LABEL_AREA.width],
};

export function layoutLabels(items: readonly BodyLabel[]): LabelLayout {
  return fitLabels(items, AREA, FONT_SIZES);
}

export interface ChartBox {
  /** 1 = Aries … 12 = Pisces */
  sign: number;
  signName: string;
  col: number;
  row: number;
  /** 1–12, counted from this chart's Lagna */
  house: number;
  /** "1st" … "12th" */
  houseLabel: string;
  isLagna: boolean;
  /** Bodies in this sign, in table order (La first). */
  bodies: BodyLabel[];
  /** Label positions relative to the box's top-left corner. */
  layout: LabelLayout;
}

/** Chart response → the 12 boxes in sign order (Aries first), for D1 (default) or D9. */
export function southChartBoxes(chart: ChartResponse["chart"], t: Messages["chart"], kind: ChartKind = "d1"): ChartBox[] {
  return chartSigns(chart, kind, t).map((s) => {
    const [col, row] = SIGN_CELLS[s.sign]!;
    return {
      sign: s.sign,
      signName: t.signs[s.sign - 1]!,
      col,
      row,
      house: s.house,
      houseLabel: t.southChart.ordinals[s.house - 1]!,
      isLagna: s.isLagna,
      bodies: s.bodies,
      layout: layoutLabels(s.bodies),
    };
  });
}

/** The Moon's sign, nakshatra and pada in words, straight from the chart response (the fact tiles). */
export function moonFacts(chart: ChartResponse["chart"], t: Messages["chart"]) {
  const mo = chart.bodies.Mo;
  return { sign: t.signs[mo.sign - 1]!, nakshatra: t.nakshatras[mo.nakshatra - 1]!, pada: String(mo.pada) };
}

// ---- The centre (spec §7.1, amended by D-148 item 3) -----------------------------------------------

/**
 * "Rasi (D1)" / "Navamsa (D9)" / "Dasamsa (D10)" in the centre (D-154 item 7, spec §7.1, §7.5), in Fraunces;
 * the date, time and place are in the caption above. About 15% smaller since 0.6.1.1.A (D-170): 20 units
 * (was 24), the same for every chart. A long name, one that would not fit the centre at the old 24 units
 * ("Chaturthamsa (D4)" is 215 units there, the centre 200), is ONE step smaller: 17 units (was 20), so the
 * long names keep their place relative to the others. Never below the sign names (11).
 */
export const CENTRE_NAME_FONT = 20;
export const CENTRE_NAME_FONT_SMALL = 17;
/** The size the long-name test is made at (the 0.6.1.1 centre size) and the centre's 200 units minus 8 on each side. */
const LONG_NAME_TEST_FONT = 24;
export const CENTRE_NAME_ROOM = 184;

/** Fraunces 400 widths in em AT 24 UNITS, measured in the browser (step 0.6.1.1; Fraunces' optical-size
 *  axis makes letters wider at small sizes, so they are measured at the size the rule decides at).
 *  Unknown characters count 1 em. */
const FRAUNCES_EM: Readonly<Record<string, number>> = (() => {
  const m: Record<string, number> = { " ": 0.25, "(": 0.343, ")": 0.343, "-": 0.406 };
  const set = (chars: string, widths: number[]) => [...chars].forEach((c, i) => (m[c] = widths[i]!));
  set("0123456789", [0.645, 0.443, 0.591, 0.536, 0.592, 0.562, 0.589, 0.503, 0.578, 0.594]);
  set("abcdefghijklmnopqrstuvwxyz", [
    0.536, 0.585, 0.502, 0.598, 0.515, 0.36, 0.553, 0.61, 0.296, 0.299, 0.588, 0.314, 0.923, 0.61, 0.578, 0.601, 0.586, 0.447,
    0.461, 0.359, 0.601, 0.543, 0.802, 0.524, 0.548, 0.47,
  ]);
  set("ABCDEFGHIJKLMNOPQRSTUVWXYZ", [
    0.706, 0.674, 0.692, 0.777, 0.642, 0.591, 0.753, 0.823, 0.377, 0.463, 0.754, 0.61, 0.892, 0.771, 0.79, 0.661, 0.791, 0.709,
    0.588, 0.671, 0.738, 0.695, 1.023, 0.717, 0.677, 0.632,
  ]);
  return m;
})();

/** Estimated width of a centre name, in units, at a font size. */
export function centreNameWidth(text: string, fontSize: number): number {
  let w = 0;
  for (const ch of text) w += FRAUNCES_EM[ch] ?? 1;
  return w * fontSize;
}

/** Safety margin on the estimated Fraunces widths (the estimate runs about 0.5% under the browser's). */
const CENTRE_WIDTH_MARGIN = 1.03;

/**
 * The widest single word of a fact-tile value ("Shatabhisha", "Purva Bhadrapada" → "Bhadrapada"), in em of
 * Fraunces 400, with the same safety margin (0.9.7a, D-251, D-298): on phones the value's size is at most
 * its room ÷ this, so a sign or nakshatra name never breaks inside a word (it may still wrap at a space).
 * Measured at 24 units; at the phone sizes (12–16 px) the browser's widths are up to 0.6% wider, inside the
 * 3% margin.
 */
export function longestWordEm(text: string): number {
  const words = text.split(/\s+/).filter(Boolean);
  return Math.max(0, ...words.map((w) => centreNameWidth(w, 1))) * CENTRE_WIDTH_MARGIN;
}
/** The smallest text on any screen (D-299 item 4, D-309): a tile value never shrinks below this. */
export const MIN_TEXT_PX = 12;

/**
 * The row width (px) below which a row of tiles stacks into one column (0.9.7b.1, D-309, spec §6.14):
 * where the widest word of any value would need less than 12 px to fit its tile. `extraPx` = a tile's
 * width that is not the value's room (padding, borders); `gapPx` = the gap between tiles. Used as the
 * CSS `--stack-at` of `.fact-tiles` (phones) and `.house-tiles`.
 */
export function tileRowStackAt(values: readonly string[], extraPx: number, gapPx = 8): number {
  const em = Math.max(0, ...values.map(longestWordEm));
  return Math.ceil(values.length * (em * MIN_TEXT_PX + extraPx) + (values.length - 1) * gapPx);
}
/** Line height of a two-line centre name, × font size. */
export const CENTRE_LINE_HEIGHT = 1.25;

export interface CentreNameLayout {
  /** One line, or the name and "(Dn)" on two lines. */
  lines: string[];
  fontSize: number;
}

/**
 * How the centre name is set (spec §7.5 "Long names", D-172): a name ALWAYS shows in full.
 * - A short name: one line at 20 units.
 * - A long name (wider than the centre at the old 24 units): one line, one step smaller (17), when it fits.
 * - Still too wide ("Chaturvimsamsa (D24)"): "(Dn)" goes on a second line, at 17 units, or smaller if
 *   even the longer line needs it (no lower limit).
 */
export function centreNameLayout(text: string): CentreNameLayout {
  if (centreNameWidth(text, LONG_NAME_TEST_FONT) <= CENTRE_NAME_ROOM) return { lines: [text], fontSize: CENTRE_NAME_FONT };
  const fits = (t: string, f: number) => centreNameWidth(t, f) * CENTRE_WIDTH_MARGIN <= CENTRE_NAME_ROOM;
  if (fits(text, CENTRE_NAME_FONT_SMALL)) return { lines: [text], fontSize: CENTRE_NAME_FONT_SMALL };
  const cut = text.lastIndexOf(" (");
  const lines = cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
  const widest = Math.max(...lines.map((l) => centreNameWidth(l, 1) * CENTRE_WIDTH_MARGIN));
  const fontSize = Math.min(CENTRE_NAME_FONT_SMALL, Math.floor((CENTRE_NAME_ROOM / widest) * 10) / 10);
  return { lines, fontSize };
}

/** The centre name's size: 20 units, 17 for a long name, smaller only when even two lines need it. */
export function centreNameFont(text: string): number {
  return centreNameLayout(text).fontSize;
}

/** Baseline that puts the name's middle on the chart's middle (cap height ≈ 0.7 em). */
export function centreNameY(fontSize: number): number {
  return CHART_SIZE / 2 + Math.round(fontSize * 0.35);
}

/** Baselines of each line of the centre name: the block of lines centred on the chart's middle. */
export function centreLineYs(layout: CentreNameLayout): number[] {
  const step = layout.fontSize * CENTRE_LINE_HEIGHT;
  const first = centreNameY(layout.fontSize) - ((layout.lines.length - 1) * step) / 2;
  return layout.lines.map((_, i) => Math.round((first + i * step) * 10) / 10);
}
export const CENTRE_NAME_Y = centreNameY(CENTRE_NAME_FONT);
