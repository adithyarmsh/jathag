// What the drawn charts show (step 0.5.2, design spec §7, D-143): for one chart response and one chart
// type (Rasi D1 or Navamsa D9), which sign each body is in, the Lagna's sign, the house of every sign
// counted from THAT chart's Lagna, and the label of each body ("Sa (R)"). Display only: nothing is
// calculated here. D1 uses `sign`, D9 uses `navamsaSign` (calculated by the engine and checked against
// Jagannatha Hora for all 29 reference births, D-079). Shared by the South and North drawings
// (lib/south-chart.ts, lib/north-chart.ts) and their screen-reader sentence.
//
// Also here: estimated text widths (Figtree and Inter, measured in the browser) and the row fitting both drawings
// use: labels on centred rows, the largest font size where they all fit, never below MIN_FONT.

import type { ChartResponse } from "@jathag/api";
import { fill, TABLE_BODIES } from "./chart-format";
import type { Messages } from "./i18n";

export type BodyCode = keyof ChartResponse["chart"]["bodies"];
export type Chart = ChartResponse["chart"];

/**
 * The divisional charts besides D1 and D9 (steps 0.6.1.1 to 0.6.1.3, D-167, D-172, D-176): calculated by
 * the engine (`chart.divisional`, checked against Jagannatha Hora for all 29 reference births). With
 * D5, D6, D8, D11 ("Additional charts", 0.6.1.3) every divisional chart is built.
 */
export const VARGA_KINDS = [
  "d2", "d3", "d4", "d7", "d10", "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60",
  "d5", "d6", "d8", "d11",
] as const;
export type VargaKind = (typeof VARGA_KINDS)[number];
/**
 * Today's sky as a chart (step 0.6.3.3.2, D-208): every graha in its sign at the calculation moment
 * (`transits.positions`), the BIRTH Lagna as the 1st house. Drawn from `transitChart(result)` below, so
 * the drawings, boxes and house buttons treat it like the D1 of that made-up chart.
 */
export type TransitKind = "transits";
export type ChartKind = "d1" | "d9" | VargaKind | TransitKind;
/** A chart the right-hand (second) chart can show: the Navamsa, one of the vargas or today's sky. */
export type SecondKind = Exclude<ChartKind, "d1">;

/**
 * The second chart's dropdown (spec §6.3, §7.5): native option groups in this order, ending with Rudramsa
 * (D-11) and, since 0.6.3.3.2 (D-208), a group "Today's sky" with "Transits (today)", listed FIRST since
 * 0.6.3.3.2.A (D-211): 20 entries in all; no coming-soon line since 0.6.1.3 (D-176). A group with no charts is not shown. The right chart
 * always opens on the Navamsa (D-167 item 4).
 */
export const SECOND_CHART_GROUPS: readonly { id: "shodashavarga" | "additional" | "sky"; kinds: readonly SecondKind[] }[] = [
  { id: "sky", kinds: ["transits"] },
  { id: "shodashavarga", kinds: ["d2", "d3", "d4", "d7", "d9", "d10", "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60"] },
  { id: "additional", kinds: ["d5", "d6", "d8", "d11"] },
];
export const DEFAULT_SECOND: SecondKind = "d9";

export const isVarga = (kind: ChartKind): kind is VargaKind => kind !== "d1" && kind !== "d9" && kind !== "transits";

/** The chart's number: "d10" → 10 (divisional charts only). */
export function chartNumber(kind: Exclude<ChartKind, TransitKind>): number {
  return Number(kind.slice(1));
}

/** The sign (1 = Aries … 12 = Pisces) of a body in this chart type. For "transits" `chart` is the one
 *  `transitChart` makes, whose bodies already hold today's signs (the Lagna the birth one). */
