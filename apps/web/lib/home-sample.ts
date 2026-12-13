// What the home page shows from the sample chart (step 0.9.8, D-292, design spec §5.5, FR-HOME-07,
// FR-HOME-08): the views of "Sky right now", the feature section's sample pieces (the chart drawings'
// data, the Mahadasha bar with its Now marker, the Leo Lagna nutshell) and the questions section's floating
// cards (Right now, Your birth day, Sade Sati). Display only: every value comes from ONE chart response of
// the sample birth (R01) calculated on the server for the current moment (lib/server/home-sample.ts), plus
// the Moon's tithi and nakshatra at that moment (the engine's `lunarParts`). Nothing date-dependent is
// typed in here; a different `asOf` moves every live value (home-sample.test.ts). Words from en.json
// (D-063); the tithi and nakshatra names are the Panchanga section's own.

import type { ChartResponse } from "@jathag/api";
import { fill } from "./chart-format";
import { dateOnBirthClock, formatCalendarDate } from "./date-format";
import type { Messages } from "./i18n";
import { listContext } from "./list-context";
import { moonPhase, type MoonPhase } from "./moon-phase";
import { masaParts, tithiLine, tithiValue } from "./panchanga-view";
import { periodProgress } from "./progress";
import { sadeSatiCard } from "./chart-sections";
import { sadeSatiStatus } from "./transit-view";

type Chart = ChartResponse["chart"];
type Level = keyof ChartResponse["dashas"]["current"];

/** Indian Standard Time, UTC+5:30: the clock of the sky card's dates (spec §5.5). */
export const IST_OFFSET_SECONDS = 19_800;

/** The Moon's tithi and nakshatra at the calculation moment (the engine's lunarParts on the transit Sun and Moon). */
export interface SkyParts {
  tithi: number;
  nakshatra: number;
}

export interface SkyPlanet {
  /** "Saturn" */
  name: string;
  /** "in Pisces" */
  sign: string;
  /** "until 3 Jun 2027" */
  until: string;
}

export interface SkyView {
  /** "13 Dec 2026": the date of the calculation on the IST calendar (shown in capitals by CSS) */
  date: string;
  /** "The Moon is in Capricorn, in the star Shravana": the sign from the engine's sidereal Moon longitude */
  moon: string;
  /** "Shukla Ashtami, the 8th day of the waxing Moon" */
  tithi: string;
  phase: MoonPhase;
  planets: SkyPlanet[];
}

export interface TimelineSegment {
  /** "Ju", or "" when the segment is too narrow for a name (under 5 years) */
  short: string;
  /** Length from birth (the first one) or its start, in years */
  years: number;
  state: "done" | "now" | "future";
}

export interface TimelineView {
  segments: TimelineSegment[];
  /** Where the Now marker stands, 0–1 of the whole bar */
  now: number;
  /** "Now · age 34" */
  label: string;
}

export interface PanelTier {
  level: Level;
  /** "Jupiter Mahadasha" */
  name: string;
  /** "until Oct 2027" */
  until: string;
  /** 0–100 */
  percent: number;
}

export type PanelSadeSati =
  | { kind: "now"; title: string; detail: string; shares: number[]; current: number; today: number }
  | { kind: "none"; text: string };

export interface PanelView {
  tiers: PanelTier[];
  birthDay: { tithi: string; line: string; nakshatra: string; month: string | null };
  sadeSati: PanelSadeSati;
}

export interface HomeSample {
  /** The sample chart for the four slideshow frames: only what the D1 and D9 drawings read (no vargas). */
  chart: Chart;
  timeline: TimelineView;
  /** The approved Lagna nutshell (lagna_05 for the sample's Leo Lagna), read from the reading data. */
  nutshell: { sign: string; text: string } | null;
  /** null when it cannot be worked out: then the card is not shown and nothing else moves. */
  sky: SkyView | null;
  panel: PanelView;
}

/** The chart for the slideshow: the D1 and D9 drawings read the bodies and houses, never `divisional`. */
export function drawingChart(chart: Chart): Chart {
  return { ...chart, divisional: {} as Chart["divisional"] };
}

/** "Oct 2027" on the clock at birth. */
function monthYear(utc: string, offset: number, t: Messages): string {
  const d = dateOnBirthClock(utc, offset);
  return `${t.lists.monthsShort[d.month - 1]} ${d.year}`;
}

/** Whole years from the birth date to the date of `asOf`, both on the clock at birth. */
export function ageAt(result: Pick<ChartResponse, "utc" | "clock">, asOf: string): number {
  const off = result.clock.utcOffsetSeconds;
  const b = dateOnBirthClock(result.utc, off);
  const n = dateOnBirthClock(asOf, off);
  const before = n.month < b.month || (n.month === b.month && n.day < b.day);
  return n.year - b.year - (before ? 1 : 0);
}

/** The nine Mahadashas from birth as one bar, with today's place on it (spec §5.5 "Your life timeline"). */
export function timelineView(result: ChartResponse, t: Messages): TimelineView {
  const asOf = result.dashas.asOf;
  const now = Date.parse(asOf);
  const birth = Date.parse(result.utc);
  const mahas = result.dashas.vimshottari.mahadashas.filter((m) => !m.endedBeforeBirth);
  const end = Date.parse(mahas[mahas.length - 1]!.end);
  const YEAR = 365.2425 * 86_400_000;
  const segments = mahas.map((m): TimelineSegment => {
    const s = Math.max(birth, Date.parse(m.start));
    const e = Date.parse(m.end);
    const years = (e - s) / YEAR;
    return {
      short: years >= 5 ? t.chart.abbreviations[m.lord] : "",
      years,
      state: e <= now ? "done" : s <= now ? "now" : "future",
    };
  });
  return {
    segments,
    now: Math.min(1, Math.max(0, (now - birth) / (end - birth))),
    label: fill(t.home.features.now, { age: ageAt(result, asOf) }),
  };
}

