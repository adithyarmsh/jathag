// The Sade Sati rows of the chart page and the Sade Sati card (step 0.6.3.1, design spec §6.7, §9.1,
// D-186 Q1, D-187). Built only from the chart response: the API's Sade Sati periods (dates, phases,
// Saturn's crossings), the engine's houses, and the dasha dates. Display arithmetic only (ages, lengths,
// how far through, which periods overlap). Pure functions, tested in sade-sati-view.test.ts.
//
// - Row status: Now (the API's current period), Next (the API's next one), Done (ended at or before the
//   calculation moment), Later (the rest). A card of a period that began before birth and is not running
//   says "Running at birth" in its status chip.
// - Ages: the same birthday rule as the Dasha rows (lib/period-view.ts, D-098 clock); a period running at
//   birth reads "running at birth · to age <n>".
// - Saturn's moves: the period's own crossings, one line per sign in the "All sign changes" wording
//   (D-148); its last crossing is the final exit, so that sign reads "enters for good".

import { fill } from "./chart-format";
import { timeLeft } from "./chart-sections";
import { grahaName, SADE_SATI_PHASES, signName, type ListContext, type SadeSatiPeriod, type SadeSatiPhase } from "./list-context";
import { ageOn } from "./period-view";
import { houseOfSign, sadeSatiYears } from "./period-sky";
import { periodProgress } from "./progress";
import { mergedSignLines, phaseEdge, sadeDate, type SignLine } from "./transit-view";

const YEAR_MS = 365.25 * 86_400_000;
const ordinal = (n: number, ctx: ListContext) => ctx.t.chart.southChart.ordinals[n - 1]!;

export type SadeSatiStatus = "done" | "now" | "next" | "later";

export interface SadeSatiProgress {
  fraction: number;
  percent: number;
  /** "85% through · about 1 year left" (the Right now wording, spec §6.4) */
  text: string;
}

export interface SadeSatiRowView {
  index: number;
  key: string;
  /** "2020 – 2028" */
  years: string;
  /** "about 8 years" (null when a date is outside the data) */
  length: string | null;
  /** "24 Jan 2020 – 23 Feb 2028" */
  range: string;
  /** "age 27 to 35" / "running at birth · to age 5" */
  ages: string;
  status: SadeSatiStatus;
  /** "Done" / "Now" / "Next" / "Later" */
  statusText: string;
  progress: SadeSatiProgress | null;
  /** The button's name: "Sade Sati 2020 to 2028, now, 85 percent" */
  label: string;
}

function statusOf(index: number, ctx: ListContext): SadeSatiStatus {
  const ss = ctx.result.transits.sadeSati;
  if (ss.status.current?.index === index) return "now";
  if (ss.status.next?.index === index) return "next";
  const end = ss.periods[index]!.end;
  return end && Date.parse(end) <= Date.parse(ctx.result.transits.asOf) ? "done" : "later";
}

function agesOf(p: SadeSatiPeriod, ctx: ListContext): string {
  const c = ctx.t.sadeSatiCard;
  if (p.startedBeforeBirth || !p.start) return p.end ? fill(c.agesAtBirth, { to: ageOn(p.end, ctx) }) : c.agesAtBirthOpen;
  const from = ageOn(p.start, ctx);
  return p.end ? fill(ctx.t.periodCard.ages, { from, to: ageOn(p.end, ctx) }) : fill(c.agesFrom, { from });
}

function progressOf(p: SadeSatiPeriod, ctx: ListContext): SadeSatiProgress | null {
  const asOf = ctx.result.transits.asOf;
  const pr = periodProgress(p.start, p.end, asOf);
  if (!pr) return null;
  return { ...pr, text: fill(ctx.t.chartPage.rightNow.progressLeft, { percent: pr.percent, left: timeLeft(asOf, p.end!, ctx.t) }) };
}

