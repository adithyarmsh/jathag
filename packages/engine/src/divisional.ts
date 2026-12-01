// Divisional charts (vargas) other than D-9, step 0.6.1.1 (D-167, FR-CALC-10): D-2, D-3, D-4, D-7,
// D-10, D-12. Fixed divisions of a sign applied to the sidereal longitudes the chart already has:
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
// "Odd" = Aries, Gemini, Leo … (sign IDs 1, 3, 5 …). Signs must match JHora exactly for all 29
// reference births (tests/reference/engine.test.ts).
//
// The D-9 stays in zodiac.ts (`navamsaSign` on every body), unchanged.

import { BODIES, GRAHAS, signLord, type BodyCode, type GrahaCode, type PlanetCode, type Sign } from './ids.ts';
import { nthSignFrom, toArcsec } from './zodiac.ts';

/** The divisional charts built so far (besides D-1 and D-9). Later steps add D-16 … D-60 and D-5, D-6, D-8, D-11. */
export const DIVISIONAL_CHARTS = [2, 3, 4, 7, 10, 12] as const;
export type DivisionalChartNumber = (typeof DIVISIONAL_CHARTS)[number];

const ARCSEC_SIGN = 108_000;

/** Sign (1–12) of a sidereal longitude (degrees) in divisional chart D-n. */
export function divisionalSign(lonDeg: number, n: DivisionalChartNumber): Sign {
  const a = toArcsec(lonDeg);
  const signIdx = Math.floor(a / ARCSEC_SIGN);
  const sign = (signIdx + 1) as Sign;
  // Which part of the sign (0 … n−1). Whole arcsecond boundaries for 2, 3, 4, 10 and 12; for 7 the
  // product keeps the comparison exact enough (parts are 15 428.57…″ long).
  const part = Math.min(n - 1, Math.floor(((a - signIdx * ARCSEC_SIGN) * n) / ARCSEC_SIGN));
  const odd = sign % 2 === 1;
  switch (n) {
    case 2:
      return (odd === (part === 0) ? 5 : 4) as Sign; // Leo 5, Cancer 4
    case 3:
      return nthSignFrom(sign, 1 + 4 * part);
    case 4:
      return nthSignFrom(sign, 1 + 3 * part);
    case 7:
      return nthSignFrom(sign, (odd ? 1 : 7) + part);
    case 10:
      return nthSignFrom(sign, (odd ? 1 : 9) + part);
    case 12:
      return nthSignFrom(sign, 1 + part);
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
