// "More about <Planet>" inside the house card (step 0.5.5, design spec §7.4, D-158, D-162; replaces the
// planet pages of 0.5.3): one planet's own facts, as words, built only from the chart response the chart
// page already has (chart.bodies, chart.houses, chart.aspects, dashas, transits incl. Sade Sati). Display
// only: every sign, lord, aspect, period and date is the engine's. Pure functions, tested in
// planet-opener.test.ts (all 29 reference births, every D1 house, every planet).
//
// In this order: Navamsa (its D9 sign, D-162 b) · Rules (the houses whose lord it is; none for Rahu/Ketu,
// D-012) · Looks at (its graha drishti, D-012, with the signs and the planets there; none for Rahu/Ketu) ·
// Looked at by (inverted from chart.aspects, grouped by the house they look from) · Its periods (its own
// Mahadasha and its Antardasha inside the current Mahadasha; dates on the clock at birth, D-098) · Today
// in the sky (the transits) · Sade Sati (Saturn only, the "Right now" line). No planet-level life areas
// (D-162 c).

import type { ChartResponse } from "@jathag/api";
import { fill } from "./chart-format";
import { periodYears } from "./chart-sections";
import { dateOnBirthClock } from "./date-format";
import type { Messages } from "./i18n";
import { GRAHA_ORDER, grahaName, signName, type GrahaCode, type ListContext } from "./list-context";
import { sadeSatiStatus } from "./transit-view";

type Chart = ChartResponse["chart"];

const ordinal = (n: number, t: Messages) => t.chart.southChart.ordinals[n - 1]!;
const isNode = (g: GrahaCode) => g === "Ra" || g === "Ke";

/** The houses this graha rules (chart.houses lords), in house order. None for Rahu and Ketu. */
export function ruledHouses(chart: Chart, g: GrahaCode): { house: number; sign: number }[] {
  return chart.houses.filter((h) => h.lord === g).map((h) => ({ house: h.house, sign: h.sign }));
}

/** The grahas whose aspect (chart.aspects, D-012) falls on a house, in the engine's order. */
export function lookedAtBy(chart: Chart, house: number, except?: GrahaCode): GrahaCode[] {
  return GRAHA_ORDER.filter((g) => g !== except && chart.aspects[g].houses.includes(house));
}

/** "a", "a and b", "a, b and c" (the site's usual list). */
function joinPlain(items: readonly string[], t: Messages): string {
  const and = t.chartPage.lifeAreas.and;
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")}${and}${items[items.length - 1]}`;
}

/**
 * A list of houses that may carry "with Sun and Mercury": "a and b" for two plain items, otherwise
 * "a, b, and c" (the comma before the last "and" keeps "with Sun and Mercury, and 3rd house" readable).
 */
function joinHouses(items: readonly string[], plain: boolean, t: Messages): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2 && plain) return joinPlain(items, t);
  return `${items.slice(0, -1).join(", ")}${t.houseCard.opener.lastAnd}${items[items.length - 1]}`;
}

export interface OpenerView {
  code: GrahaCode;
  /** "More about Saturn" */
  label: string;
  /** "Cancer": the planet's sign in the Navamsa (D9). */
  navamsa: string;
  /** "Your 6th house (Capricorn) and 7th house (Aquarius)." Null for Rahu and Ketu. */
  rules: string | null;
  /** "Your 8th house (Pisces), 12th house (Cancer) with Sun and Mercury, and 3rd house (Libra)." Null for Rahu and Ketu. */
  looksAt: string | null;
  /** "Mars from your 9th house (Aries); Jupiter from your 1st house (Leo)." or "No planet looks at it." */
  lookedAtBy: string;
  /** Its Mahadasha, then its Antardasha in the Mahadasha running now. */
  periods: string[];
  /** "Capricorn (R) · 10th from the Moon · 6th from the Lagna · next sign change 23 Feb 2028" */
  sky: string;
  /** Saturn only: "Setting phase, until 23 Feb 2028" (a link to the Sade Sati section). */
  sadeSati: string | null;
}

