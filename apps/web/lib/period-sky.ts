// What the sky does during one Dasha period (step 0.6.3.1, design spec §9, D-186 Q4, D-187 D1 A / D2 A):
// the Sade Sati block of the Mahadasha and Antardasha cards and the "Sign changes still to come in this
// period" block of the Antardasha cards. Display arithmetic only on the chart response: the API's dasha
// dates, Sade Sati periods with their phase dates, and Saturn / Jupiter / Rahu / Ketu sign changes. Nothing
// is recalculated. Pure functions, tested in sade-sati-view.test.ts.
//
// - Overlap: a Sade Sati [S, E) and a period [s, e) overlap when s < E and e > S (touching ends do not
//   count). A date outside the ephemeris data (null in the API) counts as open-ended. The overlap runs
//   from the later start to the earlier end; the phases named are those whose own dates overlap it.
// - Still to come: the crossings after the calculation moment (asOf) and before the period ends. Never
//   earlier ones: the sign-change data starts at each planet's latest change (D-099), so the past of a
//   period is incomplete (D-187 D2 A). Rahu and Ketu change on the same day and share one row.
//   Since 0.9.7a (O-017, D-299, spec §9) only the crossings INSIDE the period: from the later of asOf and
//   the period's start, to its end. The row words ("for good", "again", "moves back into") are still
//   worked out from each planet's FULL list of changes, so a shorter list never changes a row's wording.

import { fill } from "./chart-format";
import { dateOnBirthClock } from "./date-format";
import { grahaName, SADE_SATI_PHASES, signName, type ListContext, type SadeSatiPeriod, type SadeSatiPhase, type SignChangePlanet } from "./list-context";
import { sadeDate } from "./transit-view";

const ordinal = (n: number, ctx: ListContext) => ctx.t.chart.southChart.ordinals[n - 1]!;

/** A UTC date as a number; null = outside the data, on the side given. */
const ms = (iso: string | null, open: "start" | "end") => (iso ? Date.parse(iso) : open === "start" ? -Infinity : Infinity);

/** "rising", "rising and peak", "rising, peak and setting" */
function joinWords(items: readonly string[], ctx: ListContext): string {
  const and = ctx.t.chartPage.lifeAreas.and;
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")}${and}${items[items.length - 1]}`;
}

/** The D1 house (from the Lagna) that holds a sign. */
export function houseOfSign(ctx: ListContext, sign: number): number {
  return ctx.result.chart.houses.find((h) => h.sign === sign)!.house;
}

/** "2020 – 2028" (years on the clock at birth; a date outside the data in words). */
export function sadeSatiYears(p: SadeSatiPeriod, ctx: ListContext): string {
  const year = (iso: string | null, edge: "before" | "after") =>
    iso ? String(dateOnBirthClock(iso, ctx.result.clock.utcOffsetSeconds).year) : sadeDate(null, edge, ctx);
  return fill(ctx.t.lists.dateRange, { start: year(p.start, "before"), end: year(p.end, "after") });
}

/** Sade Sati periods overlapping [startUtc, endUtc), with their indexes. */
export function overlappingSadeSatis(ctx: ListContext, startUtc: string, endUtc: string): { index: number; period: SadeSatiPeriod }[] {
  const s = Date.parse(startUtc);
  const e = Date.parse(endUtc);
  return ctx.result.transits.sadeSati.periods
    .map((period, index) => ({ index, period }))
    .filter(({ period }) => s < ms(period.end, "end") && e > ms(period.start, "start"));
}

export interface PeriodSadeSatiView {
  index: number;
  /** "24 Jan 2020 – 11 Oct 2027: rising, peak and setting phases" / "Setting phase all through this period: Saturn in Pisces, your 8th house." */
  text: string;
  /** "Open the Sade Sati of 2020 – 2028" */
  link: string;
}

