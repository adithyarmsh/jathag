// Lunar month (masa) and the year of the 60-year cycle (samvatsara) at birth (step 0.9.3.1, FR-CALC-11,
// D-205). Part of the Panchanga (panchanga.ts). IDs only (D-063): month 1 Chaitra … 12 Phalguna, year
// 1 Prabhava … 60 Akshaya, kind 'adhika' | 'nija' | null (the JHora answer key's fields and meanings).
//
// CONVENTION = JHora's (D-205 Q4 A):
//   - Amanta months: a month runs from one New Moon to the next. A New Moon is the moment the Moon's
//     sidereal longitude catches up with the Sun's (Moon − Sun = 0°). The New Moon moment itself belongs
//     to the NEW month (start inclusive, like tithi 1 starting at Moon − Sun = 0°), so a birth on Amavasya
//     (tithi 30) is still in the ending month.
//   - A month is named from the Sun's sidereal (Lahiri) sign at its starting New Moon:
//     Pisces → 1 Chaitra, Aries → 2 Vaishakha, … Aquarius → 12 Phalguna, i.e. month = (sign mod 12) + 1.
//     With one solar sign change (sankranti) in the month this is the usual rule "Chaitra is the month in
//     which the Sun enters Aries".
//   - ADHIKA: a month in which the Sun changes no sign (same sign at both of its New Moons). It takes the
//     next month's name, which is what the rule above already gives (the next month starts with the Sun
//     in the same sign). The month after an adhika month is NIJA (the regular one of that name).
//   - KSHAYA (two sign changes in one month; very rare, last in 1983, next in 2124): the month keeps the
//     name from its starting sign, i.e. the name of its FIRST sankranti, and the name of the second is
//     skipped (the "lost" month). The kind stays null: there is no adhika or nija month. Not in the answer
//     key; tested by hand.
//   - Samvatsara: the 60-year cycle counted from Ugadi, the start of the amanta Chaitra; the year from
//     Ugadi 1987 is 1 Prabhava (as tests/reference/checks.test.ts assumes). A birth from the start of
//     Chaitra (an adhika Chaitra included) to the end of Phalguna belongs to the year that started at that
//     Chaitra. Worked out from the month: the Chaitra that began the year started (month − 1) lunar months
//     before this month's New Moon, give or take one month for an adhika or kshaya month, which always
//     lands between mid-February and mid-May of one calendar year; that calendar year is the year Y, and
//     samvatsara = ((Y − 1987) mod 60) + 1.
//
// THE NEW MOON SEARCH (Swiss Ephemeris through the adapter, D-007; no astronomy from scratch): the
// elongation e = (Moon − Sun) mod 360° only ever grows (the Moon is always faster: 10–16°/day relative),
// so stepping one day at a time (at most 16° a step) a New Moon lies in exactly the step where e wraps
// from near 360° back to near 0°. That step is then narrowed to the second by interpolation and halving
// on the signed elongation (−180°, 180°], as the sign-change search does (transits.ts). The reported New
// Moon is the FIRST whole UTC second with Moon − Sun ≥ 0°. Three New Moons are needed: the one starting
// the birth's month, the one ending it (for adhika) and, when needed, the one before (for nija).
//
// The New Moon before the starting one is only needed when the Sun at the starting New Moon is at least
// NIJA_MIN_DEGREES into its sign: the Sun moves at least 27.9° in any lunar month (0.953°/day × 29.27
// days), so if it is less far in, it was in the previous sign a month earlier and the month cannot be nija.
//
// BEFORE THE DATA: if the New Moon starting the birth's month falls before the ephemeris data
// (1800-01-01 01:08:07 UTC), all three fields are null; the rest of the Panchanga is unchanged. That is
// every birth before the first New Moon of 1800, 1800-01-25 03:21:00 UTC (see masa.test.ts).
//
// Deterministic (NFR-DET-01): never reads the clock.

import type { EphemerisAdapter } from './ephemeris/types.ts';
import { EPHEMERIS_DATA_END, EPHEMERIS_DATA_START } from './transits.ts';
import { normalizeDegrees } from './zodiac.ts';