export function signIn(chart: Chart, code: BodyCode, kind: ChartKind): number {
  if (kind === "d1" || kind === "transits") return chart.bodies[code].sign;
  if (kind === "d9") return chart.bodies[code].navamsaSign;
  return chart.divisional[String(chartNumber(kind)) as keyof Chart["divisional"]].signs[code];
}

/**
 * The chart the transit drawing shows (step 0.6.3.3.2, D-208): the birth chart with every graha's place
 * (sign, degrees, nakshatra), speed and retrograde flag replaced by its position at the calculation moment
 * (`transits.positions`, the same moment as Right now and the Transits section), its house counted from
 * the BIRTH Lagna (`houseFromLagna`), and dignity and combustion left out (null). The Lagna stays the
 * birth one, so the house numbers equal the D1's. Display data for the drawing only, nothing calculated:
 * never pass it to anything that reads birth facts (house cards use the real chart).
 */
export function transitChart(result: Pick<ChartResponse, "chart" | "transits">): Chart {
  const natal = result.chart;
  const bodies = { ...natal.bodies };
  for (const code of Object.keys(result.transits.positions) as (keyof ChartResponse["transits"]["positions"])[]) {
    const p = result.transits.positions[code];
    bodies[code] = {
      ...natal.bodies[code],
      lon: p.lon,
      sign: p.sign,
      degInSign: p.degInSign,
      nakshatra: p.nakshatra,
      pada: p.pada,
      nakshatraLord: p.nakshatraLord,
      speed: p.speed,
      retrograde: p.retrograde,
      house: p.houseFromLagna,
      dignity: null,
      combust: null,
    };
  }
  return { ...natal, bodies };
}

/** House of a sign counted from the Lagna's sign (whole signs): Lagna's sign = 1, next sign = 2, … */
export function houseFromLagna(sign: number, lagnaSign: number): number {
  return ((sign - lagnaSign + 12) % 12) + 1;
}

/** The sign in a house (the reverse of houseFromLagna). */
export function signOfHouse(house: number, lagnaSign: number): number {
  return ((lagnaSign + house - 2) % 12) + 1;
}

export interface BodyLabel {
  code: BodyCode;
  /** "Sa", "Sa (R)"; never a degree (D-108). */
  text: string;
  retrograde: boolean;
}

/**
 * One label: the two-letter abbreviation, plus "(R)" when retrograde. Never (R) for Rahu/Ketu (always
 * moving backwards, the table shows "—" for them, D-093) or the Lagna. Shown the same in D9 as in D1
 * (retrograde is a property of the planet, D-143 item 4).
 */
export function bodyLabel(code: BodyCode, chart: Chart, t: Messages["chart"]): BodyLabel {
  const retrograde = code !== "La" && code !== "Ra" && code !== "Ke" && chart.bodies[code].retrograde === true;
  const base = t.abbreviations[code];
  return { code, retrograde, text: retrograde ? `${base} ${t.southChart.retrogradeMark}` : base };
}

export interface SignContents {
  sign: number;
  /** 1–12, counted from this chart's Lagna */
  house: number;
  isLagna: boolean;
  /** In table order, La first. */
  bodies: BodyLabel[];
}

/** The twelve signs (Aries first) with their house and bodies, for one chart type. */
export function chartSigns(chart: Chart, kind: ChartKind, t: Messages["chart"]): SignContents[] {
  const lagnaSign = signIn(chart, "La", kind);
  const bySign = new Map<number, BodyLabel[]>();
  for (const code of TABLE_BODIES) {
    const s = signIn(chart, code, kind);
    const list = bySign.get(s) ?? [];
    list.push(bodyLabel(code, chart, t));
    bySign.set(s, list);
  }
  return Array.from({ length: 12 }, (_, i) => {
    const sign = i + 1;
    return { sign, house: houseFromLagna(sign, lagnaSign), isLagna: sign === lagnaSign, bodies: bySign.get(sign) ?? [] };
  });
}

// ---- Text widths ----------------------------------------------------------------------------------

