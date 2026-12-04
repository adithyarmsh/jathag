// Chart endpoint logic (FR-API-01, FR-IN-02, FR-IN-07, FR-IN-08, FR-IN-09, FR-CALC-01…09).
//
// Input → validation → "Which clock?" rule → local time to UTC → engine chart.
// The place index is NOT loaded here: a place is described by the fields a search result returns,
// trusted the same way as manual entry, so this function stays small and fast.
// Nothing here logs, stores or echoes back any part of the request in an error (FR-API-02, D-014).

import {
  calculateChart,
  ChartInputError,
  EphemerisError,
  ENGINE_VERSION,
  lifeAreasForChart,
  localToUtc,
  panchangaForChart,
  resolveSettings,
  SettingsError,
  TimeError,
  transitsForChart,
  vimshottariForChart,
  vimshottariNow,
  type BirthZone,
  type Chart,
  type DashaNow,
  type EphemerisAdapter,
  type LifeAreaLinks,
  type Panchanga,
  type Settings,
  type Transits,
  type VimshottariTimeline,
} from '@jathag/engine';
import { CLOCK_IDS, ClockChoiceError, resolveClock, type ClockId, type ClockPlace, type ClockQuestion, clockQuestion } from './clock.ts';
import { ApiError, type ApiErrorCode } from './errors.ts';
import { timeZoneAt } from './time-zone.ts';

/** Bumped when the request or response shape changes in a way the form must know about. */
export const API_VERSION = 1;

/** FR-IN-02 (local birth date). */
export const MIN_DATE = '1800-01-01';
export const MAX_DATE = '2100-12-31';

/** A place as returned by the place search endpoint (only the fields the chart needs). */
export interface PlaceInput {
  geonameId: number;
  lat: number;
  lng: number;
  /** IANA time zone, e.g. "Asia/Kolkata". */
  timeZone: string;
  countryCode: string;
  admin1Code: string;
  admin2Code: string;
}

/**
 * Manual entry (FR-IN-07). Since step 0.5.2.1 (D-146 item 3) the form sends only lat / lng and the server
 * works out the time zone from them; an explicit utcOffsetSeconds is still accepted (saved profiles from
 * before 0.5.2.1 keep sending theirs until they are edited) and then wins.
 */
export interface ManualInput {
  lat: number;
  lng: number;
  utcOffsetSeconds?: number;
}

/** The time zone the coordinates of a birth in India fall in (the "Which clock?" rule's country, D-082). */
export const INDIA_TIME_ZONE = 'Asia/Kolkata';

export interface ChartRequest {
  /** "YYYY-MM-DD" (local date at the birth place). */
  date: string;
  /** "HH:MM" or "HH:MM:SS" (local clock time). */
  time: string;
  place?: PlaceInput;
  manual?: ManualInput;
  /** "Which clock?" answer; only for births where the question applies. */
  clock?: ClockId;
  /** Only for a clock time that happened twice (daylight saving ended). */
  repeatedTime?: 'earlier' | 'later';
  settings?: Partial<Settings>;
}

