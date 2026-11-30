// The planet pages /planet/<slug> (step 0.5.3, design spec §8, D-151): addresses, titles and the view
// model of one page (Lagna or one of the nine grahas), built only from the chart response that the chart
// page already has (bodies, houses, aspects, lifeAreas, dashas, transits). Display only: no astrology is
// worked out here; every number is the planet table's (chart-format.ts tableRows), every link the API's.
// Pure functions, tested in planet-page.test.ts (all 29 reference births).
//
// The address carries only the slug and the profile id or "sample", never a birth detail (D-151 item 2);
// the title never carries the name either ("Saturn in your chart · Jathag").

import type { ChartResponse } from "@jathag/api";
import { fill, tableRows, TABLE_BODIES } from "./chart-format";
import type { ChartOwner, ChartSource } from "./chart-page";
import { chartSourceFromUrl } from "./chart-page";
import { rightNowView, periodYears } from "./chart-sections";
import { dateOnBirthClock } from "./date-format";
import { GRAHA_ORDER, grahaName, signName, type GrahaCode, type LifeAreaId, type ListContext } from "./list-context";
import type { Messages } from "./i18n";

export type BodyCode = keyof ChartResponse["chart"]["bodies"];

/** Address names, in the planet table's order (Lagna first; spec §3.2 chips use the same order). */
export const PLANET_SLUGS = ["lagna", "sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"] as const;
export type PlanetSlug = (typeof PLANET_SLUGS)[number];

const SLUG_OF: Record<BodyCode, PlanetSlug> = {
  La: "lagna",
  Su: "sun",
  Mo: "moon",
  Ma: "mars",
  Me: "mercury",
  Ju: "jupiter",
  Ve: "venus",
  Sa: "saturn",
  Ra: "rahu",
  Ke: "ketu",
};

export const slugOf = (code: BodyCode): PlanetSlug => SLUG_OF[code];

/** "saturn" → "Sa"; anything else → null (the page is then a 404). */
export function codeOfSlug(slug: string): BodyCode | null {
  const i = (PLANET_SLUGS as readonly string[]).indexOf(slug);
  return i < 0 ? null : TABLE_BODIES[i]!;
}

/** The birth a planet page shows: the profile's id or the sample, as /chart ("&edit" means nothing here). */
export function planetSourceFromUrl(search: string): ChartSource | null {
  const s = chartSourceFromUrl(search);
  return s?.kind === "profile" ? { ...s, edit: false } : s;
}

type Source = { kind: "sample" } | { kind: "profile"; id: string };

/** "/planet/saturn?profile=<id>" or "/planet/saturn?sample". */
export function planetHref(code: BodyCode, source: Source): string {
  const q = source.kind === "sample" ? "sample" : `profile=${encodeURIComponent(source.id)}`;
  return `/planet/${SLUG_OF[code]}?${q}`;
}

/** The chart page of the same birth, with a section ("#sade-sati") when given. */
export function chartHrefFor(source: Source, hash = ""): string {
  const base = source.kind === "sample" ? "/chart?sample" : `/chart?profile=${encodeURIComponent(source.id)}`;
  return hash ? `${base}#${hash}` : base;
}

/** "Saturn in your chart · Jathag" / "Saturn in the sample chart · Jathag": no name, no birth detail. */
export function planetTitle(code: BodyCode, sample: boolean, t: Messages): string {
  return fill(sample ? t.planetPage.titleSample : t.planetPage.title, { planet: t.chart.bodies[code] });
}

/** "Meera's chart" / "Your chart" / "Sample chart" (the back link, after its arrow). */
export function backLabel(owner: ChartOwner, t: Messages): string {
  const b = t.planetPage.back;
  if (owner.kind === "sample") return b.sample;
  if (owner.kind === "own") return b.own;
  return fill(b.named, { name: owner.name });
}

// ---------------------------------------------------------------- facts

export type InfoKey = keyof Messages["planetPage"]["info"];

export interface FactTile {
  key: string;
  label: string;
  value: string;
  /** A muted line under the value (dignity, lord, house meaning …), or null. */
  sub: string | null;
  /** A second muted line (combust). */
  sub2: string | null;
  info: InfoKey | null;
  /** The Lagna lord tile links to its planet's page. */
  link: BodyCode | null;
}

const ordinal = (n: number, t: Messages) => t.chart.southChart.ordinals[n - 1]!;
const isNode = (code: BodyCode) => code === "Ra" || code === "Ke";

