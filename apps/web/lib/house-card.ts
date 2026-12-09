// The house card (step 0.5.4, design spec §7.4, D-154, D-155, FR-CH-09): what one house of the drawn chart
// holds, as words, built only from the chart response the chart page already has (chart.houses with lord
// and occupants, chart.bodies, chart.aspects, lifeAreas, dashas). Display only: nothing astrological is
// worked out here; every sign, lord, aspect and life-area link is the engine's. Pure functions, tested in
// house-card.test.ts (all 29 reference births, all 12 houses, D1 and D9).
//
// - D1: the title is the house's life area (one area per house since 0.6.3.3, D-194; the title since
//   0.6.3.3.1, D-197 Q3 A: no eyebrow, no "<nth> house · <Sign>" title; the dialog is named
//   "<nth> house, <Sign>: <area>"), the house meaning and description (the 6th with the wellness line), the sign and its lord, the planets in the
//   house, the planets looking at it (graha drishti, D-012, inverted from chart.aspects),
//   "Periods that touch this area" (step 0.7.5.4, D-255; it replaced D-155's now / next block) and "In today's sky" (step 0.6.3.1: the planets whose sign today is
//   this house's sign, lib/transit-card.ts). Since 0.7.5.3.1 (D-250) the D1 card is one column with the
//   readings (lib/readings.ts): the SIGN · LORD · PLANETS tiles and "Its lord, <planet>" are here; the
//   "What this means for you · Coming soon" box is gone.
// - D9 (facts only, D-154 item 3): houses counted from the Navamsa Lagna; the sign, its lord (the same lord
//   table as the D1 houses: chart.houses holds every sign once) and where that lord sits in the D9, the
//   planets in it, and the Navamsa note.
// - D2, D3, D4, D7, D10, D12 (step 0.6.1.1, spec §7.5, D-167 item 6): facts only, as the D9, from the
//   engine's own houses for that chart (`chart.divisional[n].houses`, counted from its Lagna), with the
//   chart's gold note at the top and "<Name> house meanings come … later".

import type { ChartResponse } from "@jathag/api";
import { degreeInSign, fill, tableRows } from "./chart-format";
import { chartNumber, chartSigns, houseFromLagna, isVarga, signIn, signOfHouse, vargaName, type BodyCode, type ChartKind, type VargaKind } from "./drawn-chart";
import type { Messages } from "./i18n";
import { GRAHA_ORDER, grahaName, LIFE_AREA_ORDER, signName, type DashaLevel, type GrahaCode, type LifeAreaId, type ListContext } from "./list-context";
import { lookedAtBy, planetOpener, type OpenerView } from "./planet-opener";
import { planetRef } from "./readings";
import { houseSky, type HouseSkyView } from "./transit-card";

type Chart = ChartResponse["chart"];

const ordinal = (n: number, t: Messages) => t.chart.southChart.ordinals[n - 1]!;
const isNode = (code: BodyCode) => code === "Ra" || code === "Ke";

/** "Jupiter", "Jupiter and Venus", "Sun, Moon and Mars". */
export function joinNames(names: readonly string[], t: Messages): string {
  const and = t.chartPage.lifeAreas.and;
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")}${and}${names[names.length - 1]}`;
}

/** The lord of a sign (1–12): the engine's lord of the D1 house that holds that sign. */
export function lordOfSign(chart: Chart, sign: number): GrahaCode {
  return chart.houses.find((h) => h.sign === sign)!.lord as GrahaCode;
}

/** The engine's houses of a varga (D2 … D12), counted from that chart's own Lagna. */
function vargaHouses(chart: Chart, kind: VargaKind) {
  return chart.divisional[String(chartNumber(kind)) as keyof Chart["divisional"]].houses;
}

/** The sign of a house (1–12) in this chart (houses counted from that chart's own Lagna). */
export function houseSign(chart: Chart, kind: ChartKind, house: number): number {
  if (kind === "d1") return chart.houses[house - 1]!.sign;
  if (isVarga(kind)) return vargaHouses(chart, kind)[house - 1]!.sign;
  return signOfHouse(house, signIn(chart, "La", kind));
}

/** The house a body sits in, in this chart. */
export function houseOfBody(chart: Chart, kind: ChartKind, code: BodyCode): number {
  return kind === "d1" ? chart.bodies[code].house : houseFromLagna(signIn(chart, code, kind), signIn(chart, "La", kind));
}