/**
 * Width of each character in em (× font size), measured in the browser (the widest of weights 400, 500 and
 * 600). Since 0.6.3.4 (D-213) the site's font is Figtree; each character counts as the WIDER of Figtree
 * and the Inter it replaced, so a label that fitted before never runs out of its space now (Figtree is
 * narrower for most letters, wider for G, H, I, N, O, Q, j and the ′ ″ marks). Characters not listed
 * count as 1 em (wider than any).
 */
const CHAR_EM: Readonly<Record<string, number>> = (() => {
  const inter: Record<string, number> = { " ": 0.3, "(": 0.39, ")": 0.39, ",": 0.27, ".": 0.27, "-": 0.65, "…": 0.96, "·": 0.3, "′": 0.3, "″": 0.45, "°": 0.42, ":": 0.3 };
  const figtree: Record<string, number> = { " ": 0.247, "(": 0.37, ")": 0.37, ",": 0.245, ".": 0.232, "-": 0.417, "…": 0.671, "·": 0.258, "′": 0.333, "″": 0.61, "°": 0.374, ":": 0.282 };
  const set = (m: Record<string, number>, chars: string, widths: number[]) => [...chars].forEach((c, i) => (m[c] = widths[i]!));
  set(inter, "0123456789", Array(10).fill(0.648));
  set(figtree, "0123456789", [0.645, 0.419, 0.571, 0.551, 0.628, 0.578, 0.574, 0.548, 0.614, 0.574]);
  set(inter, "abcdefghijklmnopqrstuvwxyz", [
    0.574, 0.624, 0.583, 0.624, 0.591, 0.389, 0.626, 0.612, 0.262, 0.262, 0.57, 0.262, 0.9, 0.612, 0.609, 0.624,
    0.624, 0.397, 0.549, 0.353, 0.612, 0.587, 0.839, 0.569, 0.589, 0.566,
  ]);
  set(figtree, "abcdefghijklmnopqrstuvwxyz", [
    0.524, 0.592, 0.544, 0.591, 0.551, 0.384, 0.596, 0.565, 0.25, 0.282, 0.517, 0.236, 0.864, 0.564, 0.581, 0.597,
    0.586, 0.363, 0.466, 0.393, 0.564, 0.542, 0.815, 0.512, 0.556, 0.491,
  ]);
  set(inter, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", [
    0.728, 0.659, 0.737, 0.722, 0.605, 0.59, 0.749, 0.746, 0.277, 0.58, 0.703, 0.565, 0.922, 0.759, 0.769, 0.645,
    0.773, 0.652, 0.65, 0.66, 0.744, 0.728, 1.02, 0.72, 0.714, 0.652,
  ]);
  set(figtree, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", [
    0.699, 0.612, 0.723, 0.695, 0.592, 0.55, 0.76, 0.751, 0.282, 0.537, 0.644, 0.53, 0.853, 0.774, 0.783, 0.594,
    0.785, 0.637, 0.614, 0.572, 0.707, 0.711, 0.975, 0.653, 0.63, 0.641,
  ]);
  const m: Record<string, number> = {};
  for (const c of Object.keys(inter)) m[c] = Math.max(inter[c]!, figtree[c] ?? 0);
  return m;
})();

/** Safety margin on the measured widths (rounding, font rendering). */
const WIDTH_MARGIN = 1.1;

/** Estimated width of a text in em (× font size), with a 10% margin so a label never runs out of its space. */
export function textWidthEm(text: string): number {
  let w = 0;
  for (const ch of text) w += CHAR_EM[ch] ?? 1;
  return w * WIDTH_MARGIN;
}

/** The switch's text size (px) and the content width of its second half at 360 px (164 px wide, minus
 *  8 px padding on the left and 26 px for the ▾), measured in the browser. */
