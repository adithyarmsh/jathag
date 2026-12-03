// The transit card and the house card's "In today's sky" (step 0.6.3.1, design spec §9.2, §7.4, D-186 Q2,
// Q3, L7 A). Built only from the chart response: today's positions (`transits.positions`), the sign
// changes of Saturn, Jupiter, Rahu and Ketu (`transits.signChanges`, which start at each planet's latest
// change, D-099), the Sade Sati status and the birth chart. Sun, Moon, Mars, Mercury and Venus get no
// dates: there is no data for them (L7 A). Pure functions, tested in transit-card.test.ts.

import { fill } from "./chart-format";
import { GRAHA_ORDER, grahaName, signName, type GrahaCode, type ListContext, type SignChangePlanet } from "./list-context";
import { signChangeLines } from "./transit-view";

const ordinal = (n: number, ctx: ListContext) => ctx.t.chart.southChart.ordinals[n - 1]!;
const isNode = (g: GrahaCode) => g === "Ra" || g === "Ke";
const SLOW: readonly GrahaCode[] = ["Sa", "Ju", "Ra", "Ke"];
export const isSlow = (g: GrahaCode): g is SignChangePlanet => SLOW.includes(g);

/** A slow planet's latest change at or before the calculation moment and its next one after it. */
function changesAround(g: SignChangePlanet, ctx: ListContext) {
  const now = Date.parse(ctx.result.transits.asOf);
  const list = ctx.result.transits.signChanges[g];
  const last = list.filter((c) => Date.parse(c.utc) <= now).at(-1) ?? null;
  const next = list.find((c) => Date.parse(c.utc) > now) ?? null;
  return { last, next };
}

export interface PlanetLink {
  code: GrahaCode;
  name: string;
  /** "Jupiter in Leo today, open" */
  label: string;
}

export interface TransitCardView {
  code: GrahaCode;
  /** The first line under the fixed title row (step 0.6.3.3.1, D-197): "On 2 Dec 2026", the calculation moment. */
  onDate: string;
  /** "Saturn in Pisces" */
  title: string;
  /** "(R) Seems to move backwards in the sky right now." (never Rahu or Ketu) */
  retrograde: string | null;
  /** Saturn, Jupiter, Rahu, Ketu: "In Pisces since 29 Mar 2025" and "Moves into Aries on 3 Jun 2027". */
  summary: { since: string | null; moves: string } | null;
  /** Saturn with a running Sade Sati: "Setting phase, until 23 Feb 2028" (the whole Sade Sati's end; opens its card). */
  sadeSati: { index: number; text: string } | null;
  house: number;
  /** "Your 8th house (Pisces), counted from your Lagna" */
  houseText: string;
  /** "The 2nd sign from your Moon sign (Aquarius)." */
  moonText: string;
  /** "Also in Leo today:" and the other planets in the same sign (empty = no line). */
  alsoLabel: string;
  alsoIn: PlanetLink[];
  /** Its next sign changes (merged lines) and the pointer to Transits; null for the fast planets. */
  next: { lines: string[]; note: string } | null;
  /** "Saturn in your birth chart" */
  birthHeading: string;
  birthHouse: number;
  /** "Sits in your 6th house (Capricorn) (R)" */
  birthText: string;
  /** The fast planets' line on why there are no dates. */
  fastNote: string | null;
  /** The clock note, only when the card shows a date besides today. */
  clock: string | null;
}

