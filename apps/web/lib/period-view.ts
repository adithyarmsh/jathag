// The Dasha timeline (step 0.6.2, design spec §6.5 and §9, D-159, D-161, D-179; FR-TM-01, FR-TM-02):
// the nine Mahadasha rows of the "Dasha periods" section and the frosted period cards they open (the
// Mahadasha card with its nine Antardashas; the Antardasha card with its nine Pratyantardashas).
// Built only from the chart response the page already has: every date is the API's own (`dashas`), every
// house, sign and lord the engine's (`chart`), every life-area link the engine's D-104 rule (`lifeAreas`,
// read through lib/life-area-view.ts). Display arithmetic only (ages, lengths, how far through); no period
// is recalculated here. Pure functions, tested in period-view.test.ts.
//
// - Status of a Mahadasha (and, since 0.6.3.3.1, of an Antardasha among all the Antardashas in order, for
//   the Antardasha card's chip): Before birth, Done (ended at or before the calculation moment), Now (the API's current one),
//   Next (only the one right after the current; with no current period, the first one still to come),
//   Later (the rest).
// - Ages: whole years on the birth-place calendar (the clock offset at birth, D-098): the person's age on
//   that date, one less while the birthday of that year has not come yet (a 29 Feb birthday counts as
//   reached on 1 Mar in other years).
// - Before birth (D-113, D-096 item 4): the first Mahadasha keeps its true start and full length and its
//   ages read "began before birth · to age <n>"; Antardashas and Pratyantardashas that ended before birth
//   are shown with their true dates, never hidden (0.6.2 handoff), and since 0.6.2.A (D-181) say "Before
//   birth" instead of "Done" (status word and screen-reader name; the look stays the Done look).

import type { ChartResponse } from "@jathag/api";
import { fill } from "./chart-format";
import { periodYears, timeLeft } from "./chart-sections";
import { dateOnBirthClock } from "./date-format";
import { lifeAreaViews } from "./life-area-view";
import { grahaName, lifeAreaHouse, signName, type DashaLevel, type DashaPeriod, type GrahaCode, type LifeAreaId, type ListContext } from "./list-context";
import { periodSadeSati, signChangesToCome, type ChangeToCome, type PeriodSadeSatiView } from "./period-sky";
import { periodProgress } from "./progress";

const DAY_MS = 86_400_000;

export type PeriodStatus = "beforeBirth" | "done" | "now" | "next" | "later";

/** How far through a running period the calculation moment is, in the Right now wording. */
export interface PeriodProgressView {
  fraction: number;
  percent: number;
  /** "95% through · about 10 months left" (spec §6.4 wording) */
  text: string;
  /** "about 10 months left" / "5 days left" */
  left: string;
}

export interface PeriodBasics {
  /** "3" / "3-2" / "3-2-1" (0-based positions in the timeline) */
  key: string;
  path: number[];
  level: DashaLevel;
  lord: GrahaCode;
  lordName: string;
  startUtc: string;
  endUtc: string;
  /** "11 Oct 2011" on the clock at birth */
  start: string;
  end: string;
  /** "11 Oct 2011 – 11 Oct 2027" */
  range: string;
  /** Running at the calculation moment (the API's `dashas.current`). */
  current: boolean;
  /** Ended at or before the calculation moment. */
  done: boolean;
  beganBeforeBirth: boolean;
  endedBeforeBirth: boolean;
}

const samePath = (a: readonly number[] | undefined, b: readonly number[]) =>
  a !== undefined && a.length === b.length && a.every((x, i) => x === b[i]);

const LEVEL_OF: readonly DashaLevel[] = ["mahadasha", "antardasha", "pratyantardasha"];

/** The API's period at a path ([m], [m, a] or [m, a, p]), or null. */
export function periodAt(ctx: ListContext, path: readonly number[]): DashaPeriod | null {
  const [m, a, p] = path;
  const maha = m === undefined ? undefined : ctx.result.dashas.vimshottari.mahadashas[m];
  if (!maha) return null;
  if (path.length === 1) return maha;
  const antar = maha.antardashas[a!];
  if (!antar) return null;
  if (path.length === 2) return antar;
  return path.length === 3 ? (antar.pratyantardashas[p!] ?? null) : null;
}