/** The grahas in a house (Lagna not counted), in the planet table's order (Su Mo Ma Me Ju Ve Sa Ra Ke). */
export function houseOccupants(chart: Chart, kind: ChartKind, house: number): GrahaCode[] {
  if (kind === "d1") return [...chart.houses[house - 1]!.occupants] as GrahaCode[];
  if (isVarga(kind)) return [...vargaHouses(chart, kind)[house - 1]!.occupants] as GrahaCode[];
  const sign = houseSign(chart, kind, house);
  return GRAHA_ORDER.filter((g) => signIn(chart, g, kind) === sign);
}

/** The dropdown's options: "1st · Leo" … "12th · Cancer", in house order for this chart. */
export function houseOptions(chart: Chart, kind: ChartKind, t: Messages): { house: number; label: string }[] {
  return Array.from({ length: 12 }, (_, i) => ({
    house: i + 1,
    label: fill(t.houseCard.option, { house: ordinal(i + 1, t), sign: signName(houseSign(chart, kind, i + 1), t) }),
  }));
}

// ---------------------------------------------------------------- "Periods that touch this area" (0.7.5.4)

/** Why a period shows: its planet rules the house, sits in it, or both. */
export type PeriodReason = "rules" | "sits" | "rulesAndSits";

export interface AreaPeriodRow {
  /** "3" (a Mahadasha) / "3-2" (an Antardasha): positions in the timeline, as the period cards' paths. */
  key: string;
  path: number[];
  level: Extract<DashaLevel, "mahadasha" | "antardasha">;
  lord: GrahaCode;
  /** "Long-term · Mahadasha" / "Medium-term · Antardasha" (the Right now tier labels). */
  label: string;
  /** "Saturn Mahadasha" / "Jupiter Antardasha in the Saturn Mahadasha" */
  title: string;
  /** "11 Oct 2027 – 11 Oct 2046" on the clock at birth */
  range: string;
  reason: PeriodReason;
  /** "Rules this house" / "Sits in this house" / "Rules this house and sits in it" */
  reasonText: string;
  /** Running at the calculation moment (the API's `dashas.current`). */
  current: boolean;
  /** The row button's name: "Saturn Mahadasha, 11 Oct 2027 to 11 Oct 2046, rules this house, open". */
  ariaLabel: string;
}

export interface AreaPeriodsView {
  /** "From today to 11 Oct 2046, the end of the Saturn Mahadasha."; null when no Mahadasha is running. */
  window: string | null;
  rows: AreaPeriodRow[];
  /** The plain line when there is no row: no Mahadasha running, or nothing in the window. */
  none: string | null;
  /** "Dates use the clock at birth (UTC+5:30)." */
  clock: string;
}

/** Phones show this many rows before "Show all <n> periods" (spec §6.13, D-255). */
export const AREA_PERIODS_FOLDED = 5;

/** The planets whose periods touch a house: its lord, then the planets in it (Rahu/Ketu count; D-155). */
export function activeLords(chart: Chart, house: number): GrahaCode[] {
  const h = chart.houses[house - 1]!;
  const lord = h.lord as GrahaCode;
  return [lord, ...(h.occupants as GrahaCode[]).filter((g) => g !== lord)];
}

/** Why a planet's period touches a house, or null when it does not. */
export function periodReason(chart: Chart, house: number, g: GrahaCode): PeriodReason | null {
  const h = chart.houses[house - 1]!;
  const rules = h.lord === g;
  const sits = (h.occupants as GrahaCode[]).includes(g);
  return rules && sits ? "rulesAndSits" : rules ? "rules" : sits ? "sits" : null;
}

const samePath = (a: readonly number[] | undefined, b: readonly number[]) =>
  a !== undefined && a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The D1 house card's "Periods that touch this area" (step 0.7.5.4, D-246, D-255, FR-LA-03, FR-TIME-07):
 * from the calculation moment to the end of the Mahadasha after the running one (the running one's end
 * when it is the last), every Mahadasha whose lord touches the house and every Antardasha (inside any
 * Mahadasha of that stretch) whose lord does; ended periods left out, the running ones marked. One flat
 * list, earlier start first, a Mahadasha before an Antardasha that starts with it. Nothing is worked out
 * here: the periods are the API's, the rule is activeLords'.
 */
