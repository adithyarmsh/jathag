// Automatic time zone for typed coordinates (step 0.5.2.1, D-146 item 3): with no utcOffsetSeconds the
// server finds the IANA zone from the coordinates (geo-tz, offline) and then follows the same path as a
// searched place: the zone's offset on the birth date, and in India the "Which clock?" defaults
// (D-082/D-086). An explicit offset still wins (saved profiles from before 0.5.2.1).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { calculateChartResponse, calculateRangeResponse, parseChartRequest, type ChartResponse } from '../src/index.ts';
import { timeZoneAt } from '../src/time-zone.ts';

const AS_OF = '2026-11-28T00:00:00Z';
const calc = (body: unknown): ChartResponse => calculateChartResponse(parseChartRequest(body), { asOf: AS_OF });
const manual = (date: string, time: string, lat: number, lng: number) => calc({ date, time, manual: { lat, lng } });

// The sample chart's Chennai (lib/chart-page.ts SAMPLE_BIRTH, the made-up reference birth R01).
const CHENNAI = {
  geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: 'Asia/Kolkata', countryCode: 'IN', admin1Code: '25', admin2Code: '603',
};
const NEW_DELHI = {
  geonameId: 1261481, lat: 28.63576, lng: 77.22445, timeZone: 'Asia/Kolkata', countryCode: 'IN', admin1Code: '07', admin2Code: '094',
};

/** "8°31′13″" for a longitude, inside its sign, truncated to the second (as the planet table shows it). */
function dms(lon: number): string {
  const total = Math.floor((lon % 30) * 3600 + 1e-9);
  return `${Math.floor(total / 3600)}°${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}′${String(total % 60).padStart(2, '0')}″`;
}