function basics(p: DashaPeriod, path: number[], ctx: ListContext): PeriodBasics {
  const { dashas } = ctx.result;
  const level = LEVEL_OF[path.length - 1]!;
  const start = ctx.date(p.start);
  const end = ctx.date(p.end);
  const birthMs = Date.parse(dashas.vimshottari.birthUtc);
  return {
    key: path.join("-"),
    path,
    level,
    lord: p.lord,
    lordName: grahaName(p.lord, ctx.t),
    startUtc: p.start,
    endUtc: p.end,
    start,
    end,
    range: fill(ctx.t.lists.dateRange, { start, end }),
    current: samePath(dashas.current[level]?.path, path),
    done: Date.parse(p.end) <= Date.parse(dashas.asOf),
    beganBeforeBirth: Date.parse(p.start) < birthMs,
    endedBeforeBirth: p.endedBeforeBirth,
  };
}

// ---------------------------------------------------------------- ages and lengths

/**
 * The person's age in whole years on the day `utc` falls on, both dates on the clock offset at birth
 * (D-098): one less while that year's birthday has not come yet. Negative before birth.
 */
export function ageOn(utc: string, ctx: ListContext): number {
  const off = ctx.result.clock.utcOffsetSeconds;
  const b = dateOnBirthClock(ctx.result.dashas.vimshottari.birthUtc, off);
  const d = dateOnBirthClock(utc, off);
  const before = d.month < b.month || (d.month === b.month && d.day < b.day);
  return d.year - b.year - (before ? 1 : 0);
}

/** "age 19 to 35" / "began before birth · to age 1" / "before birth". */
export function agesText(p: PeriodBasics, ctx: ListContext): string {
  const c = ctx.t.periodCard;
  if (p.endedBeforeBirth) return c.agesEndedBeforeBirth;
  const to = ageOn(p.endUtc, ctx);
  if (p.beganBeforeBirth) return fill(c.agesBeforeBirth, { to });
  return fill(c.ages, { from: ageOn(p.startUtc, ctx), to });
}

/** A Mahadasha's length: "16 years" (the Vimshottari lengths, whole years). */
export function mahaLength(p: PeriodBasics, ctx: ListContext): string {
  return fill(ctx.t.periodCard.years, { n: periodYears(p.startUtc, p.endUtc) });
}

/** An Antardasha's length: months under 2 years ("8 months"), else years and months ("2 years 8 months"). */
export function antarLength(p: PeriodBasics, ctx: ListContext): string {
  const c = ctx.t.periodCard;
  const months = Math.round((Date.parse(p.endUtc) - Date.parse(p.startUtc)) / DAY_MS / 30.4375);
  if (months < 24) return fill(months === 1 ? c.month : c.months, { n: months });
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (m === 0) return fill(c.years, { n: y });
  return fill(m === 1 ? c.yearsMonth : c.yearsMonths, { y, m });
}

function progressOf(p: PeriodBasics, ctx: ListContext): PeriodProgressView | null {
  if (!p.current) return null;
  const asOf = ctx.result.dashas.asOf;
  const pr = periodProgress(p.startUtc, p.endUtc, asOf);
  if (!pr) return null;
  const left = timeLeft(asOf, p.endUtc, ctx.t);
  return { fraction: pr.fraction, percent: pr.percent, left, text: fill(ctx.t.chartPage.rightNow.progressLeft, { percent: pr.percent, left }) };
}

// ---------------------------------------------------------------- Mahadasha rows (spec §6.5)

/**
 * The status chip of an Antardasha card (step 0.6.3.3.1, D-197): Before birth / Done / Now / Next / Later,
 * Next being the Antardasha right after the current one (into the next Mahadasha when it is the last).
 */
export function antarStatus(ctx: ListContext, path: readonly number[]): PeriodStatus {
  const { dashas } = ctx.result;
  const asOf = Date.parse(dashas.asOf);
  const flat = dashas.vimshottari.mahadashas.flatMap((m, mi) => m.antardashas.map((a, ai) => ({ a, mi, ai })));
  const at = flat.findIndex((x) => x.mi === path[0] && x.ai === path[1]);
  const cur = dashas.current.antardasha?.path;
  const curAt = cur ? flat.findIndex((x) => x.mi === cur[0] && x.ai === cur[1]) : -1;
  const nextAt = curAt >= 0 ? curAt + 1 : flat.findIndex((x) => Date.parse(x.a.start) > asOf);
  const a = flat[at]!.a;
  if (at === curAt) return "now";
  if (a.endedBeforeBirth) return "beforeBirth";
  if (Date.parse(a.end) <= asOf) return "done";
  return at === nextAt ? "next" : "later";
}