export function areaPeriods(house: number, ctx: ListContext): AreaPeriodsView {
  const t = ctx.t;
  const w = t.houseCard.periods;
  const { chart, dashas } = ctx.result;
  const clock = fill(t.lists.clockPointer, { offset: ctx.offset });
  const running = dashas.current.mahadasha;
  if (!running) return { window: null, rows: [], none: w.noMahadasha, clock };

  const all = dashas.vimshottari.mahadashas;
  const mi = running.path[0]!;
  const last = Math.min(mi + 1, all.length - 1);
  const asOf = Date.parse(dashas.asOf);
  const label = (level: AreaPeriodRow["level"]) => fill(t.lists.tierLabel, { term: t.lists.termsTitle[level], level: t.lists.levels[level] });

  const linked = new Set(activeLords(chart, house));
  const found: { at: number; row: AreaPeriodRow }[] = [];
  const add = (level: AreaPeriodRow["level"], path: number[], p: { lord: GrahaCode; start: string; end: string }, title: string) => {
    if (!linked.has(p.lord) || Date.parse(p.end) <= asOf) return;
    const reason = periodReason(chart, house, p.lord)!;
    const start = ctx.date(p.start);
    const end = ctx.date(p.end);
    const current = samePath(dashas.current[level]?.path, path);
    const reasonText = w[reason];
    const lower = reasonText.charAt(0).toLocaleLowerCase("en") + reasonText.slice(1);
    found.push({
      at: Date.parse(p.start),
      row: {
        key: path.join("-"),
        path,
        level,
        lord: p.lord,
        label: label(level),
        title,
        range: fill(t.lists.dateRange, { start, end }),
        reason,
        reasonText,
        current,
        ariaLabel: fill(current ? w.rowLabelNow : w.rowLabel, { period: title, start, end, reason: lower }),
      },
    });
  };
  for (let i = mi; i <= last; i++) {
    const m = all[i]!;
    const maha = grahaName(m.lord, t);
    add("mahadasha", [i], m, fill(t.periodCard.mahaTitle, { planet: maha }));
    m.antardashas.forEach((a, ai) => add("antardasha", [i, ai], a, fill(w.antarTitle, { planet: grahaName(a.lord, t), maha })));
  }
  // Stable sort: at the same start the Mahadasha (added first) stays before its first Antardasha.
  const rows = found.sort((a, b) => a.at - b.at).map((f) => f.row);
  const end = all[last]!;
  return {
    window: fill(w.window, { date: ctx.date(end.end), planet: grahaName(end.lord, t) }),
    rows,
    none: rows.length ? null : w.none,
    clock,
  };
}

/** "Show all 12 periods" / "Show fewer periods"; null with AREA_PERIODS_FOLDED rows or fewer (no button). */
export function areaPeriodsFoldLabel(count: number, open: boolean, t: Messages): string | null {
  if (count <= AREA_PERIODS_FOLDED) return null;
  return open ? t.houseCard.periods.showFewer : fill(t.houseCard.periods.showAll, { n: count });
}

// ---------------------------------------------------------------- the card

export interface CardPlanet {
  code: GrahaCode;
  /** "Saturn" */
  name: string;
  /** D1 only: its one-line nature. */
  nature: string | null;
  /** D1 only: "In Capricorn · Shravana, pada 2 · Own sign (R)". */
  facts: string | null;
  /** D1 only, when combust: "Combust: close to the Sun" (after the facts line). */
  combust: string | null;
  /** D1 only: "More about <Planet>" (step 0.5.5, D-158); D9 cards are facts only. */
  opener: OpenerView | null;
}

