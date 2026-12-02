// View models for the "Transits and Sade Sati" card and the Sade Sati lines of "Right now" (step 0.3.7,
// D-113 item 4, FR-TR-01…03, FR-TRAN-01…04). Built only from the chart API's `transits`; every crossing
// is shown exactly as returned, with its kind in plain words (D-099 item 3). Dates on the clock at birth.
// A Sade Sati start or end outside the ephemeris data (null in the API) is shown in words, never "null".
// Pure functions, tested in transit-view.test.ts.

import { fill } from "./chart-format";
import {
  GRAHA_ORDER,
  grahaName,
  SADE_SATI_PHASES,
  signName,
  type GrahaCode,
  type ListContext,
  type SadeSatiPeriod,
  type SadeSatiPhase,
  type SignChangePlanet,
  type Transits,
} from "./list-context";

type Crossing = Transits["signChanges"][SignChangePlanet][number];

export interface PositionRow {
  code: GrahaCode;
  name: string;
  sign: string;
  fromMoon: string;
  fromLagna: string;
  /** "R", "" or "—" (Rahu/Ketu: does not apply), as in the planet table (D-093). */
  retrograde: string;
}

/** Today's positions of the 9 grahas (transits.positions), in the engine's order. */
export function positionRows(ctx: ListContext): PositionRow[] {
  const { positions } = ctx.result.transits;
  const c = ctx.t.chart;
  return GRAHA_ORDER.map((code) => {
    const p = positions[code];
    const node = code === "Ra" || code === "Ke";
    return {
      code,
      name: grahaName(code, ctx.t),
      sign: signName(p.sign, ctx.t),
      fromMoon: String(p.houseFromMoon),
      fromLagna: String(p.houseFromLagna),
      retrograde: node ? c.notApplicable : p.retrograde ? c.retrograde : "",
    };
  });
}

/** "Enters Aquarius" / "Moves back into Capricorn" / "Enters Aquarius again" (D-099 item 3). */
export function crossingText(c: Pick<Crossing, "kind" | "toSign">, ctx: ListContext): string {
  return fill(ctx.t.lists.transits.crossing[c.kind], { sign: signName(c.toSign, ctx.t) });
}

export interface CrossingRow {
  key: string;
  date: string;
  text: string;
}

export interface SignChangeGroup {
  planet: SignChangePlanet;
  name: string;
  /** Closed-opener line (0.3.7.1): "7 sign changes · next: enters Capricorn on 5 Dec 2026" */
  summary: string;
  rows: CrossingRow[];
}

const SIGN_CHANGE_PLANETS: readonly SignChangePlanet[] = ["Sa", "Ju", "Ra", "Ke"];

/** Sign changes of Saturn, Jupiter, Rahu and Ketu, each in time order exactly as returned. */
export function signChangeGroups(ctx: ListContext): SignChangeGroup[] {
  const tr = ctx.t.lists.transits;
  const asOf = Date.parse(ctx.result.transits.asOf);
  return SIGN_CHANGE_PLANETS.map((planet) => {
    const list = ctx.result.transits.signChanges[planet];
    const count = list.length === 1 ? tr.planetSummaryOne : fill(tr.planetSummary, { count: list.length });
    const next = list.find((c) => Date.parse(c.utc) > asOf);
    const summary = next
      ? fill(tr.planetSummaryNext, {
          count,
          change: fill(tr.crossingShort[next.kind], { sign: signName(next.toSign, ctx.t) }),
          date: ctx.date(next.utc),
        })
      : count;
    return {
      planet,
      name: grahaName(planet, ctx.t),
      summary,
      rows: list.map((c, i) => ({
        key: `${planet}-${i}`,
        date: ctx.date(c.utc),
        text: crossingText(c, ctx),
      })),
    };
  });
}

