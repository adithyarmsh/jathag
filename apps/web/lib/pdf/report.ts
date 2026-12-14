// The PDF report's content and layout (step 0.8.4.2, design spec §13.4, D-259 to D-266, FR-DL-01 to
// FR-DL-08; boards PdfCover, PdfHouse, PdfDasha, PdfEnd). `layoutReport` is the ONE layout function: the
// pop-up's page count is `layoutReport(...).pages.length` and the PDF writer (lib/pdf/writer.ts) draws the
// very same pages. Both measure with the same fonts (a `PdfMeasure` backed by pdfkit).
//
// Everything shown is the site's own: the same reading choices as the screens (lib/readings.ts), the same
// views for dates, statuses, ages, tables and tiles (lib/house-card.ts, lib/period-view.ts, …), the
// approved texts from @jathag/content as they are, and the words in en.json. Nothing is folded: what the
// screen hides behind "Read more", "Show all", chips or an "i" is printed open where the section includes it.
//
// "Include readings" off (0.8.7b, spec §13.7, D-286, FR-DL-11): every ticked section prints its facts only:
// no readings, nutshells, whole-chart lines, section one-liners, term texts or wellness line; Houses as one
// table, the Antardashas as a table of dates and lengths. Planet positions has "Star lord" and "Rules" in both
// modes. Divisional charts (FR-DL-12): the chosen charts but the one on page 1, last, four to a page, drawn by
// the same steps as the cover's charts (lib/chart-image.ts, the live layout code).
//
// Nothing changes between counting and making: the report's one moment ("Calculated on", D-267 item 4) is
// the chart result's own calculation moment (`dashas.asOf`, the one Right now, the transits and the running
// periods use), shown on the device's clock at that moment, so the same inputs always give the same pages.
// Its two lines (one on the cover, one row on the last page) still have a fixed height and never wrap (tested
// with the widest possible date, time and offset).

import type { ChartResponse } from "@jathag/api";
import { chartDrawingOps, chartImageModel, imageChart, markOps, secondChartShortName } from "../chart-image";
import { LOGO_GRID } from "../logo";
import { nonDefaultDashaYear } from "../calc-settings";
import { clockUsed, degreeInSign, fill, formatCoordinate, formatUtcOffset, settingsLine, tableRows } from "../chart-format";
import { birthPlaceLabel, chartOwnerName, type ChartOwner } from "../chart-page";
import { downloadFileName } from "../download-name";
import { chartTitle, type ChartStyleName, type SecondKind } from "../drawn-chart";
import { dateOnBirthClock } from "../date-format";
import { houseCardView, joinNames } from "../house-card";
import type { Messages } from "../i18n";
import { grahaName, listContext, signName, GRAHA_ORDER, type GrahaCode, type ListContext } from "../list-context";
import { panchangaView } from "../panchanga-view";
import { mahaRows, planetInChart } from "../period-view";
import { lookedAtBy } from "../planet-opener";
import type { BirthInputs } from "../profiles";
import {
  chartWordsView,
  houseReadingsView,
  periodCardReadingsView,
  planetRef,
  capitalise,
  reminderOf,
  sadeSatiCardReadingsView,
  slowTransitReadings,
  termOf,
  type ReadingBlockView,
  type ReadingSource,
} from "../readings";
import { sadeSatiRows } from "../sade-sati-view";
import { moonFacts } from "../south-chart";
import { positionRows, sadeSatiPeriodViews, signChangeLines, type SignChangeChoice } from "../transit-view";
import { formatTime, type TimeFormat } from "../time-format";
import { printedCharts, wordsPrinted, type PdfChartKind, type PdfChoices } from "./choices";
import { canPrint, fontsNeeded, type FontKey } from "./fonts";
import {
  baselineIn,
  CONTENT_W,
  COVER_TOP,
  FOOTER,
  PAGE_H,
  PAGE_W,
  RUNNING,
  fitOneLine,
  paginate,
  S,
  SIDE,
  stackLines,
  subHeadingBox,
  textBoxes,
  textOp,
  textWidth,
  wrap,
  type Box,
  type LaidPage,
  type PdfMeasure,
  type PdfOp,
  type SectionId,
  type TextStyle,
} from "./layout";

export interface CalculatedOn {
  /** The moment, ms since 1970 (UTC). */
  utcMs: number;
  /** The device's offset from UTC at that moment, in minutes, east positive (India: 330). */
  offsetMinutes: number;
  /** How its time is printed (0.9.7a2.2): "10:30 PM" or "22:30"; 12-hour when not given. */
  format?: TimeFormat;
}

export interface ReportInput {
  result: ChartResponse;
  birth: BirthInputs;
  owner: ChartOwner;
  /** The second chart shown on screen (Navamsa unless another was picked). */
  second: SecondKind;
  /** The chart format chosen on screen. */
  style: ChartStyleName;
  choices: PdfChoices;
  /** All the reading categories (the PDF needs them all loaded; @jathag/content as is). */
  src: ReadingSource;
  t: Messages;
  /** The device's offset from UTC, in minutes east, at the calculation moment (`clockOffsetAt`). */
  clockOffsetMinutes: number;
  /** The Time format (0.9.7a2.2): the cover's birth line, "Calculated on" and the Panchanga times; 12-hour when not given. */
  timeFormat?: TimeFormat;
}

export interface ReportLayout {
  pages: LaidPage[];
  /** "Jathag · Sample chart" (the PDF's title). */
  title: string;
  /** The name as the running line shows it. */
  name: string;
  /** Every font the pages use (the base four + a Noto font per Indian script in the name). */
  fonts: FontKey[];
  /** Where each section starts (page numbers from 1), for "In this report" and the tests. */
  starts: { section: SectionId; label: string; page: number }[];
  fileName: string;
}

// ---------------------------------------------------------------- "Calculated on"

/** The device's offset from UTC (minutes east) at a moment: what the browser's clock showed then. */
export const clockOffsetAt = (iso: string) => -new Date(iso).getTimezoneOffset();