/** Before birth / Done / Now / Next / Later for the nine Mahadashas (see the file header). */
export function mahaStatuses(ctx: ListContext): PeriodStatus[] {
  const { dashas } = ctx.result;
  const asOf = Date.parse(dashas.asOf);
  const list = dashas.vimshottari.mahadashas;
  const cur = dashas.current.mahadasha?.path[0];
  const nextIndex = cur !== undefined ? cur + 1 : list.findIndex((m) => Date.parse(m.start) > asOf);
  return list.map((m, i) => {
    if (i === cur) return "now";
    if (m.endedBeforeBirth) return "beforeBirth";
    if (Date.parse(m.end) <= asOf) return "done";
    return i === nextIndex ? "next" : "later";
  });
}

export interface MahaRowView extends PeriodBasics {
  status: PeriodStatus;
  /** "Before birth" / "Done" / "Now" / "Next" / "Later" */
  statusText: string;
  /** "16 years" */
  length: string;
  /** "age 19 to 35" / "began before birth · to age 1" */
  ages: string;
  /** Only the current row (spec §6.5). */
  progress: PeriodProgressView | null;
  /** The button's name: "Jupiter Mahadasha, 11 Oct 2011 to 11 Oct 2027, now, 95 percent" */
  label: string;
}

export function mahaRows(ctx: ListContext): MahaRowView[] {
  const c = ctx.t.periodCard;
  const statuses = mahaStatuses(ctx);
  return ctx.result.dashas.vimshottari.mahadashas.map((m, i) => {
    const b = basics(m, [i], ctx);
    const status = statuses[i]!;
    const progress = status === "now" ? progressOf(b, ctx) : null;
    const name = fill(c.mahaTitle, { planet: b.lordName });
    let label = fill(c.rowLabel, { name, start: b.start, end: b.end, status: c.statusWords[status] });
    if (progress) label = fill(c.rowLabelPercent, { label, percent: progress.percent });
    return { ...b, status, statusText: c.status[status], length: mahaLength(b, ctx), ages: agesText(b, ctx), progress, label };
  });
}

// ---------------------------------------------------------------- "<Planet> in your chart" and life areas

export interface HouseLinkView {
  house: number;
  /** "1st" */
  ordinal: string;
  sign: string;
  /** "7th (Aquarius)" */
  text: string;
  /** "7th house (Aquarius)": the link's name for screen readers */
  label: string;
}

export interface PlanetInChartView {
  code: GrahaCode;
  /** "Jupiter in your chart" */
  heading: string;
  /** Its one-line nature (houseCard.natures). */
  nature: string;
  sits: HouseLinkView;
  /** "Sits in your 1st house (Leo)" */
  sitsText: string;
  /** The houses it rules (none for Rahu and Ketu). */
  rules: HouseLinkView[];
}

const ordinal = (n: number, ctx: ListContext) => ctx.t.chart.southChart.ordinals[n - 1]!;

type Chart = ChartResponse["chart"];

function houseLink(chart: Chart, house: number, ctx: ListContext): HouseLinkView {
  const c = ctx.t.periodCard;
  const sign = signName(chart.houses[house - 1]!.sign, ctx.t);
  const o = ordinal(house, ctx);
  return { house, ordinal: o, sign, text: fill(c.houseSign, { house: o, sign }), label: fill(c.houseLinkLabel, { house: o, sign }) };
}

export function planetInChart(lord: GrahaCode, ctx: ListContext): PlanetInChartView {
  const { chart } = ctx.result;
  const c = ctx.t.periodCard;
  const name = grahaName(lord, ctx.t);
  const sits = houseLink(chart, chart.bodies[lord].house, ctx);
  // The houses whose lord it is (the engine's lords; Rahu and Ketu rule none, D-012).
  const rules = chart.houses.filter((h) => h.lord === lord).map((h) => houseLink(chart, h.house, ctx));
  return {
    code: lord,
    heading: fill(c.inChart, { planet: name }),
    nature: ctx.t.houseCard.natures[lord],
    sits,
    sitsText: fill(c.sits, { house: sits.ordinal, sign: sits.sign }),
    rules,
  };
}

export interface AreasView {
  /** The life areas linked to the planet (D-104), in the engine's order. */
  areas: { area: LifeAreaId; name: string }[];
  /**
   * One chip per linked house, house order (spec §9, 0.6.3.3, D-194 A6 A): "1st" + "Self"; each opens that
   * house card on top. `label` = the chip's visible words, "1st · Self".
   */
  chips: { area: LifeAreaId; house: number; ordinal: string; name: string; label: string }[];
  /** "Because Jupiter sits in your 1st house and rules your 5th and 8th." (null when none) */
  reason: string | null;
  /** The wellness line when Health is among them (FR-LA-04). */
  healthNote: string | null;
  /** "No house is linked to Jupiter." when none */
  none: string | null;
}