export interface ChartResponse {
  apiVersion: number;
  engineVersion: string;
  settings: Settings;
  /**
   * The place used: a searched place's fields, or the manual coordinates with the offset that was sent,
   * or (no offset sent, step 0.5.2.1) the IANA time zone worked out from the coordinates.
   */
  place:
    | ({ kind: 'search' } & PlaceInput)
    | ({ kind: 'manual'; timeZone?: string } & ManualInput);
  /** The clock used to turn the local time into UTC. */
  clock: {
    /**
     * timeZone = the place's IANA zone (a searched place's, or the one found for typed coordinates);
     * clockRule = "Which clock?" option (for typed coordinates in India: always the default);
     * manual = typed offset.
     */
    source: 'timeZone' | 'clockRule' | 'manual';
    /** The clock option used (clockRule only). */
    id: ClockId | null;
    /** True when the option was sent by the client; false when it is the default. */
    chosen: boolean;
    utcOffsetSeconds: number;
    /** IANA zone (timeZone only). */
    timeZone: string | null;
    /** IANA database version (timeZone only). */
    tzdataVersion: string | null;
  };
  /** Birth instant, ISO 8601 UTC. */
  utc: string;
  /** The "Which clock?" question for this birth, so the form can show its note (0.2.13) or question (0.4.6). */
  clockQuestion: ClockQuestion;
  chart: Chart;
  /**
   * Vimshottari dashas (step 0.3.1, D-096): the full 3-level timeline (exact UTC times, whole
   * seconds), the period running at `asOf` at each level and the next start at each level.
   * `asOf` = the moment of calculation (ISO 8601 UTC). Shown on the birth place's clock from 0.3.7
   * (D-097), using `clock` above; nothing display-related is in here.
   */
  dashas: {
    asOf: string;
    vimshottari: VimshottariTimeline;
    current: DashaNow['current'];
    next: DashaNow['next'];
  };
  /**
   * Transits and Sade Sati (step 0.3.2, D-099), for the same `asOf` as `dashas`: the 9 grahas at asOf
   * with houses from the natal Moon and Lagna signs, the sign changes of Saturn, Jupiter, Rahu and Ketu
   * (from the latest "enters" up to asOf, then 10 years ahead), and every Sade Sati from birth to
   * 120 years after birth with phases and the status at asOf. Exact UTC times only; shown on the
   * clock at birth from 0.3.7 (D-099 item 6, D-098).
   */
  transits: Transits;
  /**
   * Life-area links (step 0.3.4, D-104): for each of the 9 grahas, the life areas it rules or occupies a
   * house of, with every reason. Sent once per graha, not per period: a period's life areas are its
   * lord's (`dashas…lord`), so a screen looks them up here (engine helper `periodsForLifeArea`).
   */
  lifeAreas: LifeAreaLinks;
  /**
   * Panchanga at birth (step 0.9.1, D-123, FR-CALC-11): tithi (1–30) with paksha (1 Shukla, 2 Krishna)
   * and % left, the Moon's nakshatra with % left, the sunrise-based weekday (1 = Sunday), yoga (1–27),
   * karana (1–11), hora lord, and the sunrise that started the Vedic day (UTC). The local date of that
   * sunrise is taken on `clock.utcOffsetSeconds` (D-098). Where the Sun did not rise that date (polar
   * day or night) `weekdayFrom` is 'calendarDay' and `sunrise` and `horaLord` are null. IDs only.
   * Since 0.9.3.1 (D-205) also the lunar month (`lunarMonth` 1 Chaitra … 12 Phalguna, amanta), its kind
   * (`lunarMonthKind` 'adhika' | 'nija' | null) and the year of the 60-year cycle (`samvatsara` 1–60);
   * these three are null for a birth before the first New Moon in the ephemeris data (25 Jan 1800).
   * Null only for a birth in the first hours of 1800 whose sunrise is before the ephemeris data
   * (PANCHANGA_EDGE_BEFORE).
   */
  panchanga: Panchanga | null;
}

// ---------------------------------------------------------------- validation helpers

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const fail = (code: ApiErrorCode): never => { throw new ApiError(code); };

function str(v: unknown, code: ApiErrorCode, max = 64): string {
  if (typeof v !== 'string' || v.length > max) fail(code);
  return v as string;
}

function num(v: unknown, code: ApiErrorCode): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(code);
  return v as number;
}

/** Same as the engine's own check, done first so that the range check below sees a real date. */
export function checkDate(date: unknown): string {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(date, 'INVALID_DATE', 10));
  if (!d) return fail('INVALID_DATE');
  const [y, m, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const probe = new Date(Date.UTC(2000, m - 1, day));
  probe.setUTCFullYear(y);
  if (m < 1 || m > 12 || day < 1 || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== day) fail('INVALID_DATE');
  const s = date as string;
  if (s < MIN_DATE || s > MAX_DATE) fail('DATE_OUT_OF_RANGE');
  return s;
}

export function checkTime(time: unknown): string {
  const t = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(str(time, 'INVALID_TIME', 8));
  if (!t || Number(t[1]) > 23 || Number(t[2]) > 59 || Number(t[3] ?? 0) > 59) fail('INVALID_TIME');
  return time as string;
}

function checkLatLng(o: Record<string, unknown>, code: ApiErrorCode): { lat: number; lng: number } {
  const lat = num(o.lat, code);
  const lng = num(o.lng, code);
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) fail('INVALID_LOCATION');
  return { lat, lng };
}

