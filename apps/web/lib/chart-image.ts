// The chart image (step 0.8.4.1, design spec §13.3, FR-DL-02 to FR-DL-04, D-259 item 4, D-260 items 3–4):
// one PNG of exactly 1080 × 1350 px, always in the LIGHT theme, made in the browser from the chart result
// already on the page (nothing is sent anywhere, FR-DL-03).
//
// Centred, top to bottom (board "ChartImage"): the logo lockup, Mark 30 px + "Jathag" (Fraunces 30), both
// accent and centred as a pair (since 0.8.5.C, D-278) · the chart's name (Fraunces
// 44: the profile's name, "My chart" when there is none, "Sample chart" for the sample) · the details line
// exactly as the details bar shows it (20 px muted) · the Rasi (D1) at 480 px · 24 px · the second chart
// currently shown at 480 px · the index line (16 px muted) · the bottom line (15 px muted). A large
// diagonal "Jathag" watermark (Fraunces ~330 px, accent at 8 %) is drawn LAST, on top of everything, so it
// cannot be cropped out without cutting into the charts.
//
// The two charts come from the SAME layout code as the live drawings (lib/south-chart.ts,
// lib/north-chart.ts, lib/drawn-chart.ts incl. `transitChart` for "Transits (today)"), so boxes, planets,
// "(R)", "La", the Lagna tint and the South centre name are those of the page; only the painting differs
// (a canvas instead of SVG). No hover or focus marks.
//
// This file is pure: `chartImageModel` says WHAT is shown, `chartImageOps` turns it into a flat list of
// drawing steps in image pixels (tested for all 29 reference births); components/chart-image-maker.ts
// paints the list on a canvas, after the site's own Fraunces and Figtree have loaded.

import type { ChartResponse } from "@jathag/api";
import { nonDefaultDashaYear } from "./calc-settings";
import { fill } from "./chart-format";
import { chartOwnerName, detailsLine, typedOffsetLine, type ChartOwner } from "./chart-page";
import type { TimeFormat } from "./time-format";
import { downloadFileName } from "./download-name";
import { chartCentreName, textWidthEm, transitChart, vargaName, type Chart, type ChartKind, type ChartStyleName, type SecondKind } from "./drawn-chart";
import type { Messages } from "./i18n";
import { LOGO_GRID, markPaths } from "./logo";
import { NORTH_FIRST_HOUSE, NORTH_LINES, NORTH_SIGN_FONT, NORTH_SIZE, northChartHouses, type NorthHouse } from "./north-chart";
import type { BirthInputs } from "./profiles";
import { CELL, CHART_SIZE, centreLineYs, centreNameLayout, HOUSE_FONT, HOUSE_POS, LAGNA_MARK, SIGN_FONT, SIGN_POS, southChartBoxes, type CentreNameLayout, type ChartBox } from "./south-chart";

export const IMAGE_WIDTH = 1080;
export const IMAGE_HEIGHT = 1350;

/**
 * The light theme's colours (design tokens, light values; `lib/chart-image.test.ts` checks them against
 * docs/design/tokens.json). The image never follows the site's theme (FR-DL-04).
 */
export const IMAGE_COLOURS = {
  bg: "#F8F4EB",
  card: "#FFFFFF",
  raised: "#FCFAF5",
  ink: "#231F1A",
  muted: "#665F54",
  "field-border": "#8C8270",
  accent: "#76560F",
  "accent-text": "#76560F",
  "accent-soft": "#F4EAD2",
} as const;
export type ImageColour = keyof typeof IMAGE_COLOURS;

/** Layout in image pixels (board "ChartImage": padding 48 top, 80 at the sides). */
export const IMAGE_LAYOUT = {
  top: 48,
  brand: { size: 30, line: 36 },
  /** The logo's Mark left of "Jathag" (D-278): the word's size, a third of it apart. */
  mark: { size: 30, gap: 10 },
  name: { size: 44, line: 52 },
  details: { size: 20, line: 26 },
  /** Gap between the brand, name and details lines. */
  headGap: 6,
  /** From the details line to the first chart. */
  toCharts: 28,
  chartSize: 480,
  chartGap: 24,
  toIndex: 20,
  index: { size: 16, line: 22, maxWidth: 860 },
  toBottom: 16,
  bottom: { size: 15, line: 20 },
  /** The widest a name or details line may be (1080 − 2 × 80). */
  textWidth: 920,
  watermark: { size: 330, opacity: 0.08 },
} as const;