describe('typed coordinates without an offset: the zone is worked out on the server', () => {
  it("R01 (13.08784, 80.27847, 14 Aug 1992 06:45) → Asia/Kolkata, +5:30, the same chart as the searched place", () => {
    const typed = manual('1992-08-14', '06:45', CHENNAI.lat, CHENNAI.lng);
    const searched = calc({ date: '1992-08-14', time: '06:45', place: CHENNAI });
    expect(typed.place).toEqual({ kind: 'manual', lat: CHENNAI.lat, lng: CHENNAI.lng, timeZone: 'Asia/Kolkata' });
    expect(typed.clock).toEqual(searched.clock);
    expect(typed.clock).toMatchObject({ source: 'timeZone', timeZone: 'Asia/Kolkata', utcOffsetSeconds: 19_800 });
    expect(typed.utc).toBe(searched.utc);
    // Everything calculated is byte-identical; only the `place` description differs.
    for (const key of ['chart', 'dashas', 'transits', 'lifeAreas', 'panchanga', 'clockQuestion', 'settings'] as const) {
      expect(JSON.stringify(typed[key]), key).toBe(JSON.stringify(searched[key]));
    }
    const la = typed.chart.bodies.La;
    expect(la.sign).toBe(5); // Leo
    expect(dms(la.lon)).toBe('8°31′13″');
    expect(la.nakshatra).toBe(10); // Magha
    expect(la.pada).toBe(3);
  });

  it('New Delhi 1943 → War Time +6:30 (the clock rule default, D-086), as the searched place', () => {
    const typed = manual('1943-07-15', '11:30', NEW_DELHI.lat, NEW_DELHI.lng);
    const searched = calc({ date: '1943-07-15', time: '11:30', place: NEW_DELHI });
    expect(typed.clock).toEqual({ source: 'clockRule', id: 'war', chosen: false, utcOffsetSeconds: 23_400, timeZone: null, tzdataVersion: null });
    expect(typed.clock).toEqual(searched.clock);
    expect(JSON.stringify(typed.chart)).toBe(JSON.stringify(searched.chart));
    // Typed coordinates never get the "Which clock?" question (there is no way to answer it there).
    expect(typed.clockQuestion.applies).toBe(false);
    expect(typed.place).toMatchObject({ timeZone: 'Asia/Kolkata' });
  });

  it('New Delhi 1895 → IST +5:30 (D-082 default), not the time zone database\'s Madras time', () => {
    const typed = manual('1895-03-01', '10:00', NEW_DELHI.lat, NEW_DELHI.lng);
    expect(typed.clock).toMatchObject({ source: 'clockRule', id: 'ist', utcOffsetSeconds: 19_800 });
    expect(typed.utc).toBe(calc({ date: '1895-03-01', time: '10:00', place: NEW_DELHI }).utc);
  });

  it('Mumbai 1950 (Bombay-time window, which needs a district): IST, the same instant as the searched place', () => {
    const MUMBAI = { geonameId: 1275339, lat: 19.07283, lng: 72.88261, timeZone: 'Asia/Kolkata', countryCode: 'IN', admin1Code: '16', admin2Code: '' };
    const typed = manual('1950-06-01', '10:00', MUMBAI.lat, MUMBAI.lng);
    const searched = calc({ date: '1950-06-01', time: '10:00', place: MUMBAI });
    expect(searched.clock).toMatchObject({ source: 'clockRule', id: 'ist' });
    expect(typed.clock).toMatchObject({ source: 'timeZone', utcOffsetSeconds: 19_800 });
    expect(typed.utc).toBe(searched.utc);
    expect(JSON.stringify(typed.chart)).toBe(JSON.stringify(searched.chart));
  });

  it('India between the windows (1942-06-15) → the time zone database, as a searched place', () => {
    const typed = manual('1942-06-15', '10:00', NEW_DELHI.lat, NEW_DELHI.lng);
    const searched = calc({ date: '1942-06-15', time: '10:00', place: NEW_DELHI });
    expect(typed.clock).toEqual(searched.clock);
    expect(typed.clock.source).toBe('timeZone');
  });

  it.each([
    ['New York, July 2001 (summer time)', 40.7128, -74.006, '2001-07-04', 'America/New_York', -4 * 3600],
    ['New York, January 2001', 40.7128, -74.006, '2001-01-15', 'America/New_York', -5 * 3600],
    ['London, summer', 51.5074, -0.1278, '2001-07-04', 'Europe/London', 3600],
    ['London, winter', 51.5074, -0.1278, '2001-01-15', 'Europe/London', 0],
    ['Kathmandu', 27.7172, 85.324, '2001-07-04', 'Asia/Kathmandu', 5 * 3600 + 45 * 60],
    ['Dhaka', 23.8103, 90.4125, '2001-01-15', 'Asia/Dhaka', 6 * 3600],
    ['Adelaide, July (winter)', -34.9285, 138.6007, '2001-07-04', 'Australia/Adelaide', 9.5 * 3600],
    ['Adelaide, January (summer)', -34.9285, 138.6007, '2001-01-15', 'Australia/Adelaide', 10.5 * 3600],
    ['mid-Atlantic (30° N 40° W): nautical zone', 30, -40, '2001-07-04', 'Etc/GMT+3', -3 * 3600],
    ['Indian Ocean (20° S 75° E): nautical zone', -20, 75, '2001-07-04', 'Etc/GMT-5', 5 * 3600],
  ])('%s → %s', (_name, lat, lng, date, zone, offset) => {
    const r = manual(date, '12:00', lat, lng);
    expect(r.place).toEqual({ kind: 'manual', lat, lng, timeZone: zone });
    expect(r.clock).toMatchObject({ source: 'timeZone', timeZone: zone, utcOffsetSeconds: offset });
    expect(r.clock.tzdataVersion).toMatch(/^\d{4}[a-z]$/);
  });

  it('a time that happened twice needs the repeated-time answer, as for a searched place', () => {
    // New York, 28 Oct 2001: 01:30 happened twice (summer time ended; the pre-2007 rule).
    expect(() => manual('2001-10-28', '01:30', 40.7128, -74.006)).toThrowError(expect.objectContaining({ code: 'AMBIGUOUS_LOCAL_TIME' }));
    const later = calc({ date: '2001-10-28', time: '01:30', manual: { lat: 40.7128, lng: -74.006 }, repeatedTime: 'later' });
    expect(later.clock.utcOffsetSeconds).toBe(-5 * 3600);
  });

  it('a clock choice is still refused for typed coordinates', () => {
    expect(() => calc({ date: '1943-07-15', time: '11:30', manual: { lat: NEW_DELHI.lat, lng: NEW_DELHI.lng }, clock: 'ist' }))
      .toThrowError(expect.objectContaining({ code: 'INVALID_CLOCK_CHOICE' }));
  });

  it('the range endpoint works the zone out the same way', () => {
    const r = calculateRangeResponse({ date: '1992-08-14', fromTime: '06:00', toTime: '07:00', manual: { lat: CHENNAI.lat, lng: CHENNAI.lng } });
    expect(r.clock).toMatchObject({ source: 'timeZone', timeZone: 'Asia/Kolkata', utcOffsetSeconds: 19_800 });
    expect(r.place).toEqual({ kind: 'manual', lat: CHENNAI.lat, lng: CHENNAI.lng, timeZone: 'Asia/Kolkata' });
  });
});

