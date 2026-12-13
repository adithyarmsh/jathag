// Which approved readings a screen shows, and the one "why" line for each (step 0.7.5.3.1, D-250, design
// spec §6.13, FR-UI-05). The reading texts themselves are never here: they come from @jathag/content,
// passed in as a `ReadingSource` (the web app loads the categories it needs on demand, lib/readings-loader.ts;
// the tests pass the whole package). Nothing astrological is worked out here: the signs, houses, lords,
// dignities and the running Mahadasha are all the engine's, read from the chart response.
//
// - "Your chart in words" (chart page, under the fact tiles): Lagna, the Moon in its sign, the birth star.
// - D1 house card: per planet (planet-table order) planet in house, planet in sign, strong or weak (only
//   for exalted, debilitated, moolatrikona or own sign; Rahu and Ketu have none); "Together here" for
//   every pair when two or more planets share the house (D-250 item 3); the house lord in its house; the
//   running Mahadasha planet in its house when that planet sits in or rules this house.
// - Since 0.7.5.3.2 (D-253, spec §6.13 last paragraph): Right now (the running Mahadasha, its planet in its
//   D1 house, the running Antardasha), the Sade Sati section (the phase running now), Transits (Saturn,
//   Jupiter, Rahu, Ketu counted from the Moon sign), the period cards (Mahadasha: the reading and its
//   planet's house; Antardasha: the one-liner), the Sade Sati card (the three phases, the running one
//   marked) and the transit card (its planet, from the Moon). Each group carries its term pop-up (Mahadasha,
//   Antardasha, Sade Sati) from the on-screen texts.
// - The whole-chart line (reminderLine): each view still carries it as `reminder`; since 0.9.7a (D-299,
//   spec §6.13) the page shows it once under "Your chart in words" and the other groups put it in their
//   term "i" (never for a group of one-liners only: Antardasha, transits; D-233, D-253).
// Without a source yet (still loading) every block that will appear is returned with `pending: true`, so
// the page can hold its place; the content package has a reading for every valid factor (its coverage test).

import type { ChartResponse } from "@jathag/api";
import type * as Content from "@jathag/content";
import { fill } from "./chart-format";
import type { Messages } from "./i18n";
import { GRAHA_ORDER, grahaName, signName, type GrahaCode } from "./list-context";

type TermText = NonNullable<ReturnType<C["term"]>>;
type Phase = "rising" | "peak" | "setting";

type Chart = ChartResponse["chart"];
type C = typeof Content;

/** The lookups a screen may use; the loader fills in the categories it has loaded. */
export type ReadingSource = Partial<
  Pick<C, "lagna" | "planetInSign" | "planetInHouse" | "houseLordInHouse" | "birthStar" | "mahadasha" | "mahadashaByHouse" | "antardasha" | "sadeSati" | "transitFromMoon" | "strongOrWeak" | "together" | "term" | "reminderLine">
>;

export interface ReadingBlockView {
  /** A stable key for this slot, e.g. "pih-Sa" (the same while loading and when loaded). */
  key: string;
  /** The reading's id in the content package ("planet_in_house_Sa_07"), null while pending. */
  id: string | null;
  pending: boolean;
  title: string;
  /** "In a nutshell"; null on one-liners (then the body shows with no button). */
  nutshell: string | null;
  body: string;
  /** The factor line of the "Why am I seeing this?" pop-up. */
  why: string;
}

const ordinal = (n: number, t: Messages) => t.chart.southChart.ordinals[n - 1]!;
const isNode = (g: GrahaCode) => g === "Ra" || g === "Ke";

/** "the Sun" / "the Moon" / "Mars" inside a sentence. */
export const planetRef = (g: GrahaCode, t: Messages) => t.readings.planetRef[g];
/** The same at the start of a sentence: "The Sun", "Mars". */
export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function block(key: string, why: string, reading: { id: string; title: string; nutshell: string | null; body: string } | null | undefined, loaded: boolean): ReadingBlockView | null {
  if (!loaded) return { key, id: null, pending: true, title: "", nutshell: null, body: "", why };
  if (!reading) return null;
  return { key, id: reading.id, pending: false, title: reading.title, nutshell: reading.nutshell, body: reading.body, why };
}

const present = <T,>(x: T | null): x is T => x !== null;