/** Lines in image pixels: 2 px, so grid lines on whole pixels stay crisp at 480 px (1.2 × the 400-unit drawing). */
export const IMAGE_LINE_PX = 2;

/** Where the middle of a line's text sits under its centre (cap height ≈ 0.7 em), × font size. */
const BASELINE_FROM_MIDDLE = 0.35;

export interface ChartImageInput {
  result: ChartResponse;
  birth: BirthInputs;
  owner: ChartOwner;
  /** The second chart currently shown in the Birth chart section (Navamsa unless another was picked). */
  second: SecondKind;
  /** The chart format currently chosen. */
  style: ChartStyleName;
  t: Messages;
  /** The Time format (0.9.7a2.2): how the birth time is printed; 12-hour when not given. */
  timeFormat?: TimeFormat;
}

export interface ImageChart {
  kind: ChartKind;
  style: ChartStyleName;
  /** The chart the layout code was given (for "transits": `transitChart(result)`). */
  chart: Chart;
  /** South only: the centre name ("Rasi (D1)", "Navamsa (D9)" …) and how it is set. */
  centre: { text: string; layout: CentreNameLayout; ys: number[] } | null;
  /** South: the twelve boxes (sign order). */
  boxes: ChartBox[] | null;
  /** North: the twelve houses (1st first). */
  houses: NorthHouse[] | null;
}

export interface ChartImageModel {
  brand: string;
  name: string;
  details: string;
  charts: [ImageChart, ImageChart];
  index: string;
  bottom: string;
  fileName: string;
}

/** The chart a kind is drawn from: today's sky for "transits", else the birth chart. */
export function chartForKind(result: Pick<ChartResponse, "chart" | "transits">, kind: ChartKind): Chart {
  return kind === "transits" ? transitChart(result) : result.chart;
}

/** "Navamsa", "Dasamsa", "Transits (today)": the second chart's name as the pop-up line says it (§13.2). */
export function secondChartShortName(kind: SecondKind, t: Messages["chart"]): string {
  if (kind === "transits") return t.drawing.titleTransits;
  if (kind === "d9") return chartCentreName("d9", t).replace(/\s*\(D\d+\)$/, "");
  return vargaName(kind, t);
}

/** The details line exactly as the details bar shows it: date · time · place (or "Near …" / the
 *  coordinates), and the offset used for typed coordinates. */
export function imageDetailsLine(birth: BirthInputs, result: ChartResponse, t: Messages, format: TimeFormat = "12"): string {
  const offset = typedOffsetLine(result);
  const line = detailsLine(birth, t, format);
  return offset ? `${line} · ${offset}` : line;
}

/** One chart as the image (and the PDF) draws it, from the live layout code; the PDF's Divisional charts
 *  section (0.8.7b) draws each chosen chart from this too. */
export function imageChart(result: ChartResponse, kind: ChartKind, style: ChartStyleName, t: Messages["chart"]): ImageChart {
  const chart = chartForKind(result, kind);
  if (style === "north") return { kind, style, chart, centre: null, boxes: null, houses: northChartHouses(chart, t, kind) };
  const text = chartCentreName(kind, t);
  const layout = centreNameLayout(text);
  return { kind, style, chart, centre: { text, layout, ys: centreLineYs(layout) }, boxes: southChartBoxes(chart, t, kind), houses: null };
}

/** The image's bottom line (spec §13.3), with " · Dasha year {days} days (not the default)" only when the
 *  chart was calculated with a dasha year that is not the default (0.8.2, spec §12.1 item 3). */
export function imageBottomLine(result: Pick<ChartResponse, "settings">, t: Messages): string {
  const d = t.chartPage.download;
  const days = nonDefaultDashaYear(result.settings.dashaYear);
  return d.bottom + (days ? fill(d.bottomDashaYear, { days }) : "");
}

/** WHAT the image shows, from the chart result and the current choices. */
export function chartImageModel({ result, birth, owner, second, style, t, timeFormat = "12" }: ChartImageInput): ChartImageModel {
  const d = t.chartPage.download;
  return {
    brand: t.header.wordmark,
    name: chartOwnerName(owner, t),
    details: imageDetailsLine(birth, result, t, timeFormat),
    charts: [imageChart(result, "d1", style, t.chart), imageChart(result, second, style, t.chart)],
    index: d.index,
    bottom: imageBottomLine(result, t),
    fileName: downloadFileName(owner, birth.date, "png"),
  };
}