const SEC = 1000;
const DAY_MS = 86_400_000;
/** Mean synodic month in days (only for the year's rough Chaitra estimate, never for a New Moon). */
const SYNODIC_DAYS = 29.530589;
const DATA_START_MS = Date.parse(EPHEMERIS_DATA_START);
const DATA_END_MS = Date.parse(EPHEMERIS_DATA_END);
/** The longest search for one New Moon, in one-day steps (a lunar month is under 30 days). */
const MAX_STEPS = 32;
/** Below this many degrees into its sign at the starting New Moon, the Sun rules out a nija month (see the header). */
export const NIJA_MIN_DEGREES = 27;

export type LunarMonthKind = 'adhika' | 'nija';

export interface Masa {
  /** 1 Chaitra … 12 Phalguna (amanta); null before the ephemeris data. */
  lunarMonth: number | null;
  /** 'adhika' (extra month), 'nija' (the regular month after one) or null. */
  lunarMonthKind: LunarMonthKind | null;
  /** 1 Prabhava … 60 Akshaya; null before the ephemeris data. */
  samvatsara: number | null;
}

/** The New Moons around a birth (ms since 1970 UTC, whole seconds). Exported for tests. */
export interface NewMoons {
  /** The New Moon before `start` (starts the previous month); null when it is not needed (see the header). */
  before: number | null;
  /** The last New Moon at or before the birth: starts the birth's month. */
  start: number;
  /** The first New Moon after the birth: ends the birth's month. */
  end: number;
}

const NULL_MASA: Masa = Object.freeze({ lunarMonth: null, lunarMonthKind: null, samvatsara: null });

/** Julian day (UT) for an instant, through the adapter, the same way the chart gets it. */
function jdAt(eph: EphemerisAdapter, ms: number): number {
  const d = new Date(ms);
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + (d.getUTCSeconds() + d.getUTCMilliseconds() / 1e3) / 3600;
  return eph.julianDayUt(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), hours);
}

/** Sidereal Sun and Moon at an instant. */
function sunMoon(eph: EphemerisAdapter, ms: number): { sun: number; moon: number } {
  const jd = jdAt(eph, ms);
  return { sun: eph.siderealBody(jd, 'Su').lon, moon: eph.siderealBody(jd, 'Mo').lon };
}

/** Moon − Sun in [0, 360). */
const elongation = (p: { sun: number; moon: number }) => normalizeDegrees(p.moon - p.sun);
/** Moon − Sun in [−180, 180): negative just before a New Moon, positive just after. */
const signedElongation = (p: { sun: number; moon: number }) => ((elongation(p) + 180) % 360) - 180;
/** Sidereal sign 1–12 of a longitude. */
const signOf = (lon: number) => Math.floor(normalizeDegrees(lon) / 30) + 1;

/**
 * Narrow [lo, hi] (whole seconds; Moon − Sun < 0° at lo, ≥ 0° at hi, both within 180°) to 1 second and
 * return hi, the first second with Moon − Sun ≥ 0°. Interpolation, with halving whenever a step does not
 * at least halve the bracket (as `narrow` in transits.ts).
 */
function narrowNewMoon(eph: EphemerisAdapter, lo: number, hi: number): number {
  let gLo = signedElongation(sunMoon(eph, lo));
  let gHi = signedElongation(sunMoon(eph, hi));
  let halveNext = false;
  while (hi - lo > SEC) {
    const width = hi - lo;
    let mid = !halveNext && gLo !== gHi ? lo + (width * gLo) / (gLo - gHi) : lo + width / 2;
    if (!Number.isFinite(mid)) mid = lo + width / 2;
    mid = Math.min(Math.max(Math.floor(mid / SEC) * SEC, lo + SEC), hi - SEC);
    const g = signedElongation(sunMoon(eph, mid));
    if (g < 0) {
      lo = mid;
      gLo = g;
    } else {
      hi = mid;
      gHi = g;
    }
    halveNext = hi - lo > width / 2;
  }
  return hi;
}

/**
 * The last New Moon at or before `ms` (whole second), or null if it is before the ephemeris data.
 * Steps back one day at a time until Moon − Sun wraps, then narrows that day.
 */