/** The "years with Saturn" label: "2020 – 2028" with the person's status, length and ages. */
export function sadeSatiRow(index: number, ctx: ListContext): SadeSatiRowView {
  const c = ctx.t.sadeSatiCard;
  const p = ctx.result.transits.sadeSati.periods[index]!;
  const status = statusOf(index, ctx);
  const start = sadeDate(p.start, "before", ctx);
  const end = sadeDate(p.end, "after", ctx);
  const years = sadeSatiYears(p, ctx);
  const progress = status === "now" ? progressOf(p, ctx) : null;
  let label = fill(c.rowLabel, { years: years.replace(" – ", c.to), status: ctx.t.periodCard.statusWords[status] });
  if (progress) label = fill(ctx.t.periodCard.rowLabelPercent, { label, percent: progress.percent });
  return {
    index,
    key: `ss-${index}`,
    years,
    length: p.start && p.end ? fill(c.aboutYears, { n: Math.round((Date.parse(p.end) - Date.parse(p.start)) / YEAR_MS) }) : null,
    range: fill(ctx.t.lists.dateRange, { start, end }),
    ages: agesOf(p, ctx),
    status,
    statusText: ctx.t.periodCard.status[status],
    progress,
    label,
  };
}

/** Every Sade Sati from birth to 120 years, as rows (spec §6.7). */
export function sadeSatiRows(ctx: ListContext): SadeSatiRowView[] {
  return ctx.result.transits.sadeSati.periods.map((_, i) => sadeSatiRow(i, ctx));
}

/** The period the status card opens: the one running now, else the next one (null when none is left). */
export function statusCardTarget(ctx: ListContext): number | null {
  const st = ctx.result.transits.sadeSati.status;
  return st.current?.index ?? st.next?.index ?? null;
}

// ---------------------------------------------------------------- the card (spec §9.1)

export interface PhaseBarView {
  segments: { phase: SadeSatiPhase; share: number; current: boolean }[];
  /** Where "Today" sits, 0–1; null unless the period is running. */
  today: number | null;
}

/** The three-part bar: widths by real duration (equal thirds when a date is outside the data). */
export function phaseBar(p: SadeSatiPeriod, current: SadeSatiPhase | null, asOf: string): PhaseBarView {
  const lengths = SADE_SATI_PHASES.map((ph) => {
    const { start, end } = p.phases[ph];
    return start && end ? Date.parse(end) - Date.parse(start) : NaN;
  });
  const known = lengths.every((x) => Number.isFinite(x) && x > 0);
  const total = known ? lengths.reduce((a, b) => a + b, 0) : 3;
  const segments = SADE_SATI_PHASES.map((phase, i) => ({ phase, share: known ? lengths[i]! / total : 1 / 3, current: phase === current }));
  const today = current && known ? Math.min(1, Math.max(0, (Date.parse(asOf) - Date.parse(p.phases.rising.start!)) / total)) : null;
  return { segments, today };
}

export interface PhaseBlockView {
  phase: SadeSatiPhase;
  /** "Rising" */
  name: string;
  /** "24 Jan 2020" */
  from: string;
  current: boolean;
  /** "Saturn in Capricorn, the sign before your Moon sign." */
  text: string;
  house: number;
  /** "Your 6th house (Capricorn)" */
  houseText: string;
}

export interface DashaLinkView {
  path: number[];
  /** "Jupiter Mahadasha" / "Venus" */
  name: string;
  /** "until 11 Oct 2027" / "from 11 Oct 2027" / "11 Oct 2011 – 11 Oct 2027" (Mahadashas only) */
  when: string;
  current: boolean;
  /** The link's name for screen readers. */
  label: string;
}

export interface DashaDuringView extends DashaLinkView {
  /** "Antardashas inside it:" / "Antardasha inside it:" */
  antarLabel: string;
  antars: DashaLinkView[];
}

export interface SadeSatiCardView {
  index: number;
  status: SadeSatiStatus;
  /** The status chip beside the title (step 0.6.3.3.1, D-197): "Now" / "Running at birth" (drawn in capitals). */
  chip: string;
  /** "Sade Sati 2020 – 2028" */
  title: string;
  /** The dialog's full name: "Sade Sati 2020 – 2028, now". */
  dialogLabel: string;
  summaryDates: string;
  /** "about 8 years · age 27 to 35" */
  summaryRest: string;
  progress: SadeSatiProgress | null;
  bar: PhaseBarView;
  /** The bar's facts in words, for screen readers (the bar itself is hidden from them). */
  barText: string;
  phases: PhaseBlockView[];
  moves: SignLine[];
  /** "When Saturn enters Aries for good, this Sade Sati ends." (null when the end is outside the data) */
  endLine: string | null;
  dashas: DashaDuringView[];
  clock: string;
}

const overlaps = (s: string, e: string, from: number, to: number) => Date.parse(s) < to && Date.parse(e) > from;