/** The report's one moment: when the chart was calculated (the result's `dashas.asOf`). */
export const calculatedOn = (input: Pick<ReportInput, "result" | "clockOffsetMinutes" | "timeFormat">): CalculatedOn => ({
  utcMs: Date.parse(input.result.dashas.asOf),
  offsetMinutes: input.clockOffsetMinutes,
  format: input.timeFormat ?? "12",
});

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "9 Dec 2026", "10:30 PM" (24-hour: "22:30"), "UTC+5:30" on the device's clock. */
export function calculatedOnParts(m: CalculatedOn, t: Messages): { date: string; time: string; offset: string } {
  const d = new Date(m.utcMs + m.offsetMinutes * 60_000);
  const date = `${d.getUTCDate()} ${t.lists.monthsShort[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const time = formatTime(`${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`, m.format ?? "12", t.form.time);
  return { date, time, offset: formatUtcOffset(m.offsetMinutes * 60) };
}

export const calculatedOnLine = (m: CalculatedOn, t: Messages) => fill(t.chartPage.download.report.calculatedOn, calculatedOnParts(m, t));
export const calculatedOnValue = (m: CalculatedOn, t: Messages) => fill(t.chartPage.download.report.settings.calculatedOnValue, calculatedOnParts(m, t));

/** The widest "Calculated on" texts there can be (a long month, 12:59 PM, UTC−12:45), for the fixed-line test (24-hour "23:59" is narrower). */
export function widestCalculatedOn(t: Messages): { line: string; value: string } {
  const parts = { date: `30 ${[...t.lists.monthsShort].sort((a, b) => b.length - a.length)[0]} 2099`, time: "12:59 PM", offset: "UTC−12:45" };
  return { line: fill(t.chartPage.download.report.calculatedOn, parts), value: fill(t.chartPage.download.report.settings.calculatedOnValue, parts) };
}

// ---------------------------------------------------------------- shared pieces

const ordinal = (n: number, t: Messages) => t.chart.southChart.ordinals[n - 1]!;
const upper = (s: string) => s.toLocaleUpperCase("en");

/** A reading as on screen: title, the nutshell (Fraunces), the body; the title may carry " · Now". */
function readingBoxes(b: ReadingBlockView, section: SectionId, m: PdfMeasure, gap = 12, mark?: string): Box[] {
  const boxes: Box[] = [];
  boxes.push(...textBoxes(mark ? `${b.title}${mark}` : b.title, S.readingTitle, section, m, { gap, glue: true, tag: `reading:${b.key}:title` }));
  if (b.nutshell) boxes.push(...textBoxes(b.nutshell, S.nutshell, section, m, { gap: 3, glue: true, tag: `reading:${b.key}:nutshell` }));
  boxes.push(...textBoxes(b.body, S.body, section, m, { gap: 3, tag: `reading:${b.key}:body` }));
  return boxes;
}

/** The whole-chart line, where the screen shows it (never above one-liners only). */
function reminderBoxes(src: ReadingSource, section: SectionId, m: PdfMeasure, gap: number): Box[] {
  const r = reminderOf(src);
  return r ? textBoxes(r, S.small, section, m, { gap, tag: "reminder" }) : [];
}

/** Eyebrow (gold capitals) + title, glued, optionally starting a page. */
function headBoxes(eyebrow: string | null, title: string, section: SectionId, m: PdfMeasure, opts: { gap?: number; pageBreak?: boolean } = {}): Box[] {
  const out: Box[] = [];
  if (eyebrow) out.push(...textBoxes(upper(eyebrow), S.eyebrow, section, m, { gap: opts.gap ?? 0, glue: true, pageBreak: opts.pageBreak, tag: "eyebrow" }));
  out.push(...textBoxes(title, S.title, section, m, { gap: eyebrow ? 6 : (opts.gap ?? 0), glue: true, pageBreak: !eyebrow && opts.pageBreak, tag: "title" }));
  return out;
}

/** A row of small bordered tiles (label above value), as the house tiles and the cover's fact tiles. */
function tileRow(
  cells: { label: string; value: string; sub?: string }[],
  section: SectionId,
  m: PdfMeasure,
  o: { gap: number; cols: number; colGap: number; pad: [number, number]; radius: number; label: TextStyle; value: TextStyle; sub?: TextStyle; valueGap?: number },
): Box {
  const w = (CONTENT_W - o.colGap * (o.cols - 1)) / o.cols;
  const inner = w - 2 * o.pad[1];
  const stacks = cells.map((c, i) => {
    const x = SIDE + i * (w + o.colGap) + o.pad[1];
    const parts = [
      { text: c.label, style: o.label },
      { text: c.value, style: o.value, gap: o.valueGap ?? 1 },
      ...(c.sub && o.sub ? [{ text: c.sub, style: o.sub, gap: 1 }] : []),
    ];
    return stackLines(parts, x, inner, m);
  });
  const h = Math.max(...stacks.map((s) => s.h)) + 2 * o.pad[0];
  const ops: PdfOp[] = [];
  stacks.forEach((s, i) => {
    ops.push({ op: "rect", x: SIDE + i * (w + o.colGap), y: 0, w, h, r: o.radius, stroke: "line", lineWidth: 1 });
    for (const op of s.ops) ops.push(op.op === "text" ? { ...op, y: op.y + o.pad[0] } : op);
  });
  return { h, gap: o.gap, section, ops };
}

// ---------------------------------------------------------------- the cover (page 1)

/** The logo's Mark beside "Jathag" on the cover: the word's size, a third of it apart (D-278). */
export const COVER_MARK = { size: 22, gap: 7 } as const;

function coverPage(input: ReportInput, m: PdfMeasure, layoutName: string): { ops: PdfOp[]; tocTop: number } {
  const { result, t } = input;
  const r = t.chartPage.download.report;
  const model = chartImageModel({ result: input.result, birth: input.birth, owner: input.owner, second: input.second, style: input.style, t, timeFormat: input.timeFormat });
  const ops: PdfOp[] = [];
  let y = COVER_TOP;
  const put = (text: string, style: TextStyle, tag: string) => {
    ops.push(textOp(text, style, SIDE, baselineIn(y, style.line, style.size), m, "left", tag));
    y += style.line;
  };
  // The logo lockup (spec §13.4, D-278): the Mark 22 px (vector, from lib/logo.ts) + "Jathag" Fraunces 22,
  // both accent, left-aligned. Same line height as before, so nothing below moves.
  ops.push({ op: "chart", x: SIDE, y: y + (S.brand.line - COVER_MARK.size) / 2, scale: COVER_MARK.size / LOGO_GRID, ops: markOps("accent") });
  ops.push(textOp(t.header.wordmark, S.brand, SIDE + COVER_MARK.size + COVER_MARK.gap, baselineIn(y, S.brand.line, S.brand.size), m, "left", "brand"));
  y += S.brand.line;
  y += 4;
  put(r.eyebrow, S.eyebrow, "eyebrow");
  y += 8;
  for (const line of wrap(layoutName, S.name, CONTENT_W, m)) put(line, S.name, "name");
  y += 4;
  for (const line of wrap(model.details, S.details, CONTENT_W, m)) put(line, S.details, "details");
  y += 4;
  // "Calculated on": one line of fixed height, never wrapped (see the file header).
  put(calculatedOnLine(calculatedOn(input), t), S.small, "calculatedOn");
  // A dasha year that is not the default (0.8.2, spec §12.1 item 4): one more line under it. Its text
  // depends only on the setting, so the layout is the same at counting and at making.
  const days = nonDefaultDashaYear(result.settings.dashaYear);
  if (days) for (const line of wrap(fill(r.notDefault, { days }), S.small, CONTENT_W, m)) put(line, S.small, "notDefault");

  // The two charts at 320 px, side by side (the Rasi, then the second chart shown), from the image's steps.
  y += 28;
  const size = 320;
  model.charts.forEach((c, i) => {
    ops.push({ op: "chart", x: i === 0 ? SIDE : SIDE + CONTENT_W - size, y, scale: size / 400, ops: chartDrawingOps(c, i) });
  });
  y += size + 10;
  for (const line of wrap(model.index, S.index, CONTENT_W, m)) put(line, S.index, "index");

  // The three fact tiles (always the D1, as on screen).
  y += 22;
  const chart = result.chart;
  const la = chart.bodies.La;
  const dg = degreeInSign(la.lon, la.sign);
  const moon = moonFacts(chart, t.chart);
  const f = t.chartPage.chart.factsPhone;
  const tiles = tileRow(
    [
      { label: f.lagna, value: fill(r.tiles.lagnaValue, { sign: signName(la.sign, t), degree: `${dg.deg}°${dg.min}′` }), sub: fill(r.tiles.lagnaSub, { nakshatra: t.chart.nakshatras[la.nakshatra - 1]!, pada: la.pada }) },
      { label: f.moon, value: moon.sign, sub: r.tiles.moonSub },
      { label: f.star, value: moon.nakshatra, sub: fill(r.tiles.starSub, { pada: moon.pada }) },
    ],
    "words",
    m,
    { gap: 0, cols: 3, colGap: 12, pad: [12, 14], radius: 10, label: S.coverLabel, value: S.coverValue, sub: S.coverLabel, valueGap: 2 },
  );
  for (const op of tiles.ops) ops.push(shiftOp(op, y));
  y += tiles.h + 30;
  return { ops, tocTop: y };
}

const shiftOp = (op: PdfOp, dy: number): PdfOp =>
  op.op === "line" ? { ...op, y1: op.y1 + dy, y2: op.y2 + dy } : { ...op, y: op.y + dy };

/** "In this report": the sections with their first page. */
function tocOps(rows: { label: string; page: number }[], top: number, t: Messages, m: PdfMeasure): PdfOp[] {
  const ops: PdfOp[] = [];
  const head = subHeadingBox(t.chartPage.download.report.contents, "words", m, 0);
  for (const op of head.ops) ops.push(shiftOp(op, top));
  let y = top + head.h + 8 - 7;
  rows.forEach((row, i) => {
    const h = S.toc.line + 14;
    const label = fitOneLine(row.label, S.toc, CONTENT_W - 60, m);
    ops.push(textOp(label, S.toc, SIDE, baselineIn(y + 7, S.toc.line, S.toc.size), m, "left", `toc:${i}`));
    ops.push(textOp(String(row.page), S.tocPage, SIDE + CONTENT_W, baselineIn(y + 7, S.toc.line, S.toc.size), m, "right", `toc-page:${i}`));
    if (i < rows.length - 1) ops.push({ op: "line", x1: SIDE, y1: y + h, x2: SIDE + CONTENT_W, y2: y + h, colour: "line", width: 1 });
    y += h;
  });
  return ops;
}

// ---------------------------------------------------------------- the sections

function wordsBoxes(input: ReportInput, m: PdfMeasure): Box[] {
  const { result, src, t } = input;
  const v = chartWordsView(result.chart, src, t);
  return [
    ...headBoxes(null, t.readings.chartWords, "words", m, { pageBreak: true }),
    ...reminderBoxes(src, "words", m, 10),
    ...v.blocks.flatMap((b, i) => readingBoxes(b, "words", m, i === 0 ? 14 : 18)),
  ];
}

function houseBoxes(input: ReportInput, ctx: ListContext, m: PdfMeasure): Box[] {
  const { result, src, t, choices } = input;
  const r = t.chartPage.download.report;
  const c = t.houseCard;
  const chart = result.chart;
  const out: Box[] = [];
  [...choices.houses].sort((a, b) => a - b).forEach((h, n) => {
    const view = houseCardView("d1", h, ctx);
    const rv = houseReadingsView(h, result, src, t);
    const sec: SectionId = "houses";
    out.push(...headBoxes(fill(r.house.eyebrow, { house: ordinal(h, t), sign: view.signName }), view.title, sec, m, { gap: n === 0 ? 0 : 40, pageBreak: n === 0 }));
    if (view.meaning) out.push(...textBoxes(view.meaning, S.meaning, sec, m, { gap: 6, glue: true }));
    if (view.description) out.push(...textBoxes(view.description, S.description, sec, m, { gap: 6 }));
    if (view.healthNote) out.push(...textBoxes(view.healthNote, S.small, sec, m, { gap: 6, tag: "health" }));
    const lookers = lookedAtBy(chart, h);
    const lordIn = chart.bodies[view.lord].house;
    out.push(
      tileRow(
        [
          { label: c.tiles.sign, value: view.signName },
          { label: c.tiles.lord, value: fill(r.house.lordTile, { planet: grahaName(view.lord, t), house: ordinal(lordIn, t) }) },
          { label: r.house.planetsHere, value: view.tiles!.planets },
          { label: r.house.lookedAt, value: lookers.length ? GRAHA_ORDER.filter((g) => lookers.includes(g)).map((g) => grahaName(g, t)).join(", ") : c.tiles.none },
        ],
        sec,
        m,
        { gap: 14, cols: 4, colGap: 8, pad: [8, 10], radius: 8, label: S.tileLabel, value: S.tileValue },
      ),
    );
    out.push(...reminderBoxes(src, sec, m, 16));
    out.push(subHeadingBox(c.planets.heading, sec, m, 14));
    if (rv.planets.length === 0) out.push(...textBoxes(c.planets.none, S.body, sec, m, { gap: 10 }));
    rv.planets.forEach((p) => p.blocks.forEach((b) => out.push(...readingBoxes(b, sec, m))));
    if (rv.together.length) {
      out.push(subHeadingBox(c.together, sec, m, 18));
      rv.together.forEach((b) => out.push(...readingBoxes(b, sec, m)));
    }
    out.push(subHeadingBox(view.lordHeading!, sec, m, 18));
    out.push(...textBoxes(view.lordText, S.meaning, sec, m, { gap: 8, glue: !!rv.lord }));
    if (rv.lord) out.push(...readingBoxes(rv.lord, sec, m, 10));
  });
  return out;
}

/** Houses with readings off: one table of the chosen houses (board PdfFactsHouses, spec §13.7). */
function houseTableBoxes(input: ReportInput, ctx: ListContext, m: PdfMeasure): Box[] {
  const { result, t, choices } = input;
  const r = t.chartPage.download.report;
  const f = r.factsHouses;
  const chart = result.chart;
  const sec: SectionId = "houses";
  const names = (gs: readonly GrahaCode[]) => (gs.length ? GRAHA_ORDER.filter((g) => gs.includes(g)) : []);
  const rows = [...choices.houses]
    .sort((a, b) => a - b)
    .map((h) => {
      const view = houseCardView("d1", h, ctx);
      const occupants = chart.houses[h - 1]!.occupants as readonly string[];
      const here = names(occupants.filter((g) => g !== "La") as GrahaCode[]).map((g) => {
        // "(R)" as in the drawings: never on Rahu or Ketu.
        const retro = g !== "Ra" && g !== "Ke" && chart.bodies[g].retrograde;
        return retro ? fill(f.retrograde, { planet: grahaName(g, t) }) : grahaName(g, t);
      });
      const lookers = names(lookedAtBy(chart, h)).map((g) => grahaName(g, t));
      return [
        ordinal(h, t),
        view.signName,
        fill(r.house.lordTile, { planet: grahaName(view.lord, t), house: ordinal(chart.bodies[view.lord].house, t) }),
        here.length ? here.join(", ") : t.houseCard.tiles.none,
        lookers.length ? lookers.join(", ") : t.houseCard.tiles.none,
      ];
    });
  const c = f.columns;
  return [
    ...headBoxes(f.eyebrow, f.title, sec, m, { pageBreak: true }),
    ...tableBoxes(
      [
        { head: c.house, w: 60 },
        { head: c.sign, w: 100 },
        { head: c.lord, w: 150 },
        { head: c.planets, w: 140 },
        { head: c.lookedAt, w: 130 },
      ],
      rows,
      sec,
      m,
      16,
    ),
    ...textBoxes(f.note, S.small, sec, m, { gap: 10, tag: "houses-note" }),
  ];
}

/**
 * A period's length on the birth clock (spec §13.7): whole years and months between its start and end dates
 * ("2 years 4 months", "3 years", "11 months"), under one month the days ("12 days").
 */
export function periodLength(startUtc: string, endUtc: string, offsetSeconds: number, t: Messages): string {
  const w = t.chartPage.download.report.dasha.length;
  const a = dateOnBirthClock(startUtc, offsetSeconds);
  const b = dateOnBirthClock(endUtc, offsetSeconds);
  const months = (b.year - a.year) * 12 + (b.month - a.month) - (b.day < a.day ? 1 : 0);
  if (months < 1) {
    const days = Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
    return fill(days === 1 ? w.day : w.days, { n: days });
  }
  const y = Math.floor(months / 12);
  const mo = months % 12;
  const parts: string[] = [];
  if (y) parts.push(fill(y === 1 ? w.year : w.years, { n: y }));
  if (mo) parts.push(fill(mo === 1 ? w.month : w.months, { n: mo }));
  return parts.join(" ");
}

function dashaBoxes(input: ReportInput, ctx: ListContext, m: PdfMeasure): Box[] {
  const { result, src, t, choices } = input;
  const r = t.chartPage.download.report;
  const pc = t.periodCard;
  const rows = mahaRows(ctx);
  const out: Box[] = [];
  [...choices.dashas].sort((a, b) => a - b).forEach((i, n) => {
    const row = rows[i]!;
    const sec: SectionId = "dashas";
    const lord = row.lord;
    out.push(...headBoxes(fill(r.dasha.eyebrow, { status: pc.status[row.status] }), fill(pc.mahaTitle, { planet: row.lordName }), sec, m, { gap: n === 0 ? 0 : 40, pageBreak: n === 0 }));
    const summary = fill(pc.summary, { dates: row.range, length: row.length, ages: row.ages });
    out.push(...textBoxes(row.progress ? fill(r.dasha.through, { summary, percent: row.progress.percent }) : summary, { ...S.meaning, features: ["tnum"] }, sec, m, { gap: 6, glue: true, tag: "summary" }));
    // The "why": this Mahadasha, and where its planet sits and what it rules (the period card's facts).
    const pic = planetInChart(lord, ctx);
    const name = grahaName(lord, t);
    const first = fill(row.status === "now" ? t.readings.why.mahadashaNow : t.readings.why.mahadashaOf, { name });
    const P = capitalise(planetRef(lord, t));
    const rules = pic.rules.map((x) => x.ordinal);
    const second = rules.length
      ? fill(r.dasha.rulesSits, {
          Planet: P,
          houses: rules.length === 1 ? fill(r.dasha.housesOne, { first: rules[0]! }) : fill(r.dasha.housesTwo, { first: rules[0]!, second: rules[1]! }),
          house: pic.sits.ordinal,
        })
      : fill(r.dasha.sits, { Planet: P, house: pic.sits.ordinal });
    out.push(...textBoxes(`${first} ${second}`, S.small, sec, m, { gap: 6, tag: "why" }));
    const maha = result.dashas.vimshottari.mahadashas[i]!;
    const cur = result.dashas.current.antardasha?.path;
    if (!choices.readings) {
      // Facts only (board PdfFactsDasha): the nine Antardashas as a table of dates and lengths, the running one
      // tinted with "<planet> · now".
      out.push(subHeadingBox(fill(r.dasha.antarHeading, { planet: name }), sec, m, 16, "tier-2"));
      const col = r.dasha.columns;
      const nowAt = maha.antardashas.findIndex((_, ai) => !!cur && cur[0] === i && cur[1] === ai);
      out.push(
        ...tableBoxes(
          [
            { head: col.antardasha, w: 110 },
            { head: col.dates, w: 230, num: true },
            { head: col.length, w: 120, num: true },
          ],
          maha.antardashas.map((a, ai) => [
            grahaName(a.lord as GrahaCode, t) + (ai === nowAt ? pc.nowSuffix : ""),
            fill(t.lists.dateRange, { start: ctx.date(a.start), end: ctx.date(a.end) }),
            periodLength(a.start, a.end, result.clock.utcOffsetSeconds, t),
          ]),
          sec,
          m,
          6,
          nowAt >= 0 ? { tint: nowAt } : {},
        ),
      );
      return;
    }
    const v = periodCardReadingsView(result, [i], src, t);
    out.push(...reminderBoxes(src, sec, m, 14));
    v?.blocks.forEach((b) => out.push(...readingBoxes(b, sec, m)));
    // "Antardashas in the <planet> Mahadasha": the term text, then nine rows (dates left, one-liner right).
    out.push(subHeadingBox(fill(r.dasha.antarHeading, { planet: name }), sec, m, 16, "tier-2"));
    const term = termOf(src, "antardasha");
    if (term) out.push(...textBoxes(term.body, S.small, sec, m, { gap: 6, glue: true, tag: "term" }));
    maha.antardashas.forEach((a, ai) => {
      const now = !!cur && cur[0] === i && cur[1] === ai;
      const ad = a.lord as GrahaCode;
      const one = periodCardReadingsView(result, [i, ai], src, t)?.blocks[0];
      const pad = now ? 8 : 0;
      const leftW = 170;
      const left = stackLines(
        [
          { text: grahaName(ad, t) + (now ? pc.nowSuffix : ""), style: S.rowName },
          { text: fill(t.lists.dateRange, { start: ctx.date(a.start), end: ctx.date(a.end) }), style: S.rowDates, gap: 1 },
        ],
        SIDE + pad,
        leftW,
        m,
      );
      const right = stackLines([{ text: one?.body ?? "", style: S.rowText }], SIDE + pad + leftW + 14, CONTENT_W - 2 * pad - leftW - 14, m);
      const h = Math.max(left.h, right.h) + 10;
      const ops: PdfOp[] = [];
      if (now) ops.push({ op: "rect", x: SIDE, y: 0, w: CONTENT_W, h, r: 6, fill: "accent-soft" });
      ops.push({ op: "line", x1: SIDE, y1: 0, x2: SIDE + CONTENT_W, y2: 0, colour: "line", width: 1 });
      for (const op of [...left.ops, ...right.ops]) ops.push(shiftOp(op, 5));
      out.push({ h, gap: ai === 0 ? 4 : 0, section: sec, ops });
    });
  });
  return out;
}

function sadeSatiBoxes(input: ReportInput, ctx: ListContext, m: PdfMeasure): Box[] {
  const { result, src, t } = input;
  const sec: SectionId = "sadeSati";
  const ss = t.chartPage.sadeSati;
  const pc = t.periodCard;
  const views = sadeSatiPeriodViews(ctx);
  const rows = sadeSatiRows(ctx);
  const st = result.transits.sadeSati.status;
  const out: Box[] = [];
  const title = views.length === 1 ? ss.allTitleOne : fill(ss.allTitle, { count: views.length });
  out.push(...headBoxes(ss.eyebrow, views.length ? title : t.lists.sadeSati.none, sec, m, { pageBreak: true }));
  if (input.choices.readings) out.push(...textBoxes(ss.oneLiner, S.description, sec, m, { gap: 8 }));
  views.forEach((v, i) => {
    const row = rows[i]!;
    const now = st.current?.index === i && st.phase !== "none" ? st.phase : null;
    const parts = [
      { text: v.range, style: { ...S.minor, features: ["tnum"] } as TextStyle },
      { text: [row.statusText, row.length, row.ages].filter(Boolean).join(" · "), style: S.rowDates, gap: 1 },
      ...v.phases.map((p, k) => ({ text: p.text + (now === p.phase ? ` · ${pc.status.now}` : ""), style: { ...S.rowText, features: ["tnum"] } as TextStyle, gap: k === 0 ? 6 : 1 })),
    ];
    const pad = now ? 8 : 0;
    const s = stackLines(parts, SIDE + pad, CONTENT_W - 2 * pad, m);
    const h = s.h + 16;
    const ops: PdfOp[] = [];
    if (now) ops.push({ op: "rect", x: SIDE, y: 0, w: CONTENT_W, h, r: 6, fill: "accent-soft" });
    ops.push({ op: "line", x1: SIDE, y1: 0, x2: SIDE + CONTENT_W, y2: 0, colour: "line", width: 1 });
    for (const op of s.ops) ops.push(shiftOp(op, 8));
    out.push({ h, gap: i === 0 ? 14 : 0, section: sec, ops });
  });
  if (!input.choices.readings) return out;
  // The three phase readings once, the running phase marked "Now" (the Sade Sati card's group).
  const idx = st.current?.index ?? st.next?.index ?? 0;
  const v = sadeSatiCardReadingsView(result, idx, src, t);
  out.push(subHeadingBox(t.readings.phaseGroup, sec, m, 24));
  const term = termOf(src, "sade_sati");
  if (term) out.push(...textBoxes(term.body, S.small, sec, m, { gap: 6, tag: "term" }));
  out.push(...reminderBoxes(src, sec, m, 6));
  const phases = ["rising", "peak", "setting"] as const;
  v.blocks.forEach((b, k) => out.push(...readingBoxes(b, sec, m, 12, v.now === phases[k] && st.current?.index === idx ? ` · ${pc.status.now}` : undefined)));
  return out;
}

interface TableStyles {
  head: TextStyle;
  first: TextStyle;
  cell: TextStyle;
  num: TextStyle;
}
const TABLE: TableStyles = { head: S.head, first: S.minor, cell: S.cell, num: S.cellNum };
/** The smaller type of the wide tables (Planet positions with eleven columns, board PdfPositionsB). */
const SMALL_TABLE: TableStyles = {
  head: { ...S.head, size: 11, line: 15 },
  first: { ...S.minor, size: 11.5, line: 16 },
  cell: { ...S.cell, size: 11.5, line: 16 },
  num: { ...S.cellNum, size: 11.5, line: 16 },
};

/** A table: a header row, then one box per row (never split). `tint` = the index of a row tinted accent-soft. */
function tableBoxes(
  cols: { head: string; w: number; num?: boolean }[],
  rows: string[][],
  sec: SectionId,
  m: PdfMeasure,
  gap: number,
  opts: { styles?: TableStyles; tint?: number } = {},
): Box[] {
  const st = opts.styles ?? TABLE;
  const total = cols.reduce((a, c) => a + c.w, 0);
  const scale = CONTENT_W / total;
  const xs: number[] = [];
  cols.reduce((x, c) => (xs.push(x), x + c.w * scale), SIDE);
  const pad = (tinted: boolean) => (tinted ? 8 : 0);
  const cell = (texts: string[], styleOf: (i: number) => TextStyle, rule: boolean, gapBefore: number, glue: boolean, tinted = false): Box => {
    const stacks = texts.map((tx, i) => stackLines([{ text: tx, style: styleOf(i) }], xs[i]! + (i === 0 ? pad(tinted) : 0), cols[i]!.w * scale - 8 - (i === 0 ? pad(tinted) : 0), m));
    const h = Math.max(...stacks.map((s) => s.h)) + 10;
    const ops: PdfOp[] = [];
    if (tinted) ops.push({ op: "rect", x: SIDE, y: 0, w: CONTENT_W, h, r: 6, fill: "accent-soft" });
    ops.push(...stacks.flatMap((s) => s.ops.map((op) => shiftOp(op, 5))));
    if (rule) ops.push({ op: "line", x1: SIDE, y1: h, x2: SIDE + CONTENT_W, y2: h, colour: "line", width: 1 });
    return { h, gap: gapBefore, glue, section: sec, ops };
  };
  return [
    cell(cols.map((c) => c.head), () => st.head, true, gap, true),
    ...rows.map((r, k) => cell(r, (i) => (cols[i]!.num ? st.num : i === 0 ? st.first : st.cell), k < rows.length - 1, 0, false, k === opts.tint)),
  ];
}

function transitBoxes(input: ReportInput, ctx: ListContext, m: PdfMeasure): Box[] {
  const { result, src, t } = input;
  const sec: SectionId = "transits";
  const tr = t.chartPage.transits;
  const lt = t.lists.transits;
  const out: Box[] = [...headBoxes(tr.eyebrow, tr.heading, sec, m, { pageBreak: true })];
  if (input.choices.readings) out.push(...textBoxes(tr.oneLiner, S.description, sec, m, { gap: 8 }));
  out.push(...textBoxes(fill(lt.positionsCaption, { date: ctx.date(result.transits.asOf) }), S.small, sec, m, { gap: 14, glue: true }));
  out.push(
    ...tableBoxes(
      [{ head: lt.columns.planet, w: 120 }, { head: lt.columns.sign, w: 130 }, { head: lt.columns.fromMoon, w: 140, num: true }, { head: lt.columns.fromLagna, w: 140, num: true }, { head: lt.columns.retrograde, w: 110 }],
      positionRows(ctx).map((p) => [p.name, p.sign, p.fromMoon, p.fromLagna, p.retrograde]),
      sec,
      m,
      6,
    ),
  );
  if (input.choices.readings) {
    out.push(subHeadingBox(t.readings.slowGroup, sec, m, 24));
    slowTransitReadings(result, src, t).forEach((b) => out.push(...readingBoxes(b, sec, m, 10)));
  }
  out.push(subHeadingBox(tr.strip.title, sec, m, 24));
  (["Sa", "Ju", "nodes"] as SignChangeChoice[]).forEach((key, k) => {
    out.push(...textBoxes(tr.strip.names[key], S.minor, sec, m, { gap: k === 0 ? 10 : 14, glue: true }));
    const lines = signChangeLines(ctx, key);
    if (!lines.length) out.push(...textBoxes(lt.noSignChanges, S.rowText, sec, m, { gap: 2 }));
    for (const l of lines) out.push(...textBoxes(l.text, { ...S.rowText, features: ["tnum"] }, sec, m, { gap: 2, tag: `change:${key}` }));
  });
  return out;
}

function panchangaBoxes(input: ReportInput, m: PdfMeasure): Box[] {
  const { result, t, birth } = input;
  const sec: SectionId = "panchanga";
  const p = t.chartPage.panchanga;
  const v = panchangaView(result, t, birth.date, input.timeFormat);
  const out: Box[] = [...headBoxes(p.eyebrow, p.heading, sec, m, { pageBreak: true })];
  if (input.choices.readings) out.push(...textBoxes(p.oneLiner, S.description, sec, m, { gap: 8 }));
  if (v.kind === "missing") return [...out, ...textBoxes(v.text, S.body, sec, m, { gap: 14 })];
  for (let k = 0; k < v.tiles.length; k += 3) {
    const cells = v.tiles.slice(k, k + 3).map((tile) => ({ label: tile.label, value: tile.value, sub: [tile.line, tile.extra].filter(Boolean).join(" ") }));
    out.push(tileRow(cells, sec, m, { gap: k === 0 ? 14 : 10, cols: 3, colGap: 10, pad: [12, 14], radius: 10, label: S.coverLabel, value: { ...S.coverValue, size: 18, line: 24 }, sub: S.coverLabel, valueGap: 2 }));
  }
  if (v.sunrise) out.push(...textBoxes(v.sunrise, S.note, sec, m, { gap: 12, tag: "sunrise" }));
  return out;
}

function positionBoxes(input: ReportInput, m: PdfMeasure): Box[] {
  const { result, t } = input;
  const sec: SectionId = "positions";
  const p = t.chartPage.planets;
  const col = t.chart.columns;
  const rp = t.chartPage.download.report.positions;
  const out: Box[] = [...headBoxes(p.eyebrow, p.heading, sec, m, { pageBreak: true })];
  if (input.choices.readings) out.push(...textBoxes(p.oneLiner, S.description, sec, m, { gap: 8 }));
  const chart = result.chart;
  // "Star lord" (the nakshatra's lord) and "Rules" (the houses it rules, house order; none for Rahu, Ketu and
  // the Lagna) in both modes (D-286 item 3). The rows are the planet table's, in its order.
  const rows = tableRows(chart, t.chart);
  out.push(
    ...tableBoxes(
      [
        { head: col.body, w: 62 },
        { head: col.sign, w: 76 },
        { head: col.degree, w: 68, num: true },
        { head: p.nakshatraPada, w: 104 },
        { head: rp.starLord, w: 60 },
        { head: col.house, w: 44, num: true },
        { head: rp.rules, w: 60, num: true },
        { head: col.dignity, w: 74 },
        { head: col.retrograde, w: 72 },
        { head: col.combust, w: 62 },
      ],
      rows.map((r) => {
        const code = r.code;
        const body = chart.bodies[code];
        const rules = code === "La" ? [] : chart.houses.filter((h) => h.lord === code).map((h) => ordinal(h.house, t));
        return [r.name, r.sign, r.degree, `${r.nakshatra} · ${r.pada}`, grahaName(body.nakshatraLord as GrahaCode, t), r.house, rules.length ? rules.join(", ") : t.chart.notApplicable, r.dignity, r.retrograde, r.combust];
      }),
      sec,
      m,
      14,
      { styles: SMALL_TABLE },
    ),
  );
  out.push(...textBoxes(t.chart.methodLine, S.note, sec, m, { gap: 12 }));
  out.push(...textBoxes(settingsLine(result.settings, t.chart), S.note, sec, m, { gap: 2 }));
  return out;
}

/** A divisional chart's approved note (§7.5) without its bold title: the chart's name is printed above it. */
export function chartNote(kind: PdfChartKind, t: Messages): string {
  const c = t.chartPage.chart;
  const text = kind === "d9" ? c.navamsaNotice : c.vargaNotices[kind];
  return text.replace(/^\[[^\]]*\]\s*/, "");
}

/** The charts on one page: 2 × 2 (board PdfChartsB). */
export const CHARTS_PER_PAGE = 4;
const CHART = { size: 320, colGap: 22, rowGap: 26, nameGap: 6, noteGap: 10, noteMinLines: 3 } as const;
const chartNameStyle: TextStyle = { font: "figtree-semibold", size: 14, line: 20, colour: "ink" };
const chartNoteStyle: TextStyle = { font: "figtree", size: 11.5, line: 16, colour: "muted" };
const chartIndexStyle: TextStyle = { font: "figtree", size: 11, line: 15, colour: "muted" };

/**
 * The Divisional charts section (spec §13.7, D-286 item 4): a new page, eyebrow and title, then the chosen
 * charts in the dropdown's order, four to a page (two rows of two, a row never split), each with its name as in
 * the dropdown ("Hora (D-2)"), its note and the drawing in the chosen format (the cover's drawing steps; the
 * Lagna box tinted, houses from that chart's own Lagna); the index line under each page's charts.
 */
function chartBoxes(input: ReportInput, kinds: readonly PdfChartKind[], m: PdfMeasure): Box[] {
  const { result, t, style } = input;
  const r = t.chartPage.download.report.charts;
  const sec: SectionId = "charts";
  const cellW = (CONTENT_W - CHART.colGap) / 2;
  const out: Box[] = [...headBoxes(r.eyebrow, r.title, sec, m, { pageBreak: true })];
  for (let p = 0; p < kinds.length; p += CHARTS_PER_PAGE) {
    const page = kinds.slice(p, p + CHARTS_PER_PAGE);
    for (let row = 0; row < page.length; row += 2) {
      const pair = page.slice(row, row + 2);
      const notes = pair.map((k) => wrap(chartNote(k, t), chartNoteStyle, cellW, m));
      const noteLines = Math.max(CHART.noteMinLines, ...notes.map((n) => n.length));
      const chartTop = chartNameStyle.line + CHART.nameGap + noteLines * chartNoteStyle.line + CHART.noteGap;
      const ops: PdfOp[] = [];
      pair.forEach((kind, k) => {
        const x = SIDE + k * (cellW + CHART.colGap);
        const n = p + row + k;
        ops.push(textOp(chartTitle(kind, t.chart), chartNameStyle, x, baselineIn(0, chartNameStyle.line, chartNameStyle.size), m, "left", `chart-name:${kind}`));
        notes[k]!.forEach((line, j) =>
          ops.push(textOp(line, chartNoteStyle, x, baselineIn(chartNameStyle.line + CHART.nameGap + j * chartNoteStyle.line, chartNoteStyle.line, chartNoteStyle.size), m, "left", `chart-note:${kind}`)),
        );
        // Drawing indexes from 2 on (the cover's two charts are 0 and 1), so every chart's tags differ.
        ops.push({ op: "chart", x, y: chartTop, scale: CHART.size / 400, ops: chartDrawingOps(imageChart(result, kind, style, t.chart), 2 + n) });
      });
      out.push({ h: chartTop + CHART.size, gap: row === 0 ? 16 : CHART.rowGap, ...(row === 0 && p > 0 ? { pageBreak: true } : {}), section: sec, ops });
    }
    out.push(...textBoxes(r.index, chartIndexStyle, sec, m, { gap: 14, tag: "chart-index" }));
  }
  return out;
}

/** The last page (board PdfEnd): settings used, the disclaimer in short, then in the small note style the
 *  "Still improving." note (D-275; under the disclaimer since the founder's check of 0.8.5.B) and the pointer
 *  to the full texts, the closing line. */
function endBoxes(input: ReportInput, m: PdfMeasure, disclaimer: readonly string[]): Box[] {
  const { result, t, birth } = input;
  const r = t.chartPage.download.report;
  const st = r.settings;
  const sec: SectionId = "end";
  const s = result.settings;
  const rows: [string, string, boolean?][] = [
    [st.zodiac, st.sidereal],
    [st.ayanamsa, (st.ayanamsas as Record<string, string>)[s.ayanamsa] ?? s.ayanamsa],
    [st.houses, (st.houseSystems as Record<string, string>)[s.houseSystem] ?? s.houseSystem],
    [st.nodes, (st.nodeTypes as Record<string, string>)[s.node] ?? s.node],
    [st.dashas, fill(nonDefaultDashaYear(s.dashaYear) ? st.dashasValueNotDefault : st.dashasValue, { days: s.dashaYear })],
    [st.calculations, fill(st.calculationsValue, { version: result.engineVersion })],
    [st.place, fill(st.placeValue, { place: birthPlaceLabel(birth, t), coordinates: `${formatCoordinate(result.place.lat, "lat")}, ${formatCoordinate(result.place.lng, "lng")}` })],
    [st.clock, fill(st.clockValue, { clock: clockUsed(result.clock, t.chart) })],
    [st.calculatedOn, calculatedOnValue(calculatedOn(input), t), true],
  ];
  const out: Box[] = [...textBoxes(st.heading, S.title, sec, m, { pageBreak: true, glue: true, tag: "title" })];
  rows.forEach(([k, v, fixed], i) => {
    const keyW = 170;
    const valW = CONTENT_W - keyW - 16;
    // "Calculated on" is one line of fixed height (never wrapped, see the file header).
    const lines = fixed ? [v] : wrap(v, S.kvValue, valW, m);
    const h = lines.length * S.kvValue.line + 14;
    const ops: PdfOp[] = [textOp(k, S.kvKey, SIDE, baselineIn(7, S.kvKey.line, S.kvKey.size), m, "left", `kv:${i}`)];
    lines.forEach((line, j) => ops.push(textOp(line, S.kvValue, SIDE + keyW + 16, baselineIn(7 + j * S.kvValue.line, S.kvValue.line, S.kvValue.size), m, "left", `kv-value:${i}`)));
    ops.push({ op: "line", x1: SIDE, y1: h, x2: SIDE + CONTENT_W, y2: h, colour: "line", width: 1 });
    out.push({ h, gap: i === 0 ? 10 : 0, section: sec, ops });
  });
  out.push(...textBoxes(r.disclaimerHeading, S.title2, sec, m, { gap: 28, glue: true, tag: "title" }));
  disclaimer.forEach((line, i) => {
    const lines = wrap(line, S.body, CONTENT_W - 20, m);
    const ops: PdfOp[] = [{ op: "rect", x: SIDE + 6, y: S.body.line / 2 - 2, w: 4, h: 4, r: 2, fill: "ink" }];
    lines.forEach((l, j) => ops.push(textOp(l, S.body, SIDE + 20, baselineIn(j * S.body.line, S.body.line, S.body.size), m, "left", "disclaimer")));
    out.push({ h: lines.length * S.body.line, gap: i === 0 ? 8 : 6, section: sec, ops });
  });
  out.push(...textBoxes(r.noteHeading, S.noteStrong, sec, m, { gap: 12, glue: true, tag: "note" }));
  out.push(...textBoxes(r.noteText, S.note, sec, m));
  out.push(...textBoxes(r.disclaimerPointer, S.note, sec, m, { gap: 8 }));
  out.push(...textBoxes(r.closing, S.note, sec, m, { gap: 28, tag: "closing" }));
  return out;
}

// ---------------------------------------------------------------- the whole report

export function sectionLabel(section: SectionId, t: Messages): string {
  const rows = t.chartPage.download.pdf.rows;
  switch (section) {
    case "words":
      return rows.words.title;
    case "houses":
      return rows.houses.title;
    case "dashas":
      return rows.dashas.title;
    case "sadeSati":
      return rows.sadeSati.title;
    case "transits":
      return rows.transits.title;
    case "panchanga":
      return rows.panchanga.title;
    case "positions":
      return rows.positions.title;
    case "charts":
      return rows.charts.title;
    case "end":
      return t.chartPage.download.report.settingsRunning;
  }
}

function tocLabel(section: SectionId, input: ReportInput): string {
  const { t, choices, result } = input;
  const r = t.chartPage.download.report;
  if (section === "houses")
    return choices.houses.length === 12 ? r.contentsHousesAll : fill(r.contentsHousesSome, { houses: joinNames([...choices.houses].sort((a, b) => a - b).map((h) => ordinal(h, t)), t) });
  if (section === "dashas") {
    const names = [...choices.dashas].sort((a, b) => a - b).map((i) => grahaName(result.dashas.vimshottari.mahadashas[i]!.lord as GrahaCode, t));
    return names.length === 1 ? fill(r.contentsDasha, { planet: names[0]! }) : fill(r.contentsDashas, { planets: joinNames(names, t) });
  }
  if (section === "end") return r.contentsEnd;
  if (section === "charts") return fill(r.contentsCharts, { charts: printedCharts(choices, input.second).map((k) => secondChartShortName(k, t.chart)).join(", ") });
  return sectionLabel(section, t);
}

/**
 * Lays out the whole report. `disclaimer` = the Disclaimer's five "In short" lines, from the About page's
 * texts (messages/en-about.json, copied from docs/content/about-page.md; never retyped).
 */
export function layoutReport(input: ReportInput, m: PdfMeasure, disclaimer: readonly string[]): ReportLayout {
  const { result, t, choices } = input;
  const ctx = listContext(result, t);
  const name = printedName(input, m);
  const boxes: Box[] = [];
  const order: SectionId[] = [];
  const add = (section: SectionId, list: Box[]) => {
    if (!list.length) return;
    order.push(section);
    boxes.push(...list);
  };
  if (wordsPrinted(choices)) add("words", wordsBoxes(input, m));
  if (choices.houses.length) add("houses", choices.readings ? houseBoxes(input, ctx, m) : houseTableBoxes(input, ctx, m));
  if (choices.dashas.length) add("dashas", dashaBoxes(input, ctx, m));
  if (choices.on.sadeSati) add("sadeSati", sadeSatiBoxes(input, ctx, m));
  if (choices.on.transits) add("transits", transitBoxes(input, ctx, m));
  if (choices.on.panchanga) add("panchanga", panchangaBoxes(input, m));
  if (choices.on.positions) add("positions", positionBoxes(input, m));
  const charts = printedCharts(choices, input.second);
  if (charts.length) add("charts", chartBoxes(input, charts, m));
  add("end", endBoxes(input, m, disclaimer));

  const cover = coverPage(input, m, name);
  const rest = paginate(boxes);
  // Every section starts a page, so its first page is the first page running under its name.
  const starts = order.map((section) => ({ section, label: tocLabel(section, input), page: 2 + rest.findIndex((p) => p.section === section) }));
  const pages: LaidPage[] = [{ section: null, ops: [...cover.ops, ...tocOps(starts, cover.tocTop, t, m)] }, ...rest];
  const n = pages.length;
  // Every page: the watermark first (behind everything), the running line (not on page 1), the footer.
  pages.forEach((page, i) => {
    const frame: PdfOp[] = [watermarkOp(t, m)];
    if (page.section) frame.push(...runningOps(name, page.section, t, m));
    frame.push(...footerOps(i + 1, n, t, m));
    page.ops = [frame[0]!, ...page.ops, ...frame.slice(1)];
  });
  return {
    pages,
    title: fill(t.chartPage.download.report.running, { name }),
    name,
    fonts: fontsNeeded([name]),
    starts,
    fileName: downloadFileName(input.owner, input.birth.date, "pdf"),
  };
}

/**
 * The name as the PDF prints it (cover, running line, document title): as typed, or "My chart" when any of
 * its characters has no glyph in the PDF's fonts (D-267 item 5). The file name keeps the usual rule.
 */
export function printedName(input: Pick<ReportInput, "owner" | "t">, m: PdfMeasure): string {
  const typed = chartOwnerName(input.owner, input.t);
  return canPrint(typed, [S.name.font, S.running.font], m.covers) ? typed : input.t.profiles.defaultName;
}

/** The diagonal "Jathag" (Fraunces, accent at 8 %, 240 px), centred, bottom left to top right. */
export function watermarkOp(t: Messages, m: PdfMeasure): PdfOp {
  const st = S.watermark;
  const w = textWidth(t.header.wordmark, st, m);
  return {
    ...(textOp(t.header.wordmark, st, PAGE_W / 2 - w / 2, PAGE_H / 2 + st.size * BASELINE_FROM_MIDDLE_WM, m, "left", "watermark") as Extract<PdfOp, { op: "text" }>),
    opacity: WATERMARK_OPACITY,
    rotate: { angle: -Math.atan2(PAGE_H, PAGE_W), cx: PAGE_W / 2, cy: PAGE_H / 2 },
  };
}
const BASELINE_FROM_MIDDLE_WM = 0.35;
export const WATERMARK_OPACITY = 0.08;

/** The running line: "Jathag · <name>" on the left (cut with "…" if it would reach), the section's name on the right. */
function runningOps(name: string, section: SectionId, t: Messages, m: PdfMeasure): PdfOp[] {
  const st = S.running;
  const label = sectionLabel(section, t);
  const right = textWidth(label, st, m);
  const left = fitOneLine(fill(t.chartPage.download.report.running, { name }), st, CONTENT_W - right - 24, m);
  const base = baselineIn(RUNNING.top, st.line, st.size);
  const lineY = RUNNING.top + st.line + RUNNING.gap;
  return [
    textOp(left, st, SIDE, base, m, "left", "running"),
    textOp(label, st, SIDE + CONTENT_W, base, m, "right", "running-section"),
    { op: "line", x1: SIDE, y1: lineY, x2: SIDE + CONTENT_W, y2: lineY, colour: "line", width: 1 },
  ];
}

/** The footer: the copyright line on the left, "Page i of n" on the right, a hairline above. */
function footerOps(i: number, n: number, t: Messages, m: PdfMeasure): PdfOp[] {
  const st = S.running;
  const r = t.chartPage.download.report;
  const textTop = PAGE_H - FOOTER.bottom - st.line;
  const lineY = textTop - FOOTER.gap;
  const base = baselineIn(textTop, st.line, st.size);
  return [
    { op: "line", x1: SIDE, y1: lineY, x2: SIDE + CONTENT_W, y2: lineY, colour: "line", width: 1 },
    textOp(r.footer, st, SIDE, base, m, "left", "footer"),
    textOp(fill(r.page, { i, n }), { ...st, features: ["tnum"] }, SIDE + CONTENT_W, base, m, "right", "page-number"),
  ];
}

/** The Disclaimer's five "In short" lines, as the About page shows them (messages/en-about.json). */
export function disclaimerInShort(about: { legal: readonly { id: string; inShort?: readonly string[] }[] }): readonly string[] {
  const d = about.legal.find((l) => l.id === "disclaimer");
  if (!d?.inShort?.length) throw new Error("no disclaimer lines");
  return d.inShort;
}