/** The whole-chart line, or null until the on-screen texts are loaded. */
export const reminderOf = (src: ReadingSource | null) => src?.reminderLine?.() ?? null;

// ---------------------------------------------------------------- the chart page

export interface ChartWordsView {
  reminder: string | null;
  blocks: ReadingBlockView[];
}

/** "Your chart in words": Lagna, the Moon in its sign, the birth star (always the D1, D-143). */
export function chartWordsView(chart: Chart, src: ReadingSource | null, t: Messages): ChartWordsView {
  const w = t.readings.why;
  const la = chart.bodies.La.sign;
  const mo = chart.bodies.Mo;
  const blocks = [
    block("lagna", fill(w.lagna, { sign: signName(la, t) }), src?.lagna?.(la), !!src?.lagna),
    block("moon-sign", fill(w.moonSign, { sign: signName(mo.sign, t) }), src?.planetInSign?.("Mo", mo.sign), !!src?.planetInSign),
    block("birth-star", fill(w.birthStar, { nakshatra: t.chart.nakshatras[mo.nakshatra - 1]! }), src?.birthStar?.(mo.nakshatra), !!src?.birthStar),
  ].filter(present);
  return { reminder: reminderOf(src), blocks };
}

// ---------------------------------------------------------------- the D1 house card

export interface HouseReadingsView {
  reminder: string | null;
  /** Per planet in the house: planet in house, planet in sign, strong or weak (when it has one). */
  planets: { code: GrahaCode; blocks: ReadingBlockView[] }[];
  /** Every pair, planet-table order, when two or more planets share the house. */
  together: ReadingBlockView[];
  /** The house lord in the house it sits in. */
  lord: ReadingBlockView | null;
  /** The running Mahadasha planet in its house, when it sits in or rules this house; else null. */
  mahadasha: ReadingBlockView | null;
}

/** The engine's dignity codes that have a strong-or-weak reading (MT shows the own-sign one, D-245). */
const DIGNITY_LINE = { EX: "exalted", DB: "debilitated", MT: "ownSign", OS: "ownSign" } as const;

/** The planets of a D1 house in the planet table's order (Su Mo Ma Me Ju Ve Sa Ra Ke). */
export function housePlanets(chart: Chart, house: number): GrahaCode[] {
  const occ = chart.houses[house - 1]!.occupants as GrahaCode[];
  return GRAHA_ORDER.filter((g) => occ.includes(g));
}

export function houseReadingsView(house: number, result: ChartResponse, src: ReadingSource | null, t: Messages): HouseReadingsView {
  const { chart, dashas } = result;
  const w = t.readings.why;
  const nth = (n: number) => ordinal(n, t);
  const planets = housePlanets(chart, house);

  const perPlanet = planets.map((g) => {
    const b = chart.bodies[g];
    const ref = capitalise(planetRef(g, t));
    const sign = signName(b.sign, t);
    const blocks = [
      block(`pih-${g}`, fill(w.planetInHouse, { planet: ref, house: nth(house) }), src?.planetInHouse?.(g, house), !!src?.planetInHouse),
      block(`pis-${g}`, fill(w.planetInSign, { planet: ref, sign }), src?.planetInSign?.(g, b.sign), !!src?.planetInSign),
    ];
    const d = !isNode(g) && b.dignity !== null && Object.hasOwn(DIGNITY_LINE, b.dignity) ? DIGNITY_LINE[b.dignity as keyof typeof DIGNITY_LINE] : null;
    if (d) blocks.push(block(`sow-${g}`, fill(w[d], { planet: ref, sign }), src?.strongOrWeak?.(g, b.dignity), !!src?.strongOrWeak));
    return { code: g, blocks: blocks.filter(present) };
  });

  const together: ReadingBlockView[] = [];
  for (let i = 0; i < planets.length; i++)
    for (let j = i + 1; j < planets.length; j++) {
      const [a, b] = [planets[i]!, planets[j]!];
      const v = block(
        `tog-${a}-${b}`,
        fill(w.together, { planet: capitalise(planetRef(a, t)), planet2: planetRef(b, t), house: nth(house) }),
        src?.together?.(a, b),
        !!src?.together,
      );
      if (v) together.push(v);
    }

  const lord = chart.houses[house - 1]!.lord as GrahaCode;
  const lordIn = chart.bodies[lord].house;
  const lordBlock = block(
    "lord",
    fill(w.houseLord, { planet: capitalise(planetRef(lord, t)), house: nth(house), house2: nth(lordIn) }),
    src?.houseLordInHouse?.(house, lordIn),
    !!src?.houseLordInHouse,
  );

  const md = dashas.current.mahadasha?.lord ?? null;
  let mahadasha: ReadingBlockView | null = null;
  if (md && (md === lord || planets.includes(md))) {
    const mdIn = chart.bodies[md].house;
    // Three wordings (fix round): sits here only · rules here and sits elsewhere · rules and sits here.
    const why =
      md !== lord
        ? fill(w.mahadasha, { name: grahaName(md, t), planet: planetRef(md, t), house: nth(mdIn) })
        : mdIn === house
          ? fill(w.mahadashaRulesHere, { name: grahaName(md, t), planet: planetRef(md, t), house: nth(house) })
          : fill(w.mahadashaRules, { name: grahaName(md, t), Planet: capitalise(planetRef(md, t)), house: nth(house), house2: nth(mdIn) });
    mahadasha = block(
      "mahadasha",
      why,
      src?.mahadashaByHouse?.(md, mdIn),
      !!src?.mahadashaByHouse,
    );
  }

  return { reminder: reminderOf(src), planets: perPlanet, together, lord: lordBlock, mahadasha };
}