function dashasDuring(p: SadeSatiPeriod, ctx: ListContext): DashaDuringView[] {
  const c = ctx.t.sadeSatiCard;
  const pc = ctx.t.periodCard;
  const { dashas } = ctx.result;
  const from = p.start ? Date.parse(p.start) : -Infinity;
  const to = p.end ? Date.parse(p.end) : Infinity;
  const curM = dashas.current.mahadasha?.path[0];
  const curA = dashas.current.antardasha?.path;
  const out: DashaDuringView[] = [];
  dashas.vimshottari.mahadashas.forEach((m, mi) => {
    if (!overlaps(m.start, m.end, from, to)) return;
    const before = Date.parse(m.start) < from;
    const after = Date.parse(m.end) > to;
    const range = fill(ctx.t.lists.dateRange, { start: ctx.date(m.start), end: ctx.date(m.end) });
    const when = before && !after ? fill(c.until, { date: ctx.date(m.end) }) : after && !before ? fill(c.from, { date: ctx.date(m.start) }) : range;
    const maha = grahaName(m.lord, ctx.t);
    const name = fill(pc.mahaTitle, { planet: maha });
    const current = curM === mi;
    const antars: DashaLinkView[] = [];
    m.antardashas.forEach((a, ai) => {
      if (!overlaps(a.start, a.end, from, to)) return;
      const now = curA?.[0] === mi && curA?.[1] === ai;
      const planet = grahaName(a.lord, ctx.t);
      let label = fill(c.antarLabel, { planet, maha, start: ctx.date(a.start), end: ctx.date(a.end) });
      if (now) label = fill(pc.subRowLabelNow, { label });
      antars.push({ path: [mi, ai], name: planet, when: "", current: now, label });
    });
    let label = fill(pc.subRowLabel, { name, start: ctx.date(m.start), end: ctx.date(m.end) });
    if (current) label = fill(pc.subRowLabelNow, { label });
    out.push({ path: [mi], name, when, current, label, antarLabel: antars.length === 1 ? c.antarOne : c.antarMany, antars });
  });
  return out;
}

export function sadeSatiCardView(ctx: ListContext, index: number): SadeSatiCardView | null {
  const ss = ctx.result.transits.sadeSati;
  const p = ss.periods[index];
  if (!p) return null;
  const c = ctx.t.sadeSatiCard;
  const row = sadeSatiRow(index, ctx);
  const running = row.status === "now";
  const currentPhase = running && ss.status.phase !== "none" ? ss.status.phase : null;
  const chipStatus = running ? "now" : p.startedBeforeBirth ? "atBirth" : row.status;
  const bar = phaseBar(p, currentPhase, ctx.result.transits.asOf);
  const phases = SADE_SATI_PHASES.map((phase): PhaseBlockView => {
    const sign = ss.signs[phase];
    const house = houseOfSign(ctx, sign);
    return {
      phase,
      name: ctx.t.lists.sadeSati.phases[phase],
      from: sadeDate(p.phases[phase].start, phaseEdge(p, phase), ctx),
      current: phase === currentPhase,
      text: fill(c.phaseSign[phase], { sign: signName(sign, ctx.t) }),
      house,
      houseText: fill(c.houseLink, { house: ordinal(house, ctx), sign: signName(sign, ctx.t) }),
    };
  });
  const barText = phases
    .map((ph) => fill(currentPhase === ph.phase ? c.barPhaseNow : c.barPhase, { phase: ph.name, date: ph.from }))
    .join(c.barJoiner);
  const after = (ss.signs.setting % 12) + 1;
  return {
    index,
    status: row.status,
    chip: c.status[chipStatus],
    title: fill(c.title, { years: row.years }),
    dialogLabel: fill(ctx.t.periodCard.dialogLabel, { title: fill(c.title, { years: row.years }), status: c.statusWords[chipStatus] }),
    summaryDates: row.range,
    summaryRest: row.length ? fill(ctx.t.periodCard.summaryRest, { length: row.length, ages: row.ages }) : row.ages,
    progress: row.progress,
    bar,
    barText: `${barText}.`,
    phases,
    moves: mergedSignLines(p.crossings, ctx, `ss-${index}`, !p.endOutsideData),
    endLine: p.end ? fill(c.endLine, { sign: signName(after, ctx.t) }) : null,
    dashas: dashasDuring(p, ctx),
    clock: fill(ctx.t.lists.clockNote, { offset: ctx.offset }),
  };
}