export function checkPlace(v: unknown): PlaceInput {
  if (!isObject(v)) return fail('INVALID_PLACE');
  const geonameId = num(v.geonameId, 'INVALID_PLACE');
  if (!Number.isSafeInteger(geonameId) || geonameId <= 0) fail('INVALID_PLACE');
  const { lat, lng } = checkLatLng(v, 'INVALID_PLACE');
  const timeZone = str(v.timeZone, 'INVALID_PLACE');
  if (timeZone === '') fail('INVALID_TIME_ZONE');
  const countryCode = str(v.countryCode, 'INVALID_PLACE', 2);
  if (!/^[A-Z]{2}$/.test(countryCode)) fail('INVALID_PLACE');
  const admin1Code = str(v.admin1Code, 'INVALID_PLACE', 20);
  const admin2Code = str(v.admin2Code, 'INVALID_PLACE', 80);
  return { geonameId, lat, lng, timeZone, countryCode, admin1Code, admin2Code };
}

export function checkManual(v: unknown): ManualInput {
  if (!isObject(v)) return fail('INVALID_PLACE');
  const { lat, lng } = checkLatLng(v, 'INVALID_PLACE');
  // No offset (step 0.5.2.1): the server works it out from the coordinates.
  if (v.utcOffsetSeconds === undefined || v.utcOffsetSeconds === null) return { lat, lng };
  const off = num(v.utcOffsetSeconds, 'INVALID_UTC_OFFSET');
  if (!Number.isInteger(off) || Math.abs(off) > 18 * 3600) fail('INVALID_UTC_OFFSET');
  return { lat, lng, utcOffsetSeconds: off };
}

/** The fields every calculation request shares: place or manual entry and the clock answer. */
export type PlaceRequest = Pick<ChartRequest, 'place' | 'manual' | 'clock'>;

/** Validates the place and clock fields (shared with the range endpoint). */
export function parsePlaceFields(body: Record<string, unknown>): PlaceRequest {
  const hasPlace = body.place !== undefined && body.place !== null;
  const hasManual = body.manual !== undefined && body.manual !== null;
  if (!hasPlace && !hasManual) fail('MISSING_PLACE');
  if (hasPlace && hasManual) fail('INVALID_PLACE');

  const req: PlaceRequest = {};
  if (hasPlace) req.place = checkPlace(body.place);
  else req.manual = checkManual(body.manual);

  if (body.clock !== undefined && body.clock !== null) {
    if (typeof body.clock !== 'string' || !(CLOCK_IDS as readonly string[]).includes(body.clock)) fail('INVALID_CLOCK_CHOICE');
    req.clock = body.clock as ClockId;
  }
  return req;
}

/** The optional settings object (its values are checked by resolveApiSettings). */
export function checkSettingsField(v: unknown): Partial<Settings> | undefined {
  if (v === undefined || v === null) return undefined;
  if (!isObject(v)) fail('INVALID_REQUEST');
  return v as Partial<Settings>;
}

/** "earlier" | "later" for a clock time that happened twice; undefined when not sent. */
export function checkRepeatedTime(v: unknown): 'earlier' | 'later' | undefined {
  if (v === undefined || v === null) return undefined;
  if (v !== 'earlier' && v !== 'later') fail('INVALID_REPEATED_TIME');
  return v as 'earlier' | 'later';
}

export const isJsonObject = isObject;

/** Validates the request body. Throws ApiError with a code; never includes any input. */
export function parseChartRequest(body: unknown): ChartRequest {
  if (!isObject(body)) return fail('INVALID_REQUEST');
  const date = checkDate(body.date);
  const time = checkTime(body.time);
  // Checked in the same order as before 0.3.6: place, clock, repeatedTime, settings.
  const { place, manual, clock } = parsePlaceFields(body);
  const repeatedTime = checkRepeatedTime(body.repeatedTime);
  const settings = checkSettingsField(body.settings);
  const req: ChartRequest = { date, time };
  if (place) req.place = place;
  if (manual) req.manual = manual;
  if (clock) req.clock = clock;
  if (repeatedTime) req.repeatedTime = repeatedTime;
  if (settings) req.settings = settings;
  return req;
}

// ---------------------------------------------------------------- the calculation