export function transitCardView(ctx: ListContext, g: GrahaCode): TransitCardView {
  const t = ctx.t;
  const c = t.transitCard;
  const { transits, chart } = ctx.result;
  const pos = transits.positions[g];
  const name = grahaName(g, t);
  const sign = signName(pos.sign, t);

  let summary: TransitCardView["summary"] = null;
  let next: TransitCardView["next"] = null;
  if (isSlow(g)) {
    const { last, next: n } = changesAround(g, ctx);
    summary = {
      since: last ? fill(c.since, { sign, date: ctx.date(last.utc) }) : null,
      moves: n ? fill(n.kind === "moves-back" ? c.movesBack : c.moves, { sign: signName(n.toSign, t), date: ctx.date(n.utc) }) : c.noMove,
    };
    const now = Date.parse(transits.asOf);
    const lines = signChangeLines(ctx, isNode(g) ? "nodes" : (g as "Sa" | "Ju"))
      .filter((l) => l.events.some((e) => Date.parse(e.utc) > now))
      .slice(0, 3)
      .map((l) => l.text);
    next = { lines, note: fill(c.nextNote, { planet: name }) };
  }

  // One end date per Sade Sati everywhere (the status card, Right now, Saturn's opener): the end of the
  // whole Sade Sati, not of the current phase.
  const ss = transits.sadeSati.status;
  const sadeSati =
    g === "Sa" && ss.current && ss.phase !== "none"
      ? {
          index: ss.current.index,
          text: fill(t.houseCard.opener.sadeSati, {
            status: t.lists.sadeSati.status[ss.phase],
            date: ss.current.end ? ctx.date(ss.current.end) : t.lists.sadeSati.afterData,
          }),
        }
      : null;

  const birth = chart.bodies[g];
  const birthSign = signName(chart.houses[birth.house - 1]!.sign, t);
  return {
    code: g,
    onDate: fill(c.onDate, { date: ctx.date(transits.asOf) }),
    title: fill(c.title, { planet: name, sign }),
    retrograde: !isNode(g) && pos.retrograde ? c.retrograde : null,
    summary,
    sadeSati,
    house: pos.houseFromLagna,
    houseText: fill(c.house, { house: ordinal(pos.houseFromLagna, ctx), sign }),
    moonText: fill(c.moon, { house: ordinal(pos.houseFromMoon, ctx), sign: signName(transits.natal.moonSign, t) }),
    alsoLabel: fill(c.alsoIn, { sign }),
    alsoIn: GRAHA_ORDER.filter((x) => x !== g && transits.positions[x].sign === pos.sign).map((x) => ({ code: x, name: grahaName(x, t), label: fill(c.rowLabel, { planet: grahaName(x, t), sign }) })),
    next,
    birthHeading: fill(c.birthHeading, { planet: name }),
    birthHouse: birth.house,
    birthText:
      fill(t.periodCard.sits, { house: ordinal(birth.house, ctx), sign: birthSign }) +
      (!isNode(g) && birth.retrograde ? t.houseCard.planets.retrograde : ""),
    fastNote: isSlow(g) ? null : fill(g === "Mo" ? c.fastMoon : c.fast, { planet: name }),
    clock: isSlow(g) ? fill(t.lists.clockNote, { offset: ctx.offset }) : null,
  };
}

export interface SkyRow {
  code: GrahaCode;
  name: string;
  /** "until 25 Jan 2027" (Saturn, Jupiter, Rahu, Ketu: their next sign change) / "today" */
  note: string;
  /** The row's name: "Jupiter in Leo until 25 Jan 2027, open" */
  label: string;
}

export interface HouseSkyView {
  /** "Passing through this house on 2 Dec 2026:" */
  intro: string;
  rows: SkyRow[];
  /** "No planet is passing through this house today." when none */
  none: string | null;
}

/** "In today's sky" of a D1 house card: the planets whose sign today is this house's sign. */
export function houseSky(ctx: ListContext, house: number): HouseSkyView {
  const t = ctx.t;
  const c = t.houseCard.sky;
  const { transits, chart } = ctx.result;
  const sign = chart.houses[house - 1]!.sign;
  const rows = GRAHA_ORDER.filter((g) => transits.positions[g].sign === sign).map((g): SkyRow => {
    const n = isSlow(g) ? changesAround(g, ctx).next : null;
    const note = isSlow(g) ? (n ? fill(c.until, { date: ctx.date(n.utc) }) : c.noChange) : c.today;
    const name = grahaName(g, t);
    const where = { planet: name, sign: signName(sign, t) };
    const label = n ? fill(c.rowLabelUntil, { ...where, date: ctx.date(n.utc) }) : fill(t.transitCard.rowLabel, where);
    return { code: g, name, note, label };
  });
  return { intro: fill(c.intro, { date: ctx.date(transits.asOf) }), rows, none: rows.length ? null : c.none };
}