export const SWITCH_FONT = 14;
const SWITCH_ROOM_360 = 130;
/** The smallest one-line size on a 360 px phone before "(Dn)" moves to a second line (the 0.6.1.1 size). */
const SWITCH_ONE_LINE_MIN = 12;

export interface SwitchLabelLayout {
  /** One line, or the name and "(Dn)" on two lines. */
  lines: string[];
  /** Width of the longest line in em: the CSS sets the size to min(14 px, room ÷ this), so the whole name
   *  always fits whatever the phone's width (spec §7.5 "Long names", D-172: no lower limit). */
  em: number;
}

/**
 * How the chosen chart's name sits in the switch's second half ("Rasi (D1) | <chosen chart>"), which
 * never grows (44 px, the same size as South | North). One line, shrunk as needed; when one line would
 * fall below 12 px on a 360 px phone ("Chaturvimsamsa (D24)", "Akshavedamsa (D45)"), "(Dn)" goes on a
 * second line instead, which keeps the text larger. Estimated with the measured widths (10% margin).
 */
export function switchLabelLayout(label: string): SwitchLabelLayout {
  const em = textWidthEm(label);
  const cut = label.lastIndexOf(" (");
  if ((SWITCH_ROOM_360 / em) >= SWITCH_ONE_LINE_MIN || cut <= 0) return { lines: [label], em };
  const lines = [label.slice(0, cut), label.slice(cut + 1)];
  return { lines, em: Math.max(...lines.map(textWidthEm)) };
}

/** The size (px) the CSS gives a label at a second-half content width (for tests; same formula). */
export function switchLabelFont(layout: SwitchLabelLayout, room: number): number {
  return Math.min(SWITCH_FONT, room / layout.em);
}

// ---- Fitting labels on rows -----------------------------------------------------------------------

/** The smallest planet text in any chart (the size of the old sign names; never smaller). */
export const MIN_FONT = 9.5;
/** Row height × font size, and the space between two labels on a row × font size. */
export const LINE_HEIGHT = 1.25;
export const GAP = 0.5;
/** Figtree's cap height is 0.70 em (Inter's was 0.73, 0.36 below): a baseline 0.35 em below a row's
 *  middle centres capitals on it (0.6.3.4, D-213). */
const BASELINE_FROM_MIDDLE = 0.35;
/** Text top above the baseline and bottom below it ("(" and ")" reach lowest), × font size. */
export const TEXT_TOP = 0.76;
export const TEXT_BOTTOM = 0.22;

export interface PlacedLabel {
  code: BodyCode;
  text: string;
  /** Left edge (SVG units, absolute). */
  x: number;
  /** Baseline (SVG units, absolute). */
  y: number;
  /** Estimated width at the chosen size. */
  width: number;
}

export interface LabelLayout {
  fontSize: number;
  labels: PlacedLabel[];
  rows: number;
}

/**
 * The space a box offers for planet labels. `span(top, bottom)` = the horizontal room [left, right]
 * that is free over the whole height of a row from `top` to `bottom` (null when none); `centreX` is
 * where rows are centred; rows are stacked around `centreY` and must stay within [minY, maxY].
 */
export interface LabelArea {
  centreX: number;
  centreY: number;
  minY: number;
  maxY: number;
  span: (top: number, bottom: number) => readonly [number, number] | null;
}

/**
 * Lays out labels on rows centred in the area (the shrink rule, D-143 item 7):
 * - the Lagna's "La" always gets a row of its own, first;
 * - at the starting size at most two labels share a row ("two per line", spec §7.1); when they need
 *   more rows than the box holds, the text shrinks one unit at a time (then half a unit near the end),
 *   and from the first smaller size a row holds as many as fit;
 * - the largest size where every label fits is used, never smaller than MIN_FONT (9.5). If even that
 *   does not fit (never in a real chart, tested), the labels are placed at MIN_FONT anyway.
 */