export interface HouseCardView {
  kind: ChartKind;
  house: number;
  sign: number;
  /** The house dropdown's name for screen readers: "House" / "Navamsa house" / "Dasamsa house". */
  selectLabel: string;
  /** D1: the life area ("Intelligence, education, creativity & children"); D9: "Navamsa 7th house · Aquarius". */
  title: string;
  /** The dialog's full name: "5th house, Sagittarius: Intelligence, …" (D1) / the title (D9, vargas). */
  dialogLabel: string;
  options: { house: number; label: string }[];
  /** D1: the one-line meaning and the 2–3 sentence description. */
  meaning: string | null;
  description: string | null;
  signName: string;
  signLine: string;
  lord: GrahaCode;
  /** "Its lord Saturn sits in your 6th house (Capricorn)" / "Its lord Sun sits right here, in your 1st house." */
  lordText: string;
  /** D1 only, when the lord sits elsewhere: the house the lord link switches the card to (0.5.5). */
  lordHouse: number | null;
  /** 1st house of the D1 only: "Your Lagna: 8°31′ Leo · Magha, pada 3." */
  lagnaLine: string | null;
  planets: CardPlanet[];
  /** D1 only. */
  looking: { lines: string[]; none: string | null } | null;
  /** D1: the house's life area (one per house, D-194), the card's title; null for D9 and the vargas. */
  area: LifeAreaId | null;
  /** D1 6th house: "General wellness only, not medical advice." (FR-LA-04), else null. */
  healthNote: string | null;
  /** D1 only (step 0.7.5.4): "Periods that touch this area". */
  periods: AreaPeriodsView | null;
  /** D1 only (step 0.6.3.1, spec §7.4): the planets passing through this house today. */
  sky: HouseSkyView | null;
  /** D1 only (0.7.5.3.1): the three small tiles under the description: sign, lord, the planets or "None". */
  tiles: { sign: string; lord: string; planets: string } | null;
  /** D1 only: "Its lord, the Sun" / "Its lord, Mars". */
  lordHeading: string | null;
  /** D9 and the vargas: "<Name> house meanings come with the readings in a later version of Jathag." */
  navamsaNote: string | null;
  /** Vargas only (spec §7.5): the chart's gold note, shown at the top ("[Dasamsa (D-10).] Each sign …"). */
  chartNote: string | null;
}

export function houseCardView(kind: ChartKind, house: number, ctx: ListContext): HouseCardView {
  const t = ctx.t;
  const c = t.houseCard;
  const { chart } = ctx.result;
  const sign = houseSign(chart, kind, house);
  const lord = lordOfSign(chart, sign);
  const lordHouse = houseOfBody(chart, kind, lord);
  const lordHere = kind === "d1" && lordHouse === house;
  const name = isVarga(kind) ? vargaName(kind, t.chart) : "";
  const lordText = fill(lordHere ? c.sign.lordHere : kind === "d1" ? c.sign.lord : kind === "d9" ? c.sign.lordNavamsa : c.sign.lordVarga, {
    name,
    planet: grahaName(lord, t),
    house: ordinal(lordHouse, t),
    sign: signName(houseSign(chart, kind, lordHouse), t),
  });
  const occupants = houseOccupants(chart, kind, house);
  const rows = tableRows(chart, t.chart);
  const planets: CardPlanet[] = occupants.map((g) => {
    if (kind !== "d1") return { code: g, name: grahaName(g, t), nature: null, facts: null, combust: null, opener: null };
    const row = rows.find((r) => r.code === g)!;
    const b = chart.bodies[g];
    let facts = fill(c.planets.facts, { sign: row.sign, nakshatra: row.nakshatra, pada: row.pada });
    if (!isNode(g) && b.dignity !== null) facts += fill(c.planets.dignity, { dignity: row.dignity });
    if (!isNode(g) && b.retrograde === true) facts += c.planets.retrograde;
    return {
      code: g,
      name: grahaName(g, t),
      nature: c.natures[g],
      facts,
      combust: b.combust === true ? c.planets.combust : null,
      opener: planetOpener(g, ctx),
    };
  });

  const base = {
    kind,
    house,
    sign,
    options: houseOptions(chart, kind, t),
    signName: signName(sign, t),
    signLine: c.signLines[sign - 1]!,
    lord,
    lordText,
    lordHouse: kind === "d1" && !lordHere ? lordHouse : null,
    lagnaLine: null as string | null,
    planets,
  };
  if (kind === "d9") {
    return {
      ...base,
      selectLabel: c.selectNavamsa,
      title: fill(c.titleNavamsa, { house: ordinal(house, t), sign: signName(sign, t) }),
      dialogLabel: fill(c.titleNavamsa, { house: ordinal(house, t), sign: signName(sign, t) }),
      meaning: null,
      description: null,
      looking: null,
      area: null,
      healthNote: null,
      periods: null,
      sky: null,
      tiles: null,
      lordHeading: null,
      navamsaNote: c.navamsaNote,
      chartNote: null,
    };
  }
  if (isVarga(kind)) {
    return {
      ...base,
      selectLabel: fill(c.selectVarga, { name }),
      title: fill(c.titleVarga, { name, house: ordinal(house, t), sign: signName(sign, t) }),
      dialogLabel: fill(c.titleVarga, { name, house: ordinal(house, t), sign: signName(sign, t) }),
      meaning: null,
      description: null,
      looking: null,
      area: null,
      healthNote: null,
      periods: null,
      sky: null,
      tiles: null,
      lordHeading: null,
      navamsaNote: fill(c.vargaNote, { name }),
      chartNote: t.chartPage.chart.vargaNotices[kind],
    };
  }

  // Looking at this house: grouped by the house they look from, in the planets' order.
  const lookers = lookedAtBy(chart, house);
  const groups = new Map<number, GrahaCode[]>();
  for (const g of lookers) groups.set(chart.bodies[g].house, [...(groups.get(chart.bodies[g].house) ?? []), g]);
  const lines = [...groups].map(([from, gs]) =>
    fill(c.looking.from, { planets: joinNames(gs.map((g) => grahaName(g, t)), t), house: ordinal(from, t), sign: signName(chart.houses[from - 1]!.sign, t) }),
  );

  return {
    ...base,
    selectLabel: c.select,
    title: t.lists.lifeAreas.names[LIFE_AREA_ORDER[house - 1]!],
    dialogLabel: fill(c.dialogName, { house: ordinal(house, t), sign: signName(sign, t), area: t.lists.lifeAreas.names[LIFE_AREA_ORDER[house - 1]!] }),
    lagnaLine: house === 1 ? lagnaLine(chart, t) : null,
    meaning: c.meanings[house - 1]!,
    description: c.descriptions[house - 1]!,
    looking: { lines, none: lines.length ? null : c.looking.none },
    area: LIFE_AREA_ORDER[house - 1]!,
    healthNote: house === 6 ? c.healthNote : null,
    periods: areaPeriods(house, ctx),
    sky: houseSky(ctx, house),
    tiles: {
      sign: signName(sign, t),
      lord: grahaName(lord, t),
      planets: occupants.length ? GRAHA_ORDER.filter((g) => occupants.includes(g)).map((g) => grahaName(g, t)).join(", ") : c.tiles.none,
    },
    lordHeading: fill(c.lordHeading, { planet: planetRef(lord, t) }),
    navamsaNote: null,
    chartNote: null,
  };
}