/** The houses this graha rules (chart.houses lords), in house order: [{house, sign}]. */
export function ruledHouses(chart: ChartResponse["chart"], code: BodyCode): { house: number; sign: number }[] {
  return chart.houses.filter((h) => h.lord === code).map((h) => ({ house: h.house, sign: h.sign }));
}

/** The grahas whose aspect (chart.aspects, D-012) falls on a house, in the engine's order. */
export function lookedAtBy(chart: ChartResponse["chart"], house: number, except?: BodyCode): GrahaCode[] {
  return GRAHA_ORDER.filter((g) => g !== except && chart.aspects[g].houses.includes(house));
}

/** The fact tiles of one page (spec §8, D-151; the Lagna page has its own set). */
export function factTiles(code: BodyCode, chart: ChartResponse["chart"], t: Messages): FactTile[] {
  const p = t.planetPage.tiles;
  const row = tableRows(chart, t.chart).find((r) => r.code === code)!;
  const b = chart.bodies[code];
  const tile = (key: string, label: string, value: string, more: Partial<FactTile> = {}): FactTile => ({
    key,
    label,
    value,
    sub: null,
    sub2: null,
    info: null,
    link: null,
    ...more,
  });
  const sign = tile("sign", p.sign, row.sign, code === "La" || isNode(code) ? {} : { sub: row.dignity, info: "dignity" });
  const degree = tile("degree", p.degree, row.degree, { sub: p.degreeSub });
  const nakshatra = tile("nakshatra", p.nakshatra, fill(p.nakshatraValue, { nakshatra: row.nakshatra, pada: row.pada }), {
    sub: fill(p.nakshatraLord, { planet: t.chart.bodies[b.nakshatraLord] }),
    info: "nakshatra",
  });
  const navamsa = tile("navamsa", p.navamsa, signName(b.navamsaSign, t), { sub: p.navamsaSub, info: "navamsa" });
  const byNames = (list: GrahaCode[]) => (list.length ? list.map((g) => grahaName(g, t)).join(p.comma) : p.none);

  if (code === "La") {
    const lord = chart.houses[0]!.lord;
    const lb = chart.bodies[lord];
    return [
      sign,
      degree,
      nakshatra,
      navamsa,
      tile("lagna-lord", p.lagnaLord, fill(p.lagnaLordValue, { planet: t.chart.bodies[lord], house: ordinal(lb.house, t), sign: signName(lb.sign, t) }), { link: lord }),
      tile("looked-at-by", p.lookedAtBy, byNames(lookedAtBy(chart, 1))),
    ];
  }

  const g = code as GrahaCode;
  const retro =
    code === "Su" || code === "Mo" ? p.never : isNode(code) ? p.notMarked : b.retrograde ? p.yes : p.no;
  const ruled = ruledHouses(chart, code);
  const aspect = chart.aspects[g];
  const looks = isNode(code)
    ? tile("looks-at", p.looksAt, p.looksAtNone)
    : tile("looks-at", p.looksAt, aspect.houses.map((h) => ordinal(h, t)).join(p.separator), {
        sub: aspect.bodies.length ? fill(p.looksAtPlanets, { planets: aspect.bodies.map((x) => grahaName(x, t)).join(p.comma) }) : p.looksAtEmpty,
      });
  return [
    sign,
    degree,
    nakshatra,
    tile("house", p.house, ordinal(b.house, t), { sub: t.planetPage.houseMeanings[b.house - 1]! }),
    tile("retrograde", p.retrograde, retro, { sub2: b.combust ? p.combust : null, info: "retrograde" }),
    navamsa,
    tile(
      "rules",
      p.rules,
      ruled.length ? ruled.map((r) => fill(p.rulesItem, { house: ordinal(r.house, t), sign: signName(r.sign, t) })).join(p.separator) : p.rulesNone,
    ),
    looks,
    tile("looked-at-by", p.lookedAtBy, byNames(lookedAtBy(chart, b.house, code))),
  ];
}

// ---------------------------------------------------------------- the heading and summary

/** "In Meera's chart" / "In your chart" / "In the sample chart". */
function ownerWords(owner: ChartOwner, t: Messages): string {
  const o = t.planetPage.summary.owner;
  if (owner.kind === "sample") return o.sample;
  if (owner.kind === "own") return o.own;
  return fill(o.named, { name: owner.name });
}

/**
 * The accent-soft summary sentence, with [brackets] around the words drawn bold (lib/i18n richText):
 * "In Meera's chart Saturn is in [Capricorn], its own sign, in the [6th house], and it was [retrograde]
 * at birth." The dignity only when exalted, debilitated, moolatrikona or own sign; never "retrograde"
 * for Rahu and Ketu (nor the Sun and Moon, who never are).
 */