// ---- Drawing steps ---------------------------------------------------------------------------------

export type FontRole = "display" | "body";

export interface TextOp {
  op: "text";
  text: string;
  x: number;
  y: number;
  font: FontRole;
  size: number;
  weight: 400 | 500 | 600;
  colour: ImageColour;
  align: "left" | "center" | "right";
  baseline: "alphabetic" | "middle";
  /** The widest it may be drawn (a longer text is squeezed to fit). */
  maxWidth?: number;
  /** For tests: what the text is ("brand", "name", "planet:1:Sa", "sign:0:5" …). */
  tag?: string;
}

export type ImageOp =
  | { op: "fillRect"; x: number; y: number; w: number; h: number; r?: number; colour: ImageColour }
  | { op: "strokeRect"; x: number; y: number; w: number; h: number; r?: number; colour: ImageColour; width: number }
  | { op: "fillPath"; d: string; colour: ImageColour }
  | { op: "strokePath"; d: string; colour: ImageColour; width: number }
  | { op: "clipRect"; x: number; y: number; w: number; h: number; r: number }
  | { op: "save" }
  | { op: "restore" }
  | { op: "translate"; x: number; y: number }
  | { op: "scale"; k: number }
  | { op: "rotate"; angle: number }
  | { op: "alpha"; value: number }
  | TextOp;

/** Width of a text in pixels at a font, size and weight (the canvas measures; tests estimate). */
export type Measure = (text: string, font: FontRole, size: number, weight: number) => number;

/** An estimate for tests and as a fallback (Figtree/Inter widths of lib/drawn-chart.ts). */
export const estimateWidth: Measure = (text, _font, size) => textWidthEm(text) * size;