/** "Your Lagna: 8°31′ Leo · Magha, pada 3." (degrees cut off as in the planet table, D-093). */
export function lagnaLine(chart: Chart, t: Messages): string {
  const la = chart.bodies.La;
  const d = degreeInSign(la.lon, la.sign);
  return fill(t.houseCard.sign.lagna, {
    degree: `${d.deg}°${d.min}′`,
    sign: signName(la.sign, t),
    nakshatra: t.chart.nakshatras[la.nakshatra - 1]!,
    pada: la.pada,
  });
}

/** The chart's bodies a box shows, for the box buttons' names (any chart; Lagna included as drawn). */
export function boxBodiesText(chart: Chart, kind: ChartKind, house: number, t: Messages): string {
  const sign = houseSign(chart, kind, house);
  const bodies = chartSigns(chart, kind, t.chart)[sign - 1]!.bodies;
  const c = t.chartPage.chart;
  // D9 names start with "Navamsa" and a varga's with its name ("Dasamsa 10th house, Gemini: Saturn"), so
  // the two charts' buttons can be told apart (steps 0.5.5.1, 0.6.1.1).
  // The transit chart's start with "Transits" (step 0.6.3.3.2, D-208; `chart` is then `transitChart`).
  const [full, empty] =
    kind === "d9"
      ? [c.boxLabelD9, c.boxLabelEmptyD9]
      : kind === "transits"
        ? [c.boxLabelTransits, c.boxLabelEmptyTransits]
        : isVarga(kind)
          ? [c.boxLabelVarga, c.boxLabelEmptyVarga]
          : [c.boxLabel, c.boxLabelEmpty];
  const chartName = isVarga(kind) ? vargaName(kind, t.chart) : "";
  if (!bodies.length) return fill(empty, { chart: chartName, house: ordinal(house, t), sign: signName(sign, t) });
  return fill(full, { chart: chartName, house: ordinal(house, t), sign: signName(sign, t), bodies: joinNames(bodies.map((b) => t.chart.bodies[b.code]), t) });
}