export function summarySentence(code: BodyCode, chart: ChartResponse["chart"], owner: ChartOwner, t: Messages): string {
  const s = t.planetPage.summary;
  const b = chart.bodies[code];
  if (code === "La") {
    const lord = chart.houses[0]!.lord;
    return fill(s.lagna, {
      owner: ownerWords(owner, t),
      sign: signName(b.sign, t),
      nakshatra: t.chart.nakshatras[b.nakshatra - 1]!,
      lord: t.chart.bodies[lord],
      house: ordinal(chart.bodies[lord].house, t),
    });
  }
  const dignity = b.dignity && b.dignity in s.dignity ? s.dignity[b.dignity as keyof typeof s.dignity] : "";
  return fill(s.planet, {
    owner: ownerWords(owner, t),
    planet: t.chart.bodies[code],
    sign: signName(b.sign, t),
    dignity: isNode(code) ? "" : dignity,
    house: ordinal(b.house, t),
    retrograde: !isNode(code) && b.retrograde === true ? s.retrograde : "",
  });
}

// ---------------------------------------------------------------- life areas

export interface LifeAreaRow {
  area: LifeAreaId;
  name: string;
  /** "rules the 7th", "rules and sits in the 6th" … (the chart page's wording, without the planet) */
  reason: string;
  /** Health: "General wellness only, not medical advice." */
  note: string | null;
}

/** The life areas a graha is linked to (lifeAreas, D-104), in the engine's order. None for the Lagna. */
export function lifeAreaRows(code: BodyCode, ctx: ListContext): LifeAreaRow[] {
  if (code === "La") return [];
  const t = ctx.t;
  const l = t.planetPage.lifeAreas;
  const and = t.chartPage.lifeAreas.and;
  const join = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")}${and}${items[items.length - 1]}`);
  return ctx.result.lifeAreas[code as GrahaCode].map((link) => {
    const rules = link.reasons.filter((r) => r.kind === "rules").map((r) => r.house).sort((a, b) => a - b);
    const sits = link.reasons.find((r) => r.kind === "occupies")?.house;
    const houses = join(rules.map((h) => ordinal(h, t)));
    let reason: string;
    if (sits === undefined) reason = fill(l.rules, { houses });
    else if (!rules.length) reason = fill(l.sits, { house: ordinal(sits, t) });
    else if (rules.length === 1 && rules[0] === sits) reason = fill(l.rulesAndSitsSame, { house: ordinal(sits, t) });
    else reason = fill(l.rulesAndSits, { houses, house: ordinal(sits, t) });
    return {
      area: link.area,
      name: t.lists.lifeAreas.names[link.area],
      reason,
      note: link.area === "health" ? t.chartPage.lifeAreas.healthNote : null,
    };
  });
}

// ---------------------------------------------------------------- timing

export interface MahaTiming {
  state: "now" | "next" | "past";
  /** "Saturn Mahadasha" */
  name: string;
  /** "Running now, until 11 Oct 2046" / "Starts 11 Oct 2027, lasts 19 years" / "Ran 1993 – 2011" */
  text: string;
  beganBeforeBirth: boolean;
}

export interface AntarTiming {
  /** "Saturn Antardasha in the Jupiter Mahadasha" */
  name: string;
  /** "3 Feb 2024 – 17 Aug 2026", or "Ended before birth" */
  text: string;
  now: boolean;
  beganBeforeBirth: boolean;
}

export interface Timing {
  maha: MahaTiming | null;
  /** Null text = no Mahadasha is running now (before birth / after the 120 years). */
  antar: AntarTiming | null;
  antarNone: string | null;
  /** "Capricorn (R) · 10th from the Moon · 6th from the Lagna" */
  sky: string;
  /** Saturn only: "Sade Sati: setting phase, until 23 Feb 2028" (the chart page's wording) */
  sadeSati: string | null;
  /** Jupiter, Saturn, Rahu, Ketu: the next sign change ("Saturn enters Aries") with its date. */
  nextChange: { date: string; text: string } | null | "none";
}

const SIGN_CHANGERS = ["Ju", "Sa", "Ra", "Ke"] as const;