export function fitLabels(items: readonly BodyLabel[], area: LabelArea, sizes: readonly number[]): LabelLayout {
  if (items.length === 0) return { fontSize: sizes[0]!, labels: [], rows: 0 };
  for (let i = 0; i < sizes.length; i++) {
    const placed = tryRows(items, area, sizes[i]!, i === 0 ? 2 : Infinity);
    if (placed) return placed;
  }
  const smallest = sizes[sizes.length - 1]!;
  return tryRows(items, area, smallest, Infinity, true)!;
}

function tryRows(items: readonly BodyLabel[], area: LabelArea, f: number, perRow: number, force = false): LabelLayout | null {
  const lh = f * LINE_HEIGHT;
  const gap = GAP * f;
  const widths = items.map((it) => textWidthEm(it.text) * f);
  const maxRows = Math.max(1, Math.floor((area.maxY - area.minY) / lh));
  for (let rows = 1; rows <= (force ? items.length : maxRows); rows++) {
    // The block of rows centred on centreY, moved inside [minY, maxY] when it would stick out.
    let top = area.centreY - (rows * lh) / 2;
    if (!force) {
      top = Math.max(area.minY, Math.min(top, area.maxY - rows * lh));
      if (top < area.minY - 1e-9) return null;
    }
    const spans = Array.from({ length: rows }, (_, r) => {
      const s = area.span(top + r * lh, top + (r + 1) * lh);
      if (!s) return 0;
      // Room is measured both ways from centreX, so every row stays centred under the one above.
      return 2 * Math.max(0, Math.min(area.centreX - s[0], s[1] - area.centreX));
    });
    // Fill rows in order; "La" alone on the first row.
    const rowsOf: number[][] = [];
    let r = 0;
    let ok = true;
    let width = 0;
    for (let i = 0; i < items.length; i++) {
      const w = widths[i]!;
      const row = rowsOf[r];
      const own = items[i]!.code === "La" || (i > 0 && items[i - 1]!.code === "La");
      if (row && !own && row.length < perRow && width + gap + w <= spans[r]! + 1e-9) {
        row.push(i);
        width += gap + w;
        continue;
      }
      if (row) r++;
      if (r >= rows || (w > spans[r]! + 1e-9 && !force)) {
        ok = false;
        break;
      }
      rowsOf[r] = [i];
      width = w;
    }
    if (!ok) continue;
    // Shift the block so the used rows stay centred on centreY.
    const used = rowsOf.length;
    let blockTop = area.centreY - (used * lh) / 2;
    if (!force) blockTop = Math.max(area.minY, Math.min(blockTop, area.maxY - used * lh));
    // Re-check the room at the final position (it may differ from the trial one).
    const labels: PlacedLabel[] = [];
    let fits = true;
    rowsOf.forEach((row, ri) => {
      const s = area.span(blockTop + ri * lh, blockTop + (ri + 1) * lh);
      const room = s ? 2 * Math.max(0, Math.min(area.centreX - s[0], s[1] - area.centreX)) : 0;
      const rowWidth = row.reduce((a, i) => a + widths[i]!, 0) + gap * (row.length - 1);
      if (rowWidth > room + 1e-9) fits = false;
      let x = area.centreX - rowWidth / 2;
      const y = blockTop + ri * lh + lh / 2 + f * BASELINE_FROM_MIDDLE;
      for (const i of row) {
        labels.push({ code: items[i]!.code, text: items[i]!.text, x, y, width: widths[i]! });
        x += widths[i]! + gap;
      }
    });
    if (fits || force) return { fontSize: f, labels, rows: used };
  }
  return null;
}

// ---- Words around the drawing ---------------------------------------------------------------------

export type ChartStyleName = "south" | "north";

/** A varga's plain name: "Dasamsa". */
export function vargaName(kind: VargaKind, t: Messages["chart"]): string {
  return t.vargas[kind];
}

