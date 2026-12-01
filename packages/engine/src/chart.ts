// The birth chart (D-1): positions, Lagna, whole-sign houses, D-9 and the other divisional charts, dignity,
// aspects, combustion.
//
// Pure TypeScript: all astronomy comes from the ephemeris adapter (D-025, D-069).
// The calculation is synchronous from start to finish, so Swiss Ephemeris' process-wide settings
// can't be changed by anyone else half-way through.

import { aspects, type AspectResult } from './aspects.ts';
import { isCombust } from './combustion.ts';
import { dignity } from './dignity.ts';
import { divisionalCharts, type DivisionalCharts } from './divisional.ts';
import { createSwephAdapter } from './ephemeris/sweph.ts';
import type { EphemerisAdapter, EphemerisInfo } from './ephemeris/types.ts';
import { BODIES, GRAHAS, signLord, type BodyCode, type DignityCode, type GrahaCode, type PlanetCode, type Sign } from './ids.ts';
import { resolveSettings, type Settings } from './settings.ts';
import { utcParts } from './time.ts';
import { houseOf, normalizeDegrees, placement, type ZodiacPlacement } from './zodiac.ts';
import { ENGINE_VERSION } from './version.ts';

export interface ChartInput {
  /** Birth instant in UTC, ISO 8601 (use localToUtc() to get it from a local time). */
  utc: string;
  /** Latitude in degrees, north positive. */
  lat: number;
  /** Longitude in degrees, east positive. */
  lng: number;
}

export interface BodyResult extends ZodiacPlacement {
  /** Speed in degrees/day (null for the Lagna). */
  speed: number | null;
  /** Speed < 0 (null for the Lagna). The mean node is always retrograde; how to show it is a UI decision. */
  retrograde: boolean | null;
  /** Whole-sign house, 1–12. */
  house: number;
  /** D-076; null for Lagna, Rahu and Ketu. */
  dignity: DignityCode | null;
  /** D-077; null for the Lagna. */
  combust: boolean | null;
}

export interface HouseResult {
  house: number;
  sign: Sign;
  lord: PlanetCode;
  /** Grahas in this house, in Su Mo Ma Me Ju Ve Sa Ra Ke order. */
  occupants: GrahaCode[];
}

export interface Chart {
  meta: {
    engineVersion: string;
    settings: Settings;
    ephemeris: EphemerisInfo;
    input: ChartInput;
    julianDayUt: number;
  };
  bodies: Record<BodyCode, BodyResult>;
  houses: HouseResult[];
  aspects: Record<GrahaCode, AspectResult>;
  /**
   * Divisional charts besides D-9 (step 0.6.1.1, D-167): for D-2, D-3, D-4, D-7, D-10, D-12 the sign of
   * every body and the twelve houses counted from that chart's own Lagna (sign, lord, occupants).
   * Keys are the chart numbers as strings ("2", "10" …). The D-9 stays on each body as `navamsaSign`.
   */
  divisional: DivisionalCharts;
}

export class ChartInputError extends Error {
  readonly code = 'INVALID_LOCATION';
  constructor(message: string) {
    super(message);
    this.name = 'ChartInputError';
  }
}

let defaultAdapter: EphemerisAdapter | null = null;

/** The adapter used when none is passed (one per process). Also used by the transit calculation. */
export function getDefaultAdapter(): EphemerisAdapter {
  return (defaultAdapter ??= createSwephAdapter());
}

/**
 * The 9 grahas at one instant: sidereal, apparent, with nutation (D-071), mean node (D-009).
 * Ketu = Rahu + 180°, same speed. Used for the birth chart and for transits "now" (step 0.3.2),
 * so both are calculated exactly the same way.
 */
export function siderealGrahas(eph: EphemerisAdapter, jd: number): Record<GrahaCode, { lon: number; speed: number }> {
  const raw = {} as Record<GrahaCode, { lon: number; speed: number }>;
  for (const g of GRAHAS) {
    if (g === 'Ke') continue;
    raw[g] = eph.siderealBody(jd, g);
  }
  raw.Ke = { lon: normalizeDegrees(raw.Ra.lon + 180), speed: raw.Ra.speed };
  return raw;
}

/**
 * Lagna (D-073): tropical ascendant minus the Lahiri ayanamsa WITHOUT nutation, degrees [0, 360).
 * Shared by the chart and the approximate-time scanner (step 0.3.6), so both give the same Lagna.
 */
export function lagnaLongitude(eph: EphemerisAdapter, jd: number, lat: number, lng: number): number {
  return normalizeDegrees(eph.tropicalAscendant(jd, lat, lng) - eph.ayanamsaWithoutNutation(jd));
}

/** Checks a latitude/longitude pair the same way for every calculation (ChartInputError). */
export function checkLocation(lat: number, lng: number): void {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new ChartInputError(`Latitude must be between −90 and 90, got ${lat}.`);
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new ChartInputError(`Longitude must be between −180 and 180, got ${lng}.`);
}

export function calculateChart(
  input: ChartInput,
  options: { settings?: Partial<Record<keyof Settings, unknown>>; ephemeris?: EphemerisAdapter } = {},
): Chart {
  const settings = resolveSettings(options.settings);
  const eph = options.ephemeris ?? getDefaultAdapter();
  const { lat, lng } = input;
  checkLocation(lat, lng);

  const t = utcParts(input.utc);
  const jd = eph.julianDayUt(t.year, t.month, t.day, t.hours);

  const raw = siderealGrahas(eph, jd);

  const lagnaLon = lagnaLongitude(eph, jd, lat, lng);
  const lagna = placement(lagnaLon);

  const bodies = {} as Record<BodyCode, BodyResult>;
  for (const code of BODIES) {
    if (code === 'La') {
      bodies.La = { ...lagna, speed: null, retrograde: null, house: 1, dignity: null, combust: null };
      continue;
    }
    const { lon, speed } = raw[code];
    const p = placement(lon);
    const retrograde = speed < 0;
    bodies[code] = {
      ...p,
      speed,
      retrograde,
      house: houseOf(p.sign, lagna.sign),
      dignity: dignity(code, lon),
      combust: isCombust(code, lon, retrograde, raw.Su.lon),
    };
  }

  const houses: HouseResult[] = [];
  for (let h = 1; h <= 12; h++) {
    const sign = ((((lagna.sign - 1 + h - 1) % 12) + 1) as Sign);
    houses.push({ house: h, sign, lord: signLord(sign), occupants: GRAHAS.filter((g) => bodies[g].sign === sign) });
  }

  const signs = Object.fromEntries(GRAHAS.map((g) => [g, bodies[g].sign])) as Record<GrahaCode, Sign>;

  return {
    meta: {
      engineVersion: ENGINE_VERSION,
      settings,
      ephemeris: eph.info,
      input: { utc: input.utc, lat, lng },
      julianDayUt: jd,
    },
    bodies,
    houses,
    aspects: aspects(signs, lagna.sign),
    divisional: divisionalCharts(Object.fromEntries(BODIES.map((b) => [b, bodies[b].lon])) as Record<BodyCode, number>),
  };
}