/** The switch inside "All sign changes, next 10 years" (D-148 item 5): Saturn · Jupiter · Rahu/Ketu. */
export type SignChangeChoice = "Sa" | "Ju" | "nodes";
export const SIGN_CHANGE_CHOICES: readonly SignChangeChoice[] = ["Sa", "Ju", "nodes"];

/** How one crossing reads inside a merged line; "enters-for-good" = the last "enters again" of a sign. */
export type SignEventKind = Crossing["kind"] | "enters-for-good";

export interface SignLine {
  key: string;
  /** The sign the line is about (Rahu/Ketu: the sign the line's first node moves into, Rahu's when both). */
  sign: number;
  /** "Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028" (each date's
   * spaces are non-breaking, so a wrapped line never splits a date) */
  text: string;
  /** Every crossing the line stands for (planet + date), in time order: nothing lost, nothing added. */
  events: { planet: SignChangePlanet; utc: string; date: string; kind: SignEventKind }[];
}

/**
 * The open "All sign changes" list for one choice, one line per sign (D-148 item 5). The same crossings
 * and dates as before (D-098/D-099), only grouped:
 * - Saturn, Jupiter: a sign's back-and-forth crossings merge into the line of that sign, in date order:
 *   it "enters" the sign, "moves back" (into the sign before), "enters again"; the last "enters again"
 *   reads "enters for good" once a later crossing (into the next sign) shows it did not move back again.
 * - Rahu/Ketu (always "enters", mean node): one line per change with both nodes, e.g. "Rahu into
 *   Capricorn, Ketu into Cancer: 5 Dec 2026" (each node on its own line if the two ever differ in date).
 */
export function signChangeLines(ctx: ListContext, choice: SignChangeChoice): SignLine[] {
  const m = ctx.t.lists.transits.merged;
  const sc = ctx.result.transits.signChanges;
  if (choice === "nodes") {
    const ke = [...sc.Ke];
    const lines: (SignLine & { at: number })[] = [];
    for (const r of sc.Ra) {
      const date = ctx.date(r.utc);
      const i = ke.findIndex((k) => ctx.date(k.utc) === date);
      if (i >= 0) {
        const k = ke.splice(i, 1)[0]!;
        lines.push({
          key: `nodes-${r.utc}`,
          sign: r.toSign,
          at: Date.parse(r.utc),
          text: fill(m.nodes, { rahu: signName(r.toSign, ctx.t), ketu: signName(k.toSign, ctx.t), date: keep(date) }),
          events: [
            { planet: "Ra", utc: r.utc, date, kind: r.kind },
            { planet: "Ke", utc: k.utc, date, kind: k.kind },
          ],
        });
      } else lines.push(nodeLine(r, ctx));
    }
    for (const k of ke) lines.push(nodeLine(k, ctx));
    return lines.sort((a, b) => a.at - b.at).map((l) => ({ key: l.key, sign: l.sign, text: l.text, events: l.events }));
  }

  return mergedSignLines(sc[choice], ctx, choice, false);
}

/**
 * Saturn's or Jupiter's crossings, one line per sign (the grouping of "All sign changes", D-148 item 5).
 * The last "enters again" of a sign reads "enters for good" once a later crossing shows it stayed; with
 * `lastIsFinal` the very last one does too (a Sade Sati's last crossing is by definition its final exit,
 * step 0.6.3.1).
 */
export function mergedSignLines(list: readonly Crossing[], ctx: ListContext, keyPrefix: string, lastIsFinal: boolean): SignLine[] {
  const m = ctx.t.lists.transits.merged;
  const groups: { sign: number; events: SignLine["events"] }[] = [];
  for (const c of list) {
    const cur = groups[groups.length - 1];
    const event = { planet: c.planet, utc: c.utc, date: ctx.date(c.utc), kind: c.kind as SignEventKind };
    if (c.kind === "moves-back" && cur && cur.sign === c.fromSign) cur.events.push(event);
    else if (c.kind === "enters-again" && cur && cur.sign === c.toSign) cur.events.push(event);
    // A new sign; a list that starts with a move back is headed by the sign it moved back out of.
    else groups.push({ sign: c.kind === "moves-back" ? c.fromSign : c.toSign, events: [event] });
  }
  const lastUtc = list.at(-1)?.utc;
  return groups.map((g) => {
    const last = g.events.at(-1)!;
    if (last.kind === "enters-again" && (lastIsFinal || last.utc !== lastUtc)) last.kind = "enters-for-good";
    return {
      key: `${keyPrefix}-${g.events[0]!.utc}`,
      sign: g.sign,
      text: fill(m.line, {
        sign: signName(g.sign, ctx.t),
        events: g.events.map((e) => fill(m.event[e.kind], { date: keep(e.date) })).join(m.joiner),
      }),
      events: g.events,
    };
  });
}