/** Every block of a house card in screen order (for the tests and the "all open" checks). */
export function houseBlocksInOrder(v: HouseReadingsView): ReadingBlockView[] {
  return [...v.planets.flatMap((p) => p.blocks), ...v.together, ...(v.lord ? [v.lord] : []), ...(v.mahadasha ? [v.mahadasha] : [])];
}

// ---------------------------------------------------------------- 0.7.5.3.2: periods, Sade Sati, transits

/** A term pop-up's texts (label, title, body, more), or null until the on-screen texts are loaded. */
export const termOf = (src: ReadingSource | null, id: "mahadasha" | "antardasha" | "sade_sati"): TermText | null => src?.term?.(id) ?? null;

export interface PeriodGroupView {
  term: TermText | null;
  blocks: ReadingBlockView[];
}

export interface RightNowReadingsView {
  reminder: string | null;
  /** The Mahadasha reading, then the reading for its planet's D1 house. */
  mahadasha: PeriodGroupView;
  /** The Antardasha one-liner; null when no Antardasha is running. */
  antardasha: PeriodGroupView | null;
}

/** "What this period may bring" under Right now; null when no Mahadasha is running (no group at all). */
export function rightNowReadingsView(result: ChartResponse, src: ReadingSource | null, t: Messages): RightNowReadingsView | null {
  const { chart, dashas } = result;
  const md = dashas.current.mahadasha?.lord as GrahaCode | undefined;
  if (!md) return null;
  const w = t.readings.why;
  const name = grahaName(md, t);
  const mdIn = chart.bodies[md].house;
  const mahaBlocks = [
    block("maha", fill(w.mahadashaNow, { name }), src?.mahadasha?.(md), !!src?.mahadasha),
    block("maha-house", fill(w.mahadasha, { name, planet: planetRef(md, t), house: ordinal(mdIn, t) }), src?.mahadashaByHouse?.(md, mdIn), !!src?.mahadashaByHouse),
  ].filter(present);
  const ad = dashas.current.antardasha?.lord as GrahaCode | undefined;
  const antar = ad ? block("antar", fill(w.antardashaNow, { antar: grahaName(ad, t), name }), src?.antardasha?.(md, ad), !!src?.antardasha) : null;
  return {
    reminder: reminderOf(src),
    mahadasha: { term: termOf(src, "mahadasha"), blocks: mahaBlocks },
    antardasha: antar ? { term: termOf(src, "antardasha"), blocks: [antar] } : null,
  };
}

export interface PeriodCardReadingsView extends PeriodGroupView {
  level: "mahadasha" | "antardasha";
  /** The whole-chart line: Mahadasha cards only (the Antardasha card holds a one-liner only). */
  reminder: string | null;
}