/** The periods lines (D-155 wording; D-098 dates). */
export function openerPeriods(g: GrahaCode, ctx: ListContext): string[] {
  const t = ctx.t;
  const o = t.houseCard.opener;
  const a = t.houseCard.active;
  const { dashas } = ctx.result;
  const asOf = Date.parse(dashas.asOf);
  const birth = Date.parse(dashas.vimshottari.birthUtc);
  const year = (utc: string) => dateOnBirthClock(utc, ctx.result.clock.utcOffsetSeconds).year;
  const name = grahaName(g, t);
  const lines: string[] = [];

  // Its Mahadasha: every lord has exactly one in the 120-year cycle.
  const all = dashas.vimshottari.mahadashas;
  const md = all.find((x) => x.lord === g);
  const cur = dashas.current.mahadasha;
  if (md) {
    if (cur?.lord === g) lines.push(fill(o.now, { text: fill(a.nowMaha, { planet: name, date: ctx.date(md.end) }) }));
    else if (Date.parse(md.start) > asOf) {
      const next = all.find((x) => Date.parse(x.start) > asOf);
      const text = fill(a.nextMaha, { planet: name, date: ctx.date(md.start), years: periodYears(md.start, md.end) });
      lines.push(next === md ? fill(o.next, { text }) : `${text}.`);
    } else if (md.containsBirth && Date.parse(md.start) < birth) lines.push(fill(o.mahaPastBeforeBirth, { planet: name, end: year(md.end) }));
    else lines.push(fill(o.mahaPast, { planet: name, start: year(md.start), end: year(md.end) }));
  }

  // Its Antardasha inside the Mahadasha running now.
  if (cur) {
    const curMd = all[cur.path[0]!]!;
    const ai = curMd.antardashas.findIndex((x) => x.lord === g);
    const ad = curMd.antardashas[ai]!;
    const maha = grahaName(curMd.lord, t);
    if (ad.endedBeforeBirth) lines.push(fill(o.antarBeforeBirth, { planet: name, maha }));
    else {
      const text = fill(o.antar, { planet: name, maha, start: ctx.date(ad.start), end: ctx.date(ad.end) });
      const now = dashas.current.antardasha?.path[0] === cur.path[0] && dashas.current.antardasha?.path[1] === ai;
      lines.push(now ? fill(o.now, { text }) : `${text}.`);
    }
  } else lines.push(o.antarNone);
  return lines;
}

const SIGN_CHANGERS = ["Ju", "Sa", "Ra", "Ke"] as const;

/** "Capricorn (R) · 10th from the Moon · 6th from the Lagna", plus the next sign change for Ju, Sa, Ra, Ke. */
export function openerSky(g: GrahaCode, ctx: ListContext): string {
  const t = ctx.t;
  const o = t.houseCard.opener;
  const { transits } = ctx.result;
  const pos = transits.positions[g];
  let sky = fill(o.sky, {
    sign: signName(pos.sign, t),
    retrograde: !isNode(g) && pos.retrograde ? t.houseCard.planets.retrograde : "",
    fromMoon: ordinal(pos.houseFromMoon, t),
    fromLagna: ordinal(pos.houseFromLagna, t),
  });
  if (g === "Su" || g === "Mo") sky += fill(o.skyMore, { text: o.neverRetrograde });
  if ((SIGN_CHANGERS as readonly string[]).includes(g)) {
    const next = transits.signChanges[g as (typeof SIGN_CHANGERS)[number]].find((c) => Date.parse(c.utc) > Date.parse(transits.asOf));
    sky += fill(o.skyMore, { text: next ? fill(o.nextChange, { date: ctx.date(next.utc) }) : o.noChange });
  }
  return sky;
}

/**
 * Saturn's Sade Sati line: the status of the Sade Sati section (spec §6.7) with its end date, without the
 * "Sade Sati:" of the "Right now" link (the label above it already says so).
 */
export function openerSadeSati(ctx: ListContext): string {
  const o = ctx.t.houseCard.opener;
  const ss = sadeSatiStatus(ctx);
  return ss.current ? fill(o.sadeSati, { status: ss.statusText, date: ss.current.end }) : fill(o.sadeSatiNone, { status: ss.statusText, next: ss.nextText });
}

/** One planet's opener (D1 only). */
export function planetOpener(g: GrahaCode, ctx: ListContext): OpenerView {
  const t = ctx.t;
  const o = t.houseCard.opener;
  const { chart } = ctx.result;
  const b = chart.bodies[g];
  const houseItem = (house: number) => fill(o.houseItem, { house: ordinal(house, t), sign: signName(chart.houses[house - 1]!.sign, t) });

  let rules: string | null = null;
  let looksAt: string | null = null;
  if (!isNode(g)) {
    rules = fill(o.your, { houses: joinPlain(ruledHouses(chart, g).map((r) => houseItem(r.house)), t) });
    const houses = chart.aspects[g].houses;
    let plain = true;
    const items = houses.map((h) => {
      const there = chart.houses[h - 1]!.occupants as GrahaCode[];
      if (!there.length) return houseItem(h);
      plain = false;
      return fill(o.houseWith, { item: houseItem(h), planets: joinPlain(there.map((x) => grahaName(x, t)), t) });
    });
    looksAt = items.length ? fill(o.your, { houses: joinHouses(items, plain, t) }) : null;
  }

  // Looked at by: grouped by the house they look from, in the planets' order.
  const groups = new Map<number, GrahaCode[]>();
  for (const x of lookedAtBy(chart, b.house, g)) groups.set(chart.bodies[x].house, [...(groups.get(chart.bodies[x].house) ?? []), x]);
  const by = [...groups].map(([from, gs]) => fill(o.lookedFrom, { planets: joinPlain(gs.map((x) => grahaName(x, t)), t), item: houseItem(from) }));

  return {
    code: g,
    label: fill(t.houseCard.planets.more, { planet: grahaName(g, t) }),
    navamsa: signName(b.navamsaSign, t),
    rules,
    looksAt,
    lookedAtBy: by.length ? `${by.join(o.groupSeparator)}.` : o.lookedAtByNone,
    periods: openerPeriods(g, ctx),
    sky: openerSky(g, ctx),
    sadeSati: g === "Sa" ? openerSadeSati(ctx) : null,
  };
}