/** The "Sade Sati during this period" lines of a Mahadasha or Antardasha card (spec §9); empty = no block. */
export function periodSadeSati(ctx: ListContext, startUtc: string, endUtc: string): PeriodSadeSatiView[] {
  const c = ctx.t.periodCard.sadeSati;
  const ss = ctx.result.transits.sadeSati;
  const s = Date.parse(startUtc);
  const e = Date.parse(endUtc);
  return overlappingSadeSatis(ctx, startUtc, endUtc).map(({ index, period }) => {
    const link = fill(c.link, { years: sadeSatiYears(period, ctx) });
    const span = (ph: SadeSatiPhase) => [ms(period.phases[ph].start, "start"), ms(period.phases[ph].end, "end")] as const;
    // The whole period inside one phase.
    const within = SADE_SATI_PHASES.find((ph) => {
      const [ps, pe] = span(ph);
      return s >= ps && e <= pe;
    });
    if (within) {
      const sign = ss.signs[within];
      return {
        index,
        link,
        text: fill(c.allThrough, {
          phase: ctx.t.lists.sadeSati.phases[within],
          sign: signName(sign, ctx.t),
          house: ordinal(houseOfSign(ctx, sign), ctx),
        }),
      };
    }
    const from = Math.max(s, ms(period.start, "start"));
    const to = Math.min(e, ms(period.end, "end"));
    const phases = SADE_SATI_PHASES.filter((ph) => {
      const [ps, pe] = span(ph);
      return from < pe && to > ps;
    }).map((ph) => c.phaseWords[ph]);
    // The overlap's ends are the API's own dates: the period's or the Sade Sati's.
    const fromIso = from === s ? startUtc : period.start;
    const toIso = to === e ? endUtc : period.end;
    return {
      index,
      link,
      text: fill(phases.length === 1 ? c.onePhase : c.phases, {
        start: sadeDate(fromIso, "before", ctx),
        end: sadeDate(toIso, "after", ctx),
        phases: joinWords(phases, ctx),
      }),
    };
  });
}

export interface ChangeToCome {
  key: string;
  /** "5 Dec 2026" on the clock at birth */
  date: string;
  /** "Rahu into Capricorn, Ketu into Cancer" / "Jupiter moves back into Cancer" / "Saturn enters Aries" / "Jupiter enters Leo for good" */
  text: string;
}

const SLOW: readonly SignChangePlanet[] = ["Sa", "Ju", "Ra", "Ke"];

/**
 * "Sign changes still to come in this period" (Antardasha cards, spec §9, D-187 D2 A); empty = no block.
 * Only the changes in [max(asOf, startUtc), endUtc) (O-017, D-299); a change exactly at the calculation
 * moment is not "to come".
 */
export function signChangesToCome(ctx: ListContext, startUtc: string, endUtc: string): ChangeToCome[] {
  const c = ctx.t.periodCard.toCome;
  const tr = ctx.t.lists.transits;
  const { signChanges, asOf } = ctx.result.transits;
  const now = Date.parse(asOf);
  const start = Date.parse(startUtc);
  const end = Date.parse(endUtc);
  const rows: (ChangeToCome & { at: number; order: number; rahu?: string; paired?: boolean })[] = [];
  for (const planet of SLOW) {
    const list = signChanges[planet];
    list.forEach((x, i) => {
      const at = Date.parse(x.utc);
      // The filter only drops rows: `i` and `list` below are still the planet's full list (O-017).
      if (at <= now || at < start || at >= end) return;
      const date = ctx.date(x.utc);
      const sign = signName(x.toSign, ctx.t);
      const name = grahaName(planet, ctx.t);
      if (planet === "Ke") {
        // Ketu shares Rahu's row when they change on the same day (they always do: the mean node).
        const ra = rows.find((r) => r.rahu !== undefined && !r.paired && r.date === date);
        if (ra) {
          ra.text = fill(c.nodes, { rahu: ra.rahu!, ketu: sign });
          ra.paired = true;
          return;
        }
      }
      if (planet === "Ra") {
        rows.push({ key: `Ra-${x.utc}`, date, text: fill(c.node, { planet: name, sign }), at, order: 2, rahu: sign });
        return;
      }
      let text: string;
      if (planet === "Ke") text = fill(c.node, { planet: name, sign });
      else if (x.kind === "enters-again") text = fill(i < list.length - 1 ? c.forGood : c.again, { planet: name, sign });
      else text = fill(tr.crossingInline[x.kind], { planet: name, sign });
      rows.push({ key: `${planet}-${x.utc}`, date, text, at, order: SLOW.indexOf(planet) });
    });
  }
  return rows.sort((a, b) => a.at - b.at || a.order - b.order).map(({ key, date, text }) => ({ key, date, text }));
}