describe('an explicit offset still wins (saved profiles from before 0.5.2.1)', () => {
  it('a typed +5:30 at a US point is used as sent, with no zone lookup in the response', () => {
    const r = calc({ date: '2001-07-04', time: '12:00', manual: { lat: 40.7128, lng: -74.006, utcOffsetSeconds: 19_800 } });
    expect(r.place).toEqual({ kind: 'manual', lat: 40.7128, lng: -74.006, utcOffsetSeconds: 19_800 });
    expect(r.clock).toEqual({ source: 'manual', id: null, chosen: false, utcOffsetSeconds: 19_800, timeZone: null, tzdataVersion: null });
  });
});

describe('borders (accuracy of the boundary data near India)', () => {
  it.each([
    // [name, lat, lng, zone] — a few km either side of a border crossing.
    ['Raxaul (India)', 26.98, 84.85, 'Asia/Kolkata'],
    ['Birgunj (Nepal)', 27.0104, 84.877, 'Asia/Kathmandu'],
    ['Sonauli (India)', 27.44, 83.46, 'Asia/Kolkata'],
    ['Bhairahawa (Nepal)', 27.505, 83.45, 'Asia/Kathmandu'],
    ['Petrapole (India)', 23.04, 88.87, 'Asia/Kolkata'],
    ['Benapole (Bangladesh)', 23.04, 88.92, 'Asia/Dhaka'],
    ['Agartala (India)', 23.8315, 91.2868, 'Asia/Kolkata'],
    ['Akhaura (Bangladesh)', 23.87, 91.21, 'Asia/Dhaka'],
    ['Jaigaon (India)', 26.8, 89.38, 'Asia/Kolkata'],
    ['Phuentsholing (Bhutan)', 26.86, 89.39, 'Asia/Thimphu'],
    ['Amritsar (India)', 31.634, 74.8723, 'Asia/Kolkata'],
    ['Lahore (Pakistan)', 31.5204, 74.3587, 'Asia/Karachi'],
    ['Rameswaram (India)', 9.2876, 79.3129, 'Asia/Kolkata'],
    ['Jaffna (Sri Lanka)', 9.6615, 80.0255, 'Asia/Colombo'],
    ['Port Blair (India)', 11.6234, 92.7265, 'Asia/Kolkata'],
  ])('%s → %s', (_name, lat, lng, zone) => {
    expect(timeZoneAt(lat, lng)).toBe(zone);
  });

  it('every zone the boundary data can return is known to the time-zone rules the engine uses', () => {
    const indexFile = join(import.meta.dirname, '../node_modules/geo-tz/data/timezones.geojson.index.json');
    const zones: string[] = JSON.parse(readFileSync(indexFile, 'utf8')).timezones;
    expect(zones.length).toBeGreaterThan(400);
    for (const z of zones) expect(() => new Intl.DateTimeFormat('en', { timeZone: z }), z).not.toThrow();
  });
});