export function newMoonAtOrBefore(eph: EphemerisAdapter, ms: number): number | null {
  let hi = Math.floor(ms / SEC) * SEC;
  if (hi < DATA_START_MS) return null;
  let eHi = elongation(sunMoon(eph, hi));
  for (let i = 0; i < MAX_STEPS; i++) {
    const lo = hi - DAY_MS;
    if (lo < DATA_START_MS) return null;
    const eLo = elongation(sunMoon(eph, lo));
    if (eLo > eHi) {
      // Moon − Sun wrapped between lo and hi. If hi itself is exactly on the New Moon (e = 0) it is the answer.
      if (eHi === 0) return hi;
      return narrowNewMoon(eph, lo, hi);
    }
    hi = lo;
    eHi = eLo;
  }
  throw new Error('No New Moon found within 32 days (the ephemeris answers are not as expected).');
}

/** The first New Moon strictly after `ms` (whole second), or null if it is after the ephemeris data. */
export function newMoonAfter(eph: EphemerisAdapter, ms: number): number | null {
  let lo = Math.floor(ms / SEC) * SEC;
  let eLo = elongation(sunMoon(eph, lo));
  for (let i = 0; i < MAX_STEPS; i++) {
    const hi = lo + DAY_MS;
    if (hi > DATA_END_MS) return null;
    const eHi = elongation(sunMoon(eph, hi));
    if (eHi < eLo) {
      // Wrapped in (lo, hi]. lo has e > 0 (a New Moon exactly at lo is not "after"), so lo is on the old side.
      return narrowNewMoon(eph, lo, hi);
    }
    lo = hi;
    eLo = eHi;
  }
  throw new Error('No New Moon found within 32 days (the ephemeris answers are not as expected).');
}

/**
 * The New Moons around a birth, or null if one that is needed is outside the ephemeris data.
 * `before` is searched only when `needBefore(start)` says so.
 */
export function newMoonsAround(eph: EphemerisAdapter, birthMs: number, needBefore: (startMs: number) => boolean = () => true): NewMoons | null {
  const start = newMoonAtOrBefore(eph, birthMs);
  if (start === null) return null;
  const end = newMoonAfter(eph, birthMs);
  if (end === null) return null;
  if (!needBefore(start)) return { before: null, start, end };
  const before = newMoonAtOrBefore(eph, start - SEC);
  if (before === null) return null;
  return { before, start, end };
}

/** Month 1–12 from the Sun's sidereal sign at the month's starting New Moon (Pisces 12 → 1 Chaitra). */
export function monthFromSunSign(sign: number): number {
  if (!Number.isInteger(sign) || sign < 1 || sign > 12) throw new RangeError(`Sign must be 1–12, got ${sign}.`);
  return (sign % 12) + 1;
}

/** Samvatsara 1–60 of the year that began with the Chaitra starting in calendar year `year` (1987 → 1). */
export function samvatsaraForYear(year: number): number {
  return ((((year - 1987) % 60) + 60) % 60) + 1;
}

/**
 * Masa and samvatsara from the Sun's signs at the New Moons (pure; exported for tests). `before` = null
 * means the previous month certainly had a sign change. `startMs` = the starting New Moon (for the year).
 */
export function masaFromSigns(signs: { before: number | null; start: number; end: number }, startMs: number): Masa {
  const lunarMonth = monthFromSunSign(signs.start);
  const lunarMonthKind: LunarMonthKind | null = signs.start === signs.end ? 'adhika' : signs.before === signs.start ? 'nija' : null;
  // The Chaitra that began this year: (month − 1) months before this one, mid-month. An adhika or kshaya
  // month earlier in the year moves the real date by one month either way; it stays in Feb–May.
  const chaitraMid = startMs - (lunarMonth - 1) * SYNODIC_DAYS * DAY_MS + 15 * DAY_MS;
  const year = new Date(chaitraMid).getUTCFullYear();
  return { lunarMonth, lunarMonthKind, samvatsara: samvatsaraForYear(year) };
}

/** Masa and samvatsara for a birth moment (ms since 1970 UTC); all null before the ephemeris data. */
export function masaAt(eph: EphemerisAdapter, birthMs: number): Masa {
  const sunLon = (ms: number) => eph.siderealBody(jdAt(eph, ms), 'Su').lon;
  const nm = newMoonsAround(eph, birthMs, (start) => normalizeDegrees(sunLon(start)) % 30 >= NIJA_MIN_DEGREES);
  if (nm === null) return NULL_MASA;
  const sign = (ms: number) => signOf(sunLon(ms));
  return masaFromSigns({ before: nm.before === null ? null : sign(nm.before), start: sign(nm.start), end: sign(nm.end) }, nm.start);
}