/** "<Planet> and your timing" (D-151 Q5 A). Null for the Lagna (no timing block). */
export function planetTiming(code: BodyCode, ctx: ListContext): Timing | null {
  if (code === "La") return null;
  const g = code as GrahaCode;
  const t = ctx.t;
  const m = t.planetPage.timing;
  const { dashas, transits } = ctx.result;
  const asOf = Date.parse(dashas.asOf);
  const birth = Date.parse(dashas.vimshottari.birthUtc);
  const year = (utc: string) => dateOnBirthClock(utc, ctx.result.clock.utcOffsetSeconds).year;
  const name = grahaName(g, t);

  // Its Mahadasha: every lord has exactly one in the 120-year cycle.
  const mi = dashas.vimshottari.mahadashas.findIndex((x) => x.lord === g);
  const md = dashas.vimshottari.mahadashas[mi];
  let maha: MahaTiming | null = null;
  if (md) {
    const beganBeforeBirth = md.containsBirth && Date.parse(md.start) < birth;
    const current = dashas.current.mahadasha?.lord === g;
    const state = current ? "now" : Date.parse(md.start) > asOf ? "next" : "past";
    const text =
      state === "now"
        ? fill(m.mahaNow, { date: ctx.date(md.end) })
        : state === "next"
          ? fill(m.mahaNext, { date: ctx.date(md.start), years: periodYears(md.start, md.end) })
          : fill(m.mahaPast, { start: year(md.start), end: year(md.end) });
    maha = { state, name: fill(m.mahaName, { planet: name }), text, beganBeforeBirth };
  }

  // Its Antardasha inside the Mahadasha running now.
  let antar: AntarTiming | null = null;
  let antarNone: string | null = null;
  const cur = dashas.current.mahadasha;
  if (cur) {
    const curMd = dashas.vimshottari.mahadashas[cur.path[0]!]!;
    const ai = curMd.antardashas.findIndex((a) => a.lord === g);
    const ad = curMd.antardashas[ai]!;
    const now = dashas.current.antardasha?.path[0] === cur.path[0] && dashas.current.antardasha?.path[1] === ai;
    antar = {
      name: fill(m.antarName, { planet: name, maha: grahaName(curMd.lord, t) }),
      text: ad.endedBeforeBirth ? m.antarBeforeBirth : fill(t.lists.dateRange, { start: ctx.date(ad.start), end: ctx.date(ad.end) }),
      now,
      beganBeforeBirth: !ad.endedBeforeBirth && ad.containsBirth && Date.parse(ad.start) < birth,
    };
  } else antarNone = m.antarNone;

  // Today in the sky.
  const pos = transits.positions[g];
  const sky = fill(m.sky, {
    sign: signName(pos.sign, t),
    retrograde: !isNode(code) && pos.retrograde ? m.skyRetrograde : "",
    fromMoon: ordinal(pos.houseFromMoon, t),
    fromLagna: ordinal(pos.houseFromLagna, t),
  });

  // Saturn: the Sade Sati line exactly as "Right now" words it.
  const sadeSati = g === "Sa" ? rightNowView(ctx).sadeSatiLink : null;

  // Jupiter, Saturn, Rahu, Ketu: the next sign change (the "Next sign changes" wording).
  let nextChange: Timing["nextChange"] = null;
  if ((SIGN_CHANGERS as readonly string[]).includes(g)) {
    const next = transits.signChanges[g as (typeof SIGN_CHANGERS)[number]].find((c) => Date.parse(c.utc) > Date.parse(transits.asOf));
    nextChange = next
      ? { date: ctx.date(next.utc), text: fill(t.lists.transits.crossingInline[next.kind], { planet: name, sign: signName(next.toSign, t) }) }
      : "none";
  }

  return { maha, antar, antarNone, sky, sadeSati, nextChange };
}

// ---------------------------------------------------------------- the planet list beside the chart

export interface PlanetListRow {
  code: BodyCode;
  /** "Saturn · Capricorn · 6th (R)" — always the D1 birth facts (D-151 item 1). */
  text: string;
  /** The same with the short sign name ("Saturn · Cap · 6th (R)"), used when a row would not fit. */
  short: string;
}

/** Ten rows, Lagna first; shown as two columns of five (Lagna … Mercury, then Jupiter … Ketu). */
export function planetListRows(chart: ChartResponse["chart"], t: Messages): PlanetListRow[] {
  return TABLE_BODIES.map((code) => {
    const b = chart.bodies[code];
    const retro = code !== "La" && !isNode(code) && b.retrograde === true;
    const row = (sign: string) => {
      const text = fill(t.chartPage.planetList.row, { planet: t.chart.bodies[code], sign, house: ordinal(b.house, t) });
      return retro ? `${text} ${t.chart.southChart.retrogradeMark}` : text;
    };
    return { code, text: row(signName(b.sign, t)), short: row(t.chart.signsShort[b.sign - 1]!) };
  });
}