/** "Sky right now" (FR-HOME-08): the Moon's nakshatra and tithi now, Saturn and Jupiter with their next sign change. */
export function skyView(result: ChartResponse, parts: SkyParts, t: Messages): SkyView {
  const w = t.chartPage.panchanga;
  const s = t.home.sky;
  const asOf = Date.parse(result.transits.asOf);
  const pos = result.transits.positions;
  const nakshatra = t.chart.nakshatras[parts.nakshatra - 1];
  if (!nakshatra) throw new Error(`nakshatra must be 1–27, got ${parts.nakshatra}`);
  const edge = parts.tithi === 15 || parts.tithi === 30;
  const planets = (["Sa", "Ju"] as const).map((code): SkyPlanet => {
    const next = result.transits.signChanges[code].find((c) => Date.parse(c.utc) > asOf);
    if (!next) throw new Error(`no next sign change for ${code}`);
    return {
      name: t.chart.bodies[code],
      sign: fill(s.planetIn, { sign: t.chart.signs[pos[code].sign - 1]! }),
      until: fill(s.until, { date: formatCalendarDate(dateOnBirthClock(next.utc, IST_OFFSET_SECONDS), t.lists.monthsShort) }),
    };
  });
  // The Moon's sign from the same calculation (the engine's sidereal longitude), never from the nakshatra:
  // three nakshatras span two signs (Krittika, Mrigashira, Punarvasu, …).
  const moonSign = t.chart.signs[pos.Mo.sign - 1];
  if (!moonSign) throw new Error(`Moon sign must be 1–12, got ${pos.Mo.sign}`);
  const today = dateOnBirthClock(result.transits.asOf, IST_OFFSET_SECONDS);
  return {
    date: fill(s.date, { day: today.day, month: t.lists.monthsShort[today.month - 1]!, year: today.year }),
    moon: fill(s.moon, { sign: moonSign, nakshatra }),
    tithi: fill(edge ? s.tithiFullOrNew : s.tithi, { tithi: tithiValue(parts.tithi, w), line: lowerFirst(tithiLine(parts.tithi, w), !edge) }),
    phase: moonPhase(pos.Su.lon, pos.Mo.lon),
    planets,
  };
}

const lowerFirst = (text: string, yes: boolean) => (yes ? text.charAt(0).toLowerCase() + text.slice(1) : text);

/** The three floating cards of the questions section (spec §5.5), from the sample chart now. */
export function panelView(result: ChartResponse, t: Messages): PanelView {
  const p = t.home.panel;
  const pc = t.periodCard;
  const off = result.clock.utcOffsetSeconds;
  const asOf = result.dashas.asOf;
  const titles: Record<Level, string> = { mahadasha: pc.mahaTitle, antardasha: pc.antarTitle, pratyantardasha: pc.pratyTitle };
  const tiers = (["mahadasha", "antardasha", "pratyantardasha"] as const).flatMap((level): PanelTier[] => {
    const c = result.dashas.current[level];
    if (!c) return [];
    return [
      {
        level,
        name: fill(titles[level], { planet: t.chart.bodies[c.lord] }),
        until: fill(p.until, { date: monthYear(c.end, off, t) }),
        percent: periodProgress(c.start, c.end, asOf)?.percent ?? 0,
      },
    ];
  });

  const w = t.chartPage.panchanga;
  const pa = result.panchanga;
  const birthDay = pa
    ? { tithi: tithiValue(pa.tithi, w), line: tithiLine(pa.tithi, w), nakshatra: t.chart.nakshatras[pa.nakshatra - 1]!, month: masaParts(pa, w)?.value ?? null }
    : { tithi: "", line: "", nakshatra: "", month: null };

  const ctx = listContext(result, t);
  const card = sadeSatiCard(ctx);
  const status = sadeSatiStatus(ctx);
  let sadeSati: PanelSadeSati;
  if (card.phase !== "none" && card.segments && card.today !== null && status.current) {
    sadeSati = {
      kind: "now",
      title: t.lists.sadeSati.status[card.phase],
      detail: fill(p.phaseUntil, { phase: t.lists.sadeSati.status[card.phase], date: status.current.end }),
      shares: card.segments.map((s) => s.share),
      current: card.segments.findIndex((s) => s.current),
      today: card.today,
    };
  } else {
    const next = result.transits.sadeSati.status.next;
    sadeSati = { kind: "none", text: next?.start ? fill(p.none, { year: dateOnBirthClock(next.start, off).year }) : p.noneLater };
  }
  return { tiers, birthDay, sadeSati };
}

/** Everything the home page shows from the sample chart. A failing sky view leaves only the sky card out. */
export function homeSampleView(result: ChartResponse, parts: SkyParts, nutshell: string | null, t: Messages): HomeSample {
  let sky: SkyView | null = null;
  try {
    sky = skyView(result, parts, t);
  } catch {
    sky = null;
  }
  return {
    chart: drawingChart(result.chart),
    timeline: timelineView(result, t),
    nutshell: nutshell ? { sign: t.chart.signs[result.chart.bodies.La.sign - 1]!, text: nutshell } : null,
    sky,
    panel: panelView(result, t),
  };
}