export const TIME_ERRORS: Record<TimeError['code'], ApiErrorCode> = {
  INVALID_DATE: 'INVALID_DATE',
  INVALID_TIME: 'INVALID_TIME',
  INVALID_TIME_ZONE: 'INVALID_TIME_ZONE',
  INVALID_UTC_OFFSET: 'INVALID_UTC_OFFSET',
  NONEXISTENT_LOCAL_TIME: 'NONEXISTENT_LOCAL_TIME',
  AMBIGUOUS_LOCAL_TIME: 'AMBIGUOUS_LOCAL_TIME',
};

/**
 * The Swiss Ephemeris data files in the engine start at about 1800-01-01 01:08 UTC (measured), so a
 * birth on 1 January 1800 east of Greenwich, early in the day, falls just before them. Those few
 * hours get DATE_OUT_OF_RANGE instead of an internal error. Any other ephemeris failure stays an
 * internal error (it would mean the data files are missing).
 */
export const EPHEMERIS_EDGE_BEFORE = '1800-01-02T00:00:00Z';

/**
 * The Panchanga needs the sunrise of the birth's date, or of the date before (step 0.9.1). For a birth
 * in the first hours of 1800 (before sunrise, mostly west of Greenwich) that sunrise falls before the
 * data files start. The chart still works there (it did before 0.9.1), so `panchanga` is null for those
 * births: never a Moshier answer, never an error. Any later ephemeris failure stays an internal error.
 */
export const PANCHANGA_EDGE_BEFORE = '1800-01-03T00:00:00Z';

export interface ChartOptions {
  /** Ephemeris adapter (the web app passes one with the deployed data-file path). */
  ephemeris?: EphemerisAdapter;
  /**
   * The instant "current period" and "coming up" are worked out for (ISO 8601 UTC). Always passed
   * in, so the same request + asOf gives the same response (NFR-DET-01); the endpoint passes the
   * request time.
   */
  asOf: string;
  /** If given, the milliseconds spent on transits are written to `timing.transits` (Server-Timing). */
  timing?: Record<string, number>;
}

/** Settings with defaults filled in; unsupported or unknown settings become ApiErrors. */
export function resolveApiSettings(settings: Partial<Settings> | undefined): Settings {
  try {
    return resolveSettings(settings as Partial<Record<keyof Settings, unknown>> | undefined);
  } catch (e) {
    if (e instanceof SettingsError) throw new ApiError(e.code, 400, e.setting);
    throw e;
  }
}

/** The place, its "Which clock?" question and the clock used, for a local date (shared with the range endpoint). */
export interface PlaceClock {
  place: ChartResponse['place'];
  /** What the engine's localToUtc gets. */
  zone: BirthZone;
  /** utcOffsetSeconds and tzdataVersion are filled in once a local time is converted. */
  clock: ChartResponse['clock'];
  question: ClockQuestion;
}

/** The "Which clock?" rule for a place in a time zone: its default or chosen clock, else the zone itself. */
function clockForZone(rulePlace: ClockPlace, timeZone: string, date: string, choice: ClockId | undefined): Pick<PlaceClock, 'zone' | 'clock' | 'question'> {
  let resolved;
  try {
    resolved = resolveClock(rulePlace, date, choice);
  } catch (e) {
    if (e instanceof ClockChoiceError) throw new ApiError('INVALID_CLOCK_CHOICE');
    throw e;
  }
  if (resolved.source === 'clockRule') {
    return {
      zone: { utcOffsetSeconds: resolved.utcOffsetSeconds },
      clock: {
        source: 'clockRule', id: resolved.id, chosen: resolved.chosen,
        utcOffsetSeconds: resolved.utcOffsetSeconds, timeZone: null, tzdataVersion: null,
      },
      question: resolved.question,
    };
  }
  return {
    zone: { iana: timeZone },
    clock: { source: 'timeZone', id: null, chosen: false, utcOffsetSeconds: 0, timeZone, tzdataVersion: null },
    question: resolved.question,
  };
}