/** "5th", "5th and 8th", "3rd, 5th and 8th" */
function joinOrdinals(houses: number[], ctx: ListContext): string {
  const and = ctx.t.chartPage.lifeAreas.and;
  const words = houses.map((h) => ordinal(h, ctx));
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")}${and}${words[words.length - 1]}`;
}

/**
 * "Areas of life this period touches" (spec §9): the areas the life-area list links to this planet (the
 * engine's D-104 rule, through lib/life-area-view.ts), and the reason from the engine's own reasons.
 */
export function periodAreas(lord: GrahaCode, ctx: ListContext): AreasView {
  const c = ctx.t.periodCard;
  const name = grahaName(lord, ctx.t);
  const areas = lifeAreaViews(ctx)
    .filter((a) => a.planets.some((p) => p.code === lord))
    .map((a) => ({ area: a.area, name: a.name }));
  if (!areas.length) return { areas, chips: [], reason: null, healthNote: null, none: fill(c.noArea, { planet: name }) };
  const reasons = ctx.result.lifeAreas[lord].flatMap((l) => l.reasons);
  const sits = reasons.find((r) => r.kind === "occupies")?.house;
  const rules = [...new Set(reasons.filter((r) => r.kind === "rules").map((r) => r.house))].sort((a, b) => a - b);
  let reason: string;
  if (sits !== undefined && rules.length) reason = fill(c.becauseSitsRules, { planet: name, house: ordinal(sits, ctx), houses: joinOrdinals(rules, ctx) });
  else if (sits !== undefined) reason = fill(c.becauseSits, { planet: name, house: ordinal(sits, ctx) });
  else reason = fill(c.becauseRules, { planet: name, houses: joinOrdinals(rules, ctx) });
  return {
    areas,
    chips: areas.map((a) => {
      const house = lifeAreaHouse(a.area);
      const short = ctx.t.lists.lifeAreas.short[a.area];
      return { area: a.area, house, ordinal: ordinal(house, ctx), name: short, label: fill(c.areaChip, { house: ordinal(house, ctx), name: short }) };
    }),
    reason,
    healthNote: areas.some((a) => a.area === "health") ? c.healthNote : null,
    none: null,
  };
}

// ---------------------------------------------------------------- the cards (spec §9)

export interface SubRowView extends PeriodBasics {
  /** "Rahu Antardasha, 17 May 2025 to 11 Oct 2027, now" */
  label: string;
  /** "5 days left" for the current Pratyantardasha, else null */
  left: string | null;
}

function subRows(ctx: ListContext, parent: number[], list: readonly DashaPeriod[]): SubRowView[] {
  const c = ctx.t.periodCard;
  return list.map((p, i) => {
    const b = basics(p, [...parent, i], ctx);
    const name = fill(b.level === "antardasha" ? c.antarTitle : c.pratyTitle, { planet: b.lordName });
    let label = fill(c.subRowLabel, { name, start: b.start, end: b.end });
    if (b.current) label = fill(c.subRowLabelNow, { label });
    else if (b.endedBeforeBirth) label = fill(c.subRowLabelBeforeBirth, { label });
    else if (b.done) label = fill(c.subRowLabelDone, { label });
    return { ...b, label, left: b.current && b.level === "pratyantardasha" ? timeLeft(ctx.result.dashas.asOf, b.endUtc, ctx.t) : null };
  });
}

export interface PeriodCardView {
  level: Extract<DashaLevel, "mahadasha" | "antardasha">;
  path: number[];
  period: PeriodBasics;
  /** The status chip beside the title (step 0.6.3.3.1, D-197): "Now" (drawn in capitals). */
  status: PeriodStatus;
  chip: string;
  /** "Jupiter Mahadasha" */
  title: string;
  /** The dialog's full name: "Jupiter Mahadasha, now". */
  dialogLabel: string;
  /** "in the Jupiter Mahadasha" (Antardasha cards) */
  inMaha: string | null;
  /** "11 Oct 2011 – 11 Oct 2027 · 16 years · age 19 to 35" */
  summary: string;
  /** Its two parts (phones show them on two lines, D-181): "11 Oct 2011 – 11 Oct 2027" and "16 years · age 19 to 35". */
  summaryDates: string;
  summaryRest: string;
  progress: PeriodProgressView | null;
  planet: PlanetInChartView;
  areas: AreasView;
  /** "Sade Sati during this period" (step 0.6.3.1, lib/period-sky.ts); empty = no block. */
  sadeSati: PeriodSadeSatiView[];
  /** Antardasha cards only: the sign changes still to come in the period (D-187 D2 A); empty = no block. */
  toCome: ChangeToCome[];
  /** The line under that list: "From today on, …" for the running Antardasha, "For Saturn, …" for a
   *  future one (0.9.7a, D-299); null without a list. */
  toComeNote: string | null;
  /** "Its nine Antardashas" / "Its nine Pratyantardashas" */
  listHeading: string;
  rows: SubRowView[];
  /** "Dates are shown on the clock used at birth (UTC+5:30 for this chart)." */
  clock: string;
}

