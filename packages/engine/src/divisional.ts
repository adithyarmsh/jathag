// Divisional charts (vargas) other than D-9, step 0.6.1.1 (D-167, FR-CALC-10): D-2, D-3, D-4, D-7,
// D-10, D-12; step 0.6.1.2 (D-172): D-16, D-20, D-24, D-27, D-30, D-40, D-45, D-60; step 0.6.1.3
// (D-176): D-5, D-6, D-8, D-11. Fixed divisions of a sign applied to the sidereal longitudes the chart already has:
// no astronomy here, and nothing about how longitudes are calculated changes.
//
// Methods = the founder's JHora export (tests/reference/raw/jhora-settings-jathag.ini, D-070), where
// HoraPreference, D3Preference, D4Preference, D7Preference, D10Preference and D12Preference are all 0:
//   D-2  Parasara hora (Cn-Le): odd sign → 1st half Leo, 2nd half Cancer; even sign → Cancer, then Leo.
//   D-3  standard Parasara drekkana: the 1st, 5th and 9th sign from the sign.
//   D-4  standard Parasara chaturthamsa: the 1st, 4th, 7th and 10th sign from the sign.
//   D-7  traditional saptamsa: odd sign counts from the sign itself, even sign from the 7th from it.
//   D-10 traditional dasamsa: odd sign counts from the sign itself, even sign from the 9th from it.
//   D-12 traditional dwadasamsa: counts from the sign itself.
// Step 0.6.1.2 (D-172, standard Parasara; the Project checked each against the answer key):
//   D-16 from Aries / Leo / Sagittarius for movable / fixed / dual signs.
//   D-20 from Aries / Sagittarius / Leo for movable / fixed / dual signs.
//   D-24 odd signs from Leo, even signs from Cancer (the .ini says D24Preference=1; this one matches).
//   D-27 from Aries / Cancer / Libra / Capricorn for fire / earth / air / water signs.
//   D-30 standard Parasara trimsamsa, five unequal parts (see TRIMSAMSA below).
//   D-40 odd signs from Aries, even signs from Libra.
//   D-45 from Aries / Leo / Sagittarius for movable / fixed / dual signs.
//   D-60 from the sign itself.
// Step 0.6.1.3 (D-176, the Project checked each against the answer key: 290/290 per chart; the
// .ini has D5, D8, D11 Preference = 0 and no D6 line):
//   D-5  a lookup table, NOT a count forward: odd signs → Aries, Aquarius, Sagittarius, Gemini, Libra;
//        even signs → Taurus, Virgo, Pisces, Capricorn, Scorpio (see PANCHAMSA below).
//   D-6  odd signs from Aries, even signs from Libra.
//   D-8  from Aries / Sagittarius / Leo for movable / fixed / dual signs.
//   D-11 from the sign as far before Aries as the planet's sign is after it (sign number s = 1 … 12:
//        start = ((13 − s) mod 12) + 1, so Aries → Aries, Taurus → Pisces … Pisces → Taurus), then
//        part i signs forward. NOT the common textbook D-11; this one matches JHora for all 29 births.
// Each part's start belongs to that part (as in every chart here).
// "Odd" = Aries, Gemini, Leo … (sign IDs 1, 3, 5 …). Signs must match JHora exactly for all 29
// reference births (tests/reference/engine.test.ts).
//
// The D-9 stays in zodiac.ts (`navamsaSign` on every body), unchanged.

import { BODIES, GRAHAS, signLord, type BodyCode, type GrahaCode, type PlanetCode, type Sign } from './ids.ts';
import { nthSignFrom, toArcsec } from './zodiac.ts';

/** Every divisional chart besides D-1 and D-9 (all built since step 0.6.1.3). */
export const DIVISIONAL_CHARTS = [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 16, 20, 24, 27, 30, 40, 45, 60] as const;
export type DivisionalChartNumber = (typeof DIVISIONAL_CHARTS)[number];

const ARCSEC_SIGN = 108_000;

/**
 * Standard Parasara trimsamsa: [end of the part in degrees within the sign, sign]. Odd signs:
 * 0–5 Aries, 5–10 Aquarius, 10–18 Sagittarius, 18–25 Gemini, 25–30 Libra; even signs: 0–5 Taurus,
 * 5–12 Virgo, 12–20 Pisces, 20–25 Capricorn, 25–30 Scorpio. No part ever falls in Cancer or Leo.
 */
const TRIMSAMSA: Record<'odd' | 'even', readonly (readonly [number, Sign])[]> = {
  odd: [
    [5, 1],
    [10, 11],
    [18, 9],
    [25, 3],
    [30, 7],
  ],
  even: [
    [5, 2],
    [12, 6],
    [20, 12],
    [25, 10],
    [30, 8],
  ],
};