/** Applies the "Which clock?" rule (D-082/D-086/D-090) for a place (or manual entry) on a local date. */
export function resolvePlaceClock(req: Pick<ChartRequest, 'date' | 'place' | 'manual' | 'clock'>): PlaceClock {
  let zone: BirthZone;
  let clock: ChartResponse['clock'];
  let question: ClockQuestion;
  let place: ChartResponse['place'];

  if (req.place) {
    place = { kind: 'search', ...req.place };
    ({ zone, clock, question } = clockForZone(req.place, req.place.timeZone, req.date, req.clock));
  } else {
    const manual = req.manual!;
    if (req.clock !== undefined) throw new ApiError('INVALID_CLOCK_CHOICE');
    // Typed coordinates never get the "Which clock?" question (no place to ask about, D-146 item 3).
    question = clockQuestion(null, req.date);
    if (manual.utcOffsetSeconds !== undefined) {
      place = { kind: 'manual', ...manual };
      zone = { utcOffsetSeconds: manual.utcOffsetSeconds };
      clock = { source: 'manual', id: null, chosen: false, utcOffsetSeconds: manual.utcOffsetSeconds, timeZone: null, tzdataVersion: null };
    } else {
      // Step 0.5.2.1: the zone from the coordinates, then the same path as a searched place. In India the
      // "Which clock?" rule gives its default (IST before 1906, War Time 1942-09-01 – 1945-10-14), so a
      // typed-coordinates chart and a searched-place chart of the same birth agree (D-082/D-086). The
      // Mumbai and West Bengal windows need a district, which typed coordinates do not have; their
      // default is IST, which is also what the time zone gives there outside the all-India windows.
      const timeZone = timeZoneAt(manual.lat, manual.lng);
      place = { kind: 'manual', lat: manual.lat, lng: manual.lng, timeZone };
      const ruleBirth: ClockPlace = { geonameId: 0, countryCode: timeZone === INDIA_TIME_ZONE ? 'IN' : '', admin1Code: '', admin2Code: '', lng: manual.lng };
      ({ zone, clock } = clockForZone(ruleBirth, timeZone, req.date, undefined));
    }
  }
  return { place, zone, clock, question };
}

/** Validated request → full response. Throws ApiError (expected problems) or anything else (bugs). */
export function calculateChartResponse(req: ChartRequest, options: ChartOptions): ChartResponse {
  const settings = resolveApiSettings(req.settings);
  const { place, zone, clock, question } = resolvePlaceClock(req);

  let utc: string;
  try {
    const r = localToUtc({ date: req.date, time: req.time, zone, ...(req.repeatedTime ? { repeatedTime: req.repeatedTime } : {}) });
    utc = r.utc;
    clock.utcOffsetSeconds = r.utcOffsetSeconds;
    if (clock.source === 'timeZone') clock.tzdataVersion = r.tzdataVersion;
  } catch (e) {
    if (e instanceof TimeError) throw new ApiError(TIME_ERRORS[e.code]);
    throw e;
  }

  let chart: Chart;
  try {
    chart = calculateChart({ utc, lat: place.lat, lng: place.lng }, { settings, ...(options.ephemeris ? { ephemeris: options.ephemeris } : {}) });
  } catch (e) {
    if (e instanceof ChartInputError) throw new ApiError('INVALID_LOCATION');
    if (e instanceof EphemerisError && e.code === 'EPHEMERIS_FALLBACK' && utc < EPHEMERIS_EDGE_BEFORE) throw new ApiError('DATE_OUT_OF_RANGE');
    throw e;
  }

  const vimshottari = vimshottariForChart(chart);
  const now = vimshottariNow(vimshottari, options.asOf);
  const t0 = performance.now();
  const transits = transitsForChart(chart, { asOf: now.asOf, ...(options.ephemeris ? { ephemeris: options.ephemeris } : {}) });
  if (options.timing) options.timing.transits = performance.now() - t0;

  let panchanga: Panchanga | null;
  try {
    panchanga = panchangaForChart(chart, { utcOffsetSeconds: clock.utcOffsetSeconds, ...(options.ephemeris ? { ephemeris: options.ephemeris } : {}) });
  } catch (e) {
    if (!(e instanceof EphemerisError && e.code === 'EPHEMERIS_FALLBACK' && utc < PANCHANGA_EDGE_BEFORE)) throw e;
    panchanga = null;
  }

  return {
    apiVersion: API_VERSION,
    engineVersion: ENGINE_VERSION,
    settings,
    place,
    clock,
    utc,
    clockQuestion: question,
    chart,
    dashas: { asOf: now.asOf, vimshottari, current: now.current, next: now.next },
    transits,
    lifeAreas: lifeAreasForChart(chart),
    panchanga,
  };
}