/** A date that never breaks across two lines ("5 Dec 2026" kept together in a wrapped line). */
export const keep = (date: string) => date.replace(/ /g, "\u00a0");

function nodeLine(c: Crossing, ctx: ListContext): SignLine & { at: number } {
  const date = ctx.date(c.utc);
  return {
    key: `nodes-${c.planet}-${c.utc}`,
    sign: c.toSign,
    at: Date.parse(c.utc),
    text: fill(ctx.t.lists.transits.merged.nodeOne, { planet: grahaName(c.planet, ctx.t), sign: signName(c.toSign, ctx.t), date: keep(date) }),
    events: [{ planet: c.planet, utc: c.utc, date, kind: c.kind }],
  };
}

/**
 * One-line summary for the closed sign-changes opener (0.3.7.1, D-115 item 6): the next crossing after
 * the calculation moment across the four planets, e.g. "Next: Rahu enters Capricorn and Ketu enters
 * Cancer on 6 Dec 2026" (crossings on the same day are joined); a general line if none is left.
 */
export function signChangeSummary(ctx: ListContext): string {
  const tr = ctx.t.lists.transits;
  const asOf = Date.parse(ctx.result.transits.asOf);
  const upcoming = SIGN_CHANGE_PLANETS.flatMap((planet) => ctx.result.transits.signChanges[planet])
    .filter((c) => Date.parse(c.utc) > asOf)
    .sort((a, b) => Date.parse(a.utc) - Date.parse(b.utc));
  const first = upcoming[0];
  if (!first) return tr.signChangesSummary;
  const day = ctx.date(first.utc);
  const same = upcoming.filter((c) => ctx.date(c.utc) === day);
  const changes = same.map((c) => fill(tr.crossingInline[c.kind], { planet: grahaName(c.planet, ctx.t), sign: signName(c.toSign, ctx.t) }));
  return fill(tr.nextChange, { changes: changes.join(tr.and), date: day });
}

/** Number of rows the open sign-changes list draws (for the opener's label and tests). */
export const signChangeRowCount = (ctx: ListContext) =>
  SIGN_CHANGE_PLANETS.reduce((n, p) => n + ctx.result.transits.signChanges[p].length, 0);

// ---------------------------------------------------------------- Sade Sati

/**
 * The sentence under "All Sade Sati periods" (0.3.7.2, D-117 item 1), with the number of periods merged
 * in: "Every Sade Sati from birth to 120 years after birth: 4 periods. Open one to see …"; its own form
 * for one period, and the "none" line when there is no period.
 */
export function sadeSatiIntro(ctx: ListContext): string {
  const s = ctx.t.lists.sadeSati;
  const n = ctx.result.transits.sadeSati.periods.length;
  if (n === 0) return s.none;
  return n === 1 ? s.allIntroOne : fill(s.allIntro, { count: n });
}

/** A Sade Sati date, or words when it lies outside the ephemeris data (null in the API). */
export function sadeDate(iso: string | null, edge: "before" | "after", ctx: ListContext): string {
  if (iso) return ctx.date(iso);
  return edge === "before" ? ctx.t.lists.sadeSati.beforeData : ctx.t.lists.sadeSati.afterData;
}