/** Words of `text` on lines no wider than `max` (a single over-long word stays on its own line). */
export function wrapText(text: string, max: number, width: (s: string) => number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && width(next) > max) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Baseline of a line of text set in a line box (CSS-like: its middle on the box's middle). */
const baselineIn = (top: number, line: number, size: number) => top + line / 2 + size * BASELINE_FROM_MIDDLE;

/** The fonts the image needs: [font, size, weight] per text step (for loading them before painting). */
export function fontsUsed(ops: readonly ImageOp[]): { font: FontRole; size: number; weight: number }[] {
  const seen = new Map<string, { font: FontRole; size: number; weight: number }>();
  for (const o of ops) if (o.op === "text") seen.set(`${o.font}|${o.weight}`, { font: o.font, size: o.size, weight: o.weight });
  return [...seen.values()];
}

/** The drawing steps of the whole image, in image pixels, painted in order (the watermark last). */
export function chartImageOps(model: ChartImageModel, measure: Measure = estimateWidth): ImageOp[] {
  const L = IMAGE_LAYOUT;
  const cx = IMAGE_WIDTH / 2;
  const ops: ImageOp[] = [{ op: "fillRect", x: 0, y: 0, w: IMAGE_WIDTH, h: IMAGE_HEIGHT, colour: "bg" }];
  const line = (text: string, top: number, box: { size: number; line: number }, font: FontRole, colour: ImageColour, tag: string, maxWidth?: number) =>
    ops.push({ op: "text", text, x: cx, y: baselineIn(top, box.line, box.size), font, size: box.size, weight: 400, colour, align: "center", baseline: "alphabetic", maxWidth, tag });

  let y: number = L.top;
  // The logo lockup (spec §13.3, D-278): the Mark, then "Jathag", both accent, centred as a pair.
  const brandW = measure(model.brand, "display", L.brand.size, 400);
  const lockupLeft = cx - (L.mark.size + L.mark.gap + brandW) / 2;
  ops.push(...placedMark(lockupLeft, y + (L.brand.line - L.mark.size) / 2, L.mark.size, "accent"));
  ops.push({ op: "text", text: model.brand, x: lockupLeft + L.mark.size + L.mark.gap, y: baselineIn(y, L.brand.line, L.brand.size), font: "display", size: L.brand.size, weight: 400, colour: "accent", align: "left", baseline: "alphabetic", tag: "brand" });
  y += L.brand.line + L.headGap;
  line(model.name, y, L.name, "display", "ink", "name", L.textWidth);
  y += L.name.line + L.headGap;
  // A long place may need two lines; the rest of the image moves down with it (still inside 1350 px).
  const details = wrapText(model.details, L.textWidth, (s) => measure(s, "body", L.details.size, 400)).slice(0, 2);
  for (const [i, text] of details.entries()) {
    line(text, y, L.details, "body", "muted", `details:${i}`, L.textWidth);
    y += L.details.line;
  }
  y += L.toCharts;

  const left = (IMAGE_WIDTH - L.chartSize) / 2;
  model.charts.forEach((c, i) => {
    ops.push({ op: "save" }, { op: "translate", x: left, y }, { op: "scale", k: L.chartSize / CHART_SIZE });
    ops.push(...chartDrawingOps(c, i));
    ops.push({ op: "restore" });
    y += L.chartSize + (i === 0 ? L.chartGap : 0);
  });

  y += L.toIndex;
  for (const [i, text] of wrapText(model.index, L.index.maxWidth, (s) => measure(s, "body", L.index.size, 400)).entries()) {
    line(text, y, L.index, "body", "muted", `index:${i}`);
    y += L.index.line;
  }
  y += L.toBottom;
  line(model.bottom, y, L.bottom, "body", "muted", "bottom");

  // The watermark, on top of everything (D-260 item 3): along the diagonal from bottom left to top right.
  ops.push(
    { op: "save" },
    { op: "translate", x: cx, y: IMAGE_HEIGHT / 2 },
    { op: "rotate", angle: watermarkAngle() },
    { op: "alpha", value: L.watermark.opacity },
    { op: "text", text: model.brand, x: 0, y: 0, font: "display", size: L.watermark.size, weight: 400, colour: "accent", align: "center", baseline: "middle", tag: "watermark" },
    { op: "restore" },
  );
  return ops;
}

/**
 * One chart's drawing steps in drawing units (400 × 400), as the image paints it. The PDF report (step
 * 0.8.4.2, D-266) draws its two cover charts from these same steps, scaled to 320 px.
 */
export function chartDrawingOps(c: ImageChart, index: number): ImageOp[] {
  return c.style === "south" ? southOps(c, index) : northOps(c, index);
}

/**
 * The logo's Mark (lib/logo.ts, the only copy of its shapes) as drawing steps: `size` px square with its
 * top left at (x, y). The PDF cover draws the same steps (step 0.8.5.C, D-278).
 */
export function placedMark(x: number, y: number, size: number, colour: ImageColour): ImageOp[] {
  return [
    { op: "save" },
    { op: "translate", x, y },
    { op: "scale", k: size / LOGO_GRID },
    ...markOps(colour),
    { op: "restore" },
  ];
}

/** The Mark on its 120 × 120 grid: the star and the four dots, filled. */
export function markOps(colour: ImageColour): ImageOp[] {
  return markPaths().map((d) => ({ op: "fillPath" as const, d, colour }));
}

/** The image's diagonal, bottom left to top right (radians; negative = turned anticlockwise). */
export function watermarkAngle(): number {
  return -Math.atan2(IMAGE_HEIGHT, IMAGE_WIDTH);
}

/** One drawing unit's line width that comes out at IMAGE_LINE_PX (the drawing is scaled 480 / 400). */
const LINE = (IMAGE_LINE_PX * CHART_SIZE) / IMAGE_LAYOUT.chartSize;
/** The frame's inset, so its stroke lies fully inside the square (as the live 0.5-unit inset). */
const FRAME_INSET = LINE / 2;

const frameOps = (size: number): ImageOp[] => [
  { op: "strokeRect", x: FRAME_INSET, y: FRAME_INSET, w: size - 2 * FRAME_INSET, h: size - 2 * FRAME_INSET, r: 10, colour: "field-border", width: LINE },
];

/** South: as app/south-chart.tsx (paper, boxes, centre, grid, frame, centre name). */
function southOps(c: ImageChart, index: number): ImageOp[] {
  const ops: ImageOp[] = [
    { op: "fillRect", x: 0, y: 0, w: CHART_SIZE, h: CHART_SIZE, r: 10, colour: "card" },
    { op: "save" },
    { op: "clipRect", x: 0, y: 0, w: CHART_SIZE, h: CHART_SIZE, r: 10 },
  ];
  for (const box of c.boxes!) {
    const bx = box.col * CELL;
    const by = box.row * CELL;
    if (box.isLagna) {
      ops.push({ op: "fillRect", x: bx, y: by, w: CELL, h: CELL, colour: "accent-soft" });
      ops.push({ op: "strokePath", d: `M${bx} ${by + LAGNA_MARK}L${bx + LAGNA_MARK} ${by}`, colour: "accent", width: LINE });
    }
    ops.push({ op: "text", text: box.signName, x: bx + SIGN_POS.x, y: by + SIGN_POS.y, font: "body", size: SIGN_FONT, weight: 400, colour: "muted", align: "left", baseline: "alphabetic", tag: `sign:${index}:${box.sign}` });
    ops.push({ op: "text", text: box.houseLabel, x: bx + HOUSE_POS.x, y: by + HOUSE_POS.y, font: "body", size: HOUSE_FONT, weight: 400, colour: "muted", align: "right", baseline: "alphabetic", tag: `house:${index}:${box.sign}` });
    for (const l of box.layout.labels) {
      const la = l.code === "La";
      ops.push({ op: "text", text: l.text, x: bx + l.x, y: by + l.y, font: "body", size: box.layout.fontSize, weight: la ? 600 : 500, colour: la ? "accent-text" : "ink", align: "left", baseline: "alphabetic", tag: `planet:${index}:${l.code}` });
    }
  }
  ops.push({ op: "fillRect", x: CELL, y: CELL, w: 2 * CELL, h: 2 * CELL, colour: "raised" });
  ops.push({
    op: "strokePath",
    d: `M${CELL} 0V${CHART_SIZE}M${2 * CELL} 0V${CELL}M${2 * CELL} ${3 * CELL}V${CHART_SIZE}M${3 * CELL} 0V${CHART_SIZE}M0 ${CELL}H${CHART_SIZE}M0 ${2 * CELL}H${CELL}M${3 * CELL} ${2 * CELL}H${CHART_SIZE}M0 ${3 * CELL}H${CHART_SIZE}`,
    colour: "field-border",
    width: LINE,
  });
  ops.push({ op: "restore" }, ...frameOps(CHART_SIZE));
  const centre = c.centre!;
  centre.layout.lines.forEach((text, i) =>
    ops.push({ op: "text", text, x: CHART_SIZE / 2, y: centre.ys[i]!, font: "display", size: centre.layout.fontSize, weight: 400, colour: "ink", align: "center", baseline: "alphabetic", tag: `centre:${index}:${i}` }),
  );
  return ops;
}

/** North: as app/north-chart.tsx (paper, 1st house tint, lines, frame, sign names, planets). */
function northOps(c: ImageChart, index: number): ImageOp[] {
  const ops: ImageOp[] = [
    { op: "fillRect", x: 0, y: 0, w: NORTH_SIZE, h: NORTH_SIZE, r: 10, colour: "card" },
    { op: "save" },
    { op: "clipRect", x: 0, y: 0, w: NORTH_SIZE, h: NORTH_SIZE, r: 10 },
    { op: "fillPath", d: NORTH_FIRST_HOUSE, colour: "accent-soft" },
    { op: "strokePath", d: NORTH_LINES, colour: "field-border", width: LINE },
    { op: "restore" },
    ...frameOps(NORTH_SIZE),
  ];
  for (const h of c.houses!) {
    ops.push({ op: "text", text: h.signShort, x: h.signAt[0], y: h.signAt[1] + 4, font: "body", size: NORTH_SIGN_FONT, weight: 400, colour: "muted", align: "center", baseline: "alphabetic", tag: `sign:${index}:${h.sign}` });
    for (const l of h.layout.labels) {
      const la = l.code === "La";
      ops.push({ op: "text", text: l.text, x: l.x, y: l.y, font: "body", size: h.layout.fontSize, weight: la ? 600 : 500, colour: la ? "accent-text" : "ink", align: "left", baseline: "alphabetic", tag: `planet:${index}:${l.code}` });
    }
  }
  return ops;
}

/** The pop-up's line: "Rasi and Navamsa in one picture, ready to share." */
export function imageCardLine(second: SecondKind, t: Messages): string {
  return fill(t.chartPage.download.imageText, { chart: secondChartShortName(second, t.chart) });
}