/** "What this period means" in a period card: [m] = a Mahadasha card, [m, a] = an Antardasha card. */
export function periodCardReadingsView(result: ChartResponse, path: readonly number[], src: ReadingSource | null, t: Messages): PeriodCardReadingsView | null {
  const maha = path[0] === undefined ? undefined : result.dashas.vimshottari.mahadashas[path[0]];
  if (!maha) return null;
  const w = t.readings.why;
  const md = maha.lord as GrahaCode;
  const name = grahaName(md, t);
  if (path.length === 1) {
    const mdIn = result.chart.bodies[md].house;
    const blocks = [
      block("maha", fill(w.mahadashaOf, { name }), src?.mahadasha?.(md), !!src?.mahadasha),
      block("maha-house", fill(w.planetInHouse, { planet: capitalise(planetRef(md, t)), house: ordinal(mdIn, t) }), src?.mahadashaByHouse?.(md, mdIn), !!src?.mahadashaByHouse),
    ].filter(present);
    return { level: "mahadasha", reminder: reminderOf(src), term: termOf(src, "mahadasha"), blocks };
  }
  const antar = path.length === 2 ? maha.antardashas[path[1]!] : undefined;
  if (!antar) return null;
  const ad = antar.lord as GrahaCode;
  const b = block("antar", fill(w.antardashaOf, { antar: grahaName(ad, t), name }), src?.antardasha?.(md, ad), !!src?.antardasha);
  return { level: "antardasha", reminder: null, term: termOf(src, "antardasha"), blocks: b ? [b] : [] };
}

const PHASES: readonly Phase[] = ["rising", "peak", "setting"];

/** A Sade Sati phase reading; its factor line is the phase's own sentence ("Saturn in Aquarius, the sign before your Moon sign."). */
function phaseBlock(result: ChartResponse, phase: Phase, src: ReadingSource | null, t: Messages): ReadingBlockView | null {
  const why = fill(t.sadeSatiCard.phaseSign[phase], { sign: signName(result.transits.sadeSati.signs[phase], t) });
  return block(`ss-${phase}`, why, src?.sadeSati?.(phase), !!src?.sadeSati);
}

export interface SadeSatiReadingsView extends PeriodGroupView {
  reminder: string | null;
}

/** The Sade Sati section: the phase running now; null when no Sade Sati is running (nothing shown). */
export function sadeSatiNowReadingsView(result: ChartResponse, src: ReadingSource | null, t: Messages): SadeSatiReadingsView | null {
  const phase = result.transits.sadeSati.status.phase;
  if (phase === "none") return null;
  const b = phaseBlock(result, phase, src, t);
  return { reminder: reminderOf(src), term: termOf(src, "sade_sati"), blocks: b ? [b] : [] };
}

export interface SadeSatiCardReadingsView extends SadeSatiReadingsView {
  /** The phase running today, only when this card's Sade Sati is the one running; else null. */
  now: Phase | null;
}

/** A Sade Sati card (any period): the three phases in order, the running one marked "Now". */
export function sadeSatiCardReadingsView(result: ChartResponse, index: number, src: ReadingSource | null, t: Messages): SadeSatiCardReadingsView {
  const st = result.transits.sadeSati.status;
  const now = st.current?.index === index && st.phase !== "none" ? st.phase : null;
  return {
    reminder: reminderOf(src),
    term: termOf(src, "sade_sati"),
    blocks: PHASES.map((p) => phaseBlock(result, p, src, t)).filter(present),
    now,
  };
}

/** The four slow planets shown under the Transits table, in this order (D-250 item 4). */
export const SLOW_TRANSITS: readonly GrahaCode[] = ["Sa", "Ju", "Ra", "Ke"];

/** One planet's transit one-liner, counted from the Moon sign (the table's "From Moon" number). */
export function transitReading(result: ChartResponse, planet: GrahaCode, src: ReadingSource | null, t: Messages): ReadingBlockView | null {
  const pos = result.transits.positions[planet];
  const why = fill(t.readings.why.transit, { Planet: capitalise(planetRef(planet, t)), sign: signName(pos.sign, t), house: ordinal(pos.houseFromMoon, t) });
  return block(`transit-${planet}`, why, src?.transitFromMoon?.(planet, pos.houseFromMoon), !!src?.transitFromMoon);
}

/** "The slow planets, from your Moon": Saturn, Jupiter, Rahu, Ketu. */
export function slowTransitReadings(result: ChartResponse, src: ReadingSource | null, t: Messages): ReadingBlockView[] {
  return SLOW_TRANSITS.map((g) => transitReading(result, g, src, t)).filter(present);
}