/**
 * Which edge a missing phase start lies beyond. The API leaves a phase start null either because Saturn
 * was already past it when the data begins (only for a period whose start is outside the data; those are
 * the first phases) or because the data ends first (the later phases).
 */
export function phaseEdge(period: SadeSatiPeriod, phase: SadeSatiPhase): "before" | "after" {
  if (!period.startOutsideData) return "after";
  const i = SADE_SATI_PHASES.indexOf(phase);
  return SADE_SATI_PHASES.slice(0, i + 1).every((ph) => period.phases[ph].start === null) ? "before" : "after";
}

export interface PhaseLine {
  phase: SadeSatiPhase;
  /** "Rising: Saturn in Aquarius, from 24 Jan 2020" */
  text: string;
}

export interface SadeSatiPeriodView {
  index: number;
  key: string;
  start: string;
  end: string;
  /** "24 Jan 2020 – 23 Feb 2028" */
  range: string;
  beganBeforeBirth: boolean;
  /** Running at the calculation moment ("You are here"). */
  current: boolean;
  phases: PhaseLine[];
  /** Every Saturn sign change inside the period (the dips), drawn only when opened. */
  crossings: CrossingRow[];
}

export function sadeSatiPeriodView(index: number, ctx: ListContext): SadeSatiPeriodView {
  const ss = ctx.result.transits.sadeSati;
  const p = ss.periods[index]!;
  const s = ctx.t.lists.sadeSati;
  const start = sadeDate(p.start, "before", ctx);
  const end = sadeDate(p.end, "after", ctx);
  return {
    index,
    key: `ss-${index}`,
    start,
    end,
    range: fill(s.period, { start, end }),
    beganBeforeBirth: p.startedBeforeBirth,
    current: ss.status.current?.index === index,
    phases: SADE_SATI_PHASES.map((phase) => ({
      phase,
      text: fill(s.phaseLine, {
        phase: s.phases[phase],
        sign: signName(ss.signs[phase], ctx.t),
        date: sadeDate(p.phases[phase].start, phaseEdge(p, phase), ctx),
      }),
    })),
    crossings: p.crossings.map((c, i) => ({
      key: `ss-${index}-${i}`,
      date: ctx.date(c.utc),
      text: fill(s.crossing, { change: crossingText(c, ctx), house: c.toHouse }),
    })),
  };
}

/** All Sade Sati periods from birth to 120 years after birth. */
export function sadeSatiPeriodViews(ctx: ListContext): SadeSatiPeriodView[] {
  return ctx.result.transits.sadeSati.periods.map((_, i) => sadeSatiPeriodView(i, ctx));
}

export interface SadeSatiStatusView {
  phase: "none" | SadeSatiPhase;
  /** "Rising phase" / "Not running" */
  statusText: string;
  /** The period running now, with its phase dates (null when none). */
  current: SadeSatiPeriodView | null;
  /** "Next Sade Sati starts 14 Aug 2031" / "No further Sade Sati within 120 years of birth." */
  nextText: string;
  /** "Saturn now: Aquarius, house 12 from the Moon" */
  saturnText: string;
}

/** The Sade Sati status (transits.sadeSati.status). The next period is shown while none is running. */
export function sadeSatiStatus(ctx: ListContext): SadeSatiStatusView {
  const st = ctx.result.transits.sadeSati.status;
  const s = ctx.t.lists.sadeSati;
  const nextPeriod = st.next ? ctx.result.transits.sadeSati.periods[st.next.index] : undefined;
  return {
    phase: st.phase,
    statusText: s.status[st.phase],
    current: st.current ? sadeSatiPeriodView(st.current.index, ctx) : null,
    nextText: nextPeriod ? fill(s.nextStarts, { date: sadeDate(nextPeriod.start, "before", ctx) }) : s.noNext,
    saturnText: fill(s.saturnNow, { sign: signName(st.saturn.sign, ctx.t), house: st.saturn.houseFromMoon }),
  };
}