/** "Rasi chart (D-1)" / "Navamsa (D-9)" / "Dasamsa (D-10)": the chart's name in its screen-reader
 *  sentence, and the dropdown's option for the second chart. */
export function chartTitle(kind: ChartKind, t: Messages["chart"]): string {
  if (kind === "d1") return t.drawing.titleD1;
  if (kind === "d9") return t.drawing.titleD9;
  if (kind === "transits") return t.drawing.titleTransits;
  return fill(t.drawing.titleVarga, { name: vargaName(kind, t), n: chartNumber(kind) });
}

/** The South chart's centre (D-148 item 3) and the phone switch's label: "Rasi (D1)", "Navamsa (D9)",
 *  "Dasamsa (D10)". */
export function chartCentreName(kind: ChartKind, t: Messages["chart"]): string {
  if (kind === "d1") return t.drawing.centreD1;
  if (kind === "d9") return t.drawing.centreD9;
  if (kind === "transits") return t.drawing.centreTransits;
  return fill(t.drawing.centreVarga, { name: vargaName(kind, t), n: chartNumber(kind) });
}

/**
 * The ONE caption line above the chart(s), shared by Rasi and Navamsa and both styles (step 0.5.5.1,
 * D-164 item 3; the chart names are the titles above each drawing): "14 Aug 1992, 6:45 AM · Chennai,
 * Tamil Nadu, India" (the place, "Near …" or the coordinates, as shown elsewhere).
 */
export function chartCaption(birth: { dateTime: string; place: string }, t: Messages["chart"]): string {
  return fill(t.drawing.caption, { dateTime: birth.dateTime, place: birth.place });
}

/**
 * The screen-reader sentence (role="img", spec §7.1): which chart, the birth, the Lagna's sign, then
 * every occupied sign with its house and bodies, e.g. "… Lagna in Leo, the 1st house, with Jupiter and
 * Venus. Cancer, 12th house: Sun and Mercury. …". The planet table stays the full text version.
 * The transit chart (0.6.3.3.2) names itself as today's sky on `skyDate` ("4 Dec 2026") instead of the
 * birth, and points to the Transits section; `chart` is then `transitChart(result)`.
 */
export function chartAriaLabel(
  chart: Chart,
  kind: ChartKind,
  style: ChartStyleName,
  birth: { dateTime: string; place: string },
  t: Messages["chart"],
  skyDate = "",
): string {
  const d = t.drawing;
  const sky = kind === "transits";
  const signs = chartSigns(chart, kind, t);
  const name = (b: BodyLabel) => (b.retrograde ? fill(d.aria.retrograde, { name: t.bodies[b.code] }) : t.bodies[b.code]);
  const list = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(d.aria.comma)}${d.aria.and}${names.at(-1)}`);
  const styleName = style === "south" ? d.styleSouth : d.styleNorth;
  const parts: string[] = [
    sky
      ? fill(d.aria.introTransits, { style: styleName, date: skyDate })
      : fill(d.aria.intro, { style: styleName, chart: chartTitle(kind, t), dateTime: birth.dateTime, place: birth.place }),
  ];
  const lagna = signs.find((s) => s.isLagna)!;
  const withLagna = lagna.bodies.filter((b) => b.code !== "La").map(name);
  parts.push(
    withLagna.length
      ? fill(d.aria.lagnaWith, { sign: t.signs[lagna.sign - 1]!, bodies: list(withLagna) })
      : fill(d.aria.lagna, { sign: t.signs[lagna.sign - 1]! }),
  );
  for (const s of [...signs].sort((a, b) => a.house - b.house)) {
    if (s.isLagna || s.bodies.length === 0) continue;
    parts.push(fill(d.aria.sign, { sign: t.signs[s.sign - 1]!, house: t.southChart.ordinals[s.house - 1]!, bodies: list(s.bodies.map(name)) }));
  }
  parts.push(sky ? d.aria.outroTransits : d.aria.outro);
  return parts.join(" ");
}