/** Panchamsa (D-5, D-176): the sign of part i (0–4) for odd and even signs. */
const PANCHAMSA: Record<'odd' | 'even', readonly Sign[]> = {
  odd: [1, 11, 9, 3, 7],
  even: [2, 6, 12, 10, 8],
};

/** 0 = movable (Ar Cn Li Cp), 1 = fixed (Ta Le Sc Aq), 2 = dual (Ge Vi Sg Pi). */
const modality = (sign: Sign): 0 | 1 | 2 => ((sign - 1) % 3) as 0 | 1 | 2;
/** 0 = fire, 1 = earth, 2 = air, 3 = water. */
const element = (sign: Sign): 0 | 1 | 2 | 3 => ((sign - 1) % 4) as 0 | 1 | 2 | 3;

/** Sign (1–12) of a sidereal longitude (degrees) in divisional chart D-n. */
export function divisionalSign(lonDeg: number, n: DivisionalChartNumber): Sign {
  const a = toArcsec(lonDeg);
  const signIdx = Math.floor(a / ARCSEC_SIGN);
  const sign = (signIdx + 1) as Sign;
  const inSign = a - signIdx * ARCSEC_SIGN;
  const odd = sign % 2 === 1;
  if (n === 30) {
    for (const [end, s] of TRIMSAMSA[odd ? 'odd' : 'even']) if (inSign < end * 3600) return s;
    return odd ? 7 : 8; // unreachable: inSign < 30°
  }
  // Which part of the sign (0 … n−1). Whole arcsecond boundaries for every n except 7 and 11, where
  // the product keeps the comparison exact enough (parts are 15 428.57…″ and 9 818.18…″ long).
  const part = Math.min(n - 1, Math.floor((inSign * n) / ARCSEC_SIGN));
  switch (n) {
    case 2:
      return (odd === (part === 0) ? 5 : 4) as Sign; // Leo 5, Cancer 4
    case 3:
      return nthSignFrom(sign, 1 + 4 * part);
    case 4:
      return nthSignFrom(sign, 1 + 3 * part);
    case 5:
      return PANCHAMSA[odd ? 'odd' : 'even'][part]!;
    case 6:
      return nthSignFrom(odd ? 1 : 7, 1 + part);
    case 8:
      return nthSignFrom(([1, 9, 5] as const)[modality(sign)], 1 + part);
    case 11:
      return nthSignFrom((((13 - sign) % 12) + 1) as Sign, 1 + part);
    case 7:
      return nthSignFrom(sign, (odd ? 1 : 7) + part);
    case 10:
      return nthSignFrom(sign, (odd ? 1 : 9) + part);
    case 12:
    case 60:
      return nthSignFrom(sign, 1 + part);
    case 16:
    case 45:
      return nthSignFrom(([1, 5, 9] as const)[modality(sign)], 1 + part);
    case 20:
      return nthSignFrom(([1, 9, 5] as const)[modality(sign)], 1 + part);
    case 24:
      return nthSignFrom(odd ? 5 : 4, 1 + part);
    case 27:
      return nthSignFrom(([1, 4, 7, 10] as const)[element(sign)], 1 + part);
    case 40:
      return nthSignFrom(odd ? 1 : 7, 1 + part);
  }
}

export interface DivisionalHouse {
  house: number;
  sign: Sign;
  lord: PlanetCode;
  /** Grahas in this house, in Su Mo Ma Me Ju Ve Sa Ra Ke order. */
  occupants: GrahaCode[];
}

export interface DivisionalChart {
  /** Sign of the Lagna and the nine grahas in this chart. */
  signs: Record<BodyCode, Sign>;
  /** Twelve whole-sign houses counted from THIS chart's Lagna. */
  houses: DivisionalHouse[];
}

export type DivisionalCharts = Record<`${DivisionalChartNumber}`, DivisionalChart>;

/** Every built divisional chart from the sidereal longitudes of the Lagna and the nine grahas. */
export function divisionalCharts(lons: Record<BodyCode, number>): DivisionalCharts {
  const out = {} as DivisionalCharts;
  for (const n of DIVISIONAL_CHARTS) {
    const signs = Object.fromEntries(BODIES.map((b) => [b, divisionalSign(lons[b], n)])) as Record<BodyCode, Sign>;
    const houses: DivisionalHouse[] = [];
    for (let h = 1; h <= 12; h++) {
      const sign = nthSignFrom(signs.La, h);
      houses.push({ house: h, sign, lord: signLord(sign), occupants: GRAHAS.filter((g) => signs[g] === sign) });
    }
    out[`${n}`] = { signs, houses };
  }
  return out;
}