function summaryParts(b: PeriodBasics, length: string, ctx: ListContext) {
  const c = ctx.t.periodCard;
  const ages = agesText(b, ctx);
  return {
    summary: fill(c.summary, { dates: b.range, length, ages }),
    summaryDates: b.range,
    summaryRest: fill(c.summaryRest, { length, ages }),
  };
}

/** The Mahadasha card ([m]) or the Antardasha card ([m, a]); null for any other path. */
export function periodCardView(ctx: ListContext, path: readonly number[]): PeriodCardView | null {
  const c = ctx.t.periodCard;
  const p = periodAt(ctx, path);
  if (!p || path.length > 2) return null;
  const b = basics(p, [...path], ctx);
  const planet = planetInChart(b.lord, ctx);
  const areas = periodAreas(b.lord, ctx);
  const sadeSati = periodSadeSati(ctx, b.startUtc, b.endUtc);
  const clock = fill(ctx.t.lists.clockNote, { offset: ctx.offset });
  if (path.length === 1) {
    const status = mahaStatuses(ctx)[path[0]!]!;
    const maha = ctx.result.dashas.vimshottari.mahadashas[path[0]!]!;
    const title = fill(c.mahaTitle, { planet: b.lordName });
    return {
      level: "mahadasha",
      path: [...path],
      period: b,
      status,
      chip: c.status[status],
      title,
      dialogLabel: fill(c.dialogLabel, { title, status: c.statusWords[status] }),
      inMaha: null,
      ...summaryParts(b, mahaLength(b, ctx), ctx),
      progress: progressOf(b, ctx),
      planet,
      areas,
      sadeSati,
      toCome: [],
      toComeNote: null,
      listHeading: c.antarHeading,
      rows: subRows(ctx, [path[0]!], maha.antardashas),
      clock,
    };
  }
  const maha = ctx.result.dashas.vimshottari.mahadashas[path[0]!]!;
  const antar = maha.antardashas[path[1]!]!;
  const status = antarStatus(ctx, path);
  const title = fill(c.antarTitle, { planet: b.lordName });
  const toCome = signChangesToCome(ctx, b.startUtc, b.endUtc);
  return {
    level: "antardasha",
    path: [...path],
    period: b,
    status,
    chip: c.status[status],
    title,
    dialogLabel: fill(c.dialogLabel, { title, status: c.statusWords[status] }),
    inMaha: fill(c.inMaha, { planet: grahaName(maha.lord, ctx.t) }),
    ...summaryParts(b, antarLength(b, ctx), ctx),
    progress: progressOf(b, ctx),
    planet,
    areas,
    sadeSati,
    toCome,
    toComeNote: toCome.length ? (status === "now" ? c.toCome.note : c.toCome.noteFuture) : null,
    listHeading: c.pratyHeading,
    rows: subRows(ctx, [...path], antar.pratyantardashas),
    clock,
  };
}

// ---------------------------------------------------------------- Right now tiers (spec §6.4)

/**
 * What a Right now tier opens (spec §6.4, §9): the Mahadasha tier its Mahadasha card ([m]); the Antardasha
 * tier its Antardasha card ([m, a]), on its own since 0.6.2.A (D-181); the Pratyantardasha tier that same
 * Antardasha card with the current Pratyantardasha ([m, a, p]) highlighted and scrolled into view.
 */
export function tierRequest(level: DashaLevel, path: readonly number[]): { path: number[]; focus: number[] | null } {
  if (level === "mahadasha") return { path: path.slice(0, 1), focus: null };
  if (level === "antardasha") return { path: path.slice(0, 2), focus: null };
  return { path: path.slice(0, 2), focus: path.slice(0, 3) };
}
