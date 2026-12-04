// Lunar month (masa) and samvatsara (step 0.9.3.1, D-205). The JHora answer key for the 29 reference
// births is in tests/reference/engine.test.ts (none of them is in an adhika month); these are the
// hand-made checks: the 2023 adhika Shravana and the nija Shravana after it, Ugadi 2024 (the year
// changes), a birth on Amavasya, a kshaya month (1983), the null case at the start of 1800, and the New
// Moon search itself against published New Moon times.
import { describe, expect, it } from 'vitest';
import {
  calculateChart,
  createSwephAdapter,
  masaAt,
  masaFromSigns,
  monthFromSunSign,
  newMoonAfter,
  newMoonAtOrBefore,
  NIJA_MIN_DEGREES,
  panchangaForChart,
  samvatsaraForYear,
} from '../src/index.ts';

const eph = createSwephAdapter();
const ms = (iso: string) => Date.parse(iso);
const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString().replace('.000Z', 'Z'));
const sunLon = (t: number) => {
  const d = new Date(t);
  const jd = eph.julianDayUt(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600);
  return eph.siderealBody(jd, 'Su').lon;
};
const CHENNAI = { lat: 13.083333, lng: 80.283333 };
const IST = 19_800;

describe('names from the Sun\'s sign and the year count', () => {
  it('Pisces → 1 Chaitra, Aries → 2 Vaishakha, … Aquarius → 12 Phalguna', () => {
    expect([12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(monthFromSunSign)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(() => monthFromSunSign(0)).toThrow();
    expect(() => monthFromSunSign(13)).toThrow();
  });

  it('samvatsara: 1987 Prabhava (1), 1992 Angirasa (6), 2023 Shobhakrit (37), 2046 Akshaya (60), 2047 Prabhava again, 1986 Akshaya', () => {
    expect([1987, 1992, 2023, 2046, 2047, 1986, 1927, 1800].map(samvatsaraForYear)).toEqual([1, 6, 37, 60, 1, 60, 1, 54]);
  });

  it('adhika = no sign change in the month (same name as the next); nija = the month after one; otherwise null', () => {
    const t = ms('2023-07-17T18:31:51Z');
    expect(masaFromSigns({ before: 3, start: 4, end: 4 }, t)).toMatchObject({ lunarMonth: 5, lunarMonthKind: 'adhika' });
    expect(masaFromSigns({ before: 4, start: 4, end: 5 }, t)).toMatchObject({ lunarMonth: 5, lunarMonthKind: 'nija' });
    expect(masaFromSigns({ before: 3, start: 4, end: 5 }, t)).toMatchObject({ lunarMonth: 5, lunarMonthKind: null });
    expect(masaFromSigns({ before: null, start: 4, end: 5 }, t)).toMatchObject({ lunarMonth: 5, lunarMonthKind: null });
  });
});

describe('the New Moon search (Swiss Ephemeris through the adapter)', () => {
  // Published New Moon times (UTC, to the minute): 17 Jul 2023 18:32, 16 Aug 2023 09:38, 15 Sep 2023 01:40,
  // 8 Apr 2024 18:21 (the day of the total solar eclipse).
  it.each([
    ['2023-07-17T00:00:00Z', '2023-07-17T18:32:00Z'],
    ['2023-08-01T00:00:00Z', '2023-08-16T09:38:00Z'],
    ['2023-08-17T00:00:00Z', '2023-09-15T01:40:00Z'],
    ['2024-03-20T00:00:00Z', '2024-04-08T18:21:00Z'],
  ])('the first New Moon after %s is within a minute of %s', (from, published) => {
    const t = newMoonAfter(eph, ms(from))!;
    expect(Math.abs(t - ms(published))).toBeLessThanOrEqual(60_000);
  });

  it('the New Moon is the first whole second with Moon − Sun ≥ 0°: one second earlier it is just under 360°', () => {
    const t = newMoonAfter(eph, ms('2024-03-20T00:00:00Z'))!;
    expect(t % 1000).toBe(0);
    expect(newMoonAtOrBefore(eph, t)).toBe(t); // a birth exactly at the New Moon starts the new month
    expect(newMoonAtOrBefore(eph, t - 1000)).toBeLessThan(t - 20 * 86_400_000);
    expect(newMoonAfter(eph, t)).toBeGreaterThan(t + 20 * 86_400_000);
  });

  it(`a nija month needs the Sun at least ${NIJA_MIN_DEGREES}° into its sign at its New Moon (so the earlier New Moon is searched only then)`, () => {
    // 16 Aug 2023: the nija Shravana starts with the Sun late in Cancer.
    expect(sunLon(ms('2023-08-16T09:38:12Z')) % 30).toBeGreaterThanOrEqual(NIJA_MIN_DEGREES);
  });
});

describe('2023: adhika Shravana (17 Jul – 16 Aug) and the nija Shravana after it (16 Aug – 15 Sep)', () => {
  // The Sun entered sidereal Cancer on 16 Jul 2023 and Leo on 17 Aug 2023, so the month from the New Moon
  // of 17 Jul to that of 16 Aug has no sign change. Year: Shobhakrit (37), from Ugadi 22 Mar 2023.
  it('1 Aug 2023, 12:00 IST: Adhika Shravana, Shobhakrit', () => {
    expect(masaAt(eph, ms('2023-08-01T06:30:00Z'))).toEqual({ lunarMonth: 5, lunarMonthKind: 'adhika', samvatsara: 37 });
  });
  it('1 Sep 2023, 12:00 IST: the regular (nija) Shravana', () => {
    expect(masaAt(eph, ms('2023-09-01T06:30:00Z'))).toEqual({ lunarMonth: 5, lunarMonthKind: 'nija', samvatsara: 37 });
  });
  it('1 Oct 2023: Bhadrapada, neither', () => {
    expect(masaAt(eph, ms('2023-10-01T06:30:00Z'))).toEqual({ lunarMonth: 6, lunarMonthKind: null, samvatsara: 37 });
  });
  it('one second either side of the New Moon of 16 Aug 2023 09:38:12 UTC: adhika, then nija', () => {
    const nm = newMoonAfter(eph, ms('2023-08-01T00:00:00Z'))!;
    expect(iso(nm)).toBe('2023-08-16T09:38:12Z');
    expect(masaAt(eph, nm - 1000).lunarMonthKind).toBe('adhika');
    expect(masaAt(eph, nm).lunarMonthKind).toBe('nija');
  });
});

describe('Ugadi 2024 (New Moon 8 Apr 2024, 18:20:52 UTC = 23:50:52 IST): Phalguna of Shobhakrit, then Chaitra of Krodhi', () => {
  const nm = newMoonAfter(eph, ms('2024-03-20T00:00:00Z'))!;
  it('the New Moon', () => expect(iso(nm)).toBe('2024-04-08T18:20:52Z'));
  it('one second before: 12 Phalguna, year 37 Shobhakrit', () => {
    expect(masaAt(eph, nm - 1000)).toEqual({ lunarMonth: 12, lunarMonthKind: null, samvatsara: 37 });
  });
  it('at the New Moon and a day after: 1 Chaitra, year 38 Krodhi', () => {
    expect(masaAt(eph, nm)).toEqual({ lunarMonth: 1, lunarMonthKind: null, samvatsara: 38 });
    expect(masaAt(eph, nm + 86_400_000)).toEqual({ lunarMonth: 1, lunarMonthKind: null, samvatsara: 38 });
  });
});

describe('a birth on Amavasya is still in the ending month', () => {
  it('Chennai, 8 Apr 2024, 17:30 IST: tithi 30 (Amavasya), 12 Phalguna, Shobhakrit', () => {
    const chart = calculateChart({ utc: '2024-04-08T12:00:00Z', ...CHENNAI });
    const p = panchangaForChart(chart, { utcOffsetSeconds: IST });
    expect(p.tithi).toBe(30);
    expect([p.lunarMonth, p.lunarMonthKind, p.samvatsara]).toEqual([12, null, 37]);
  });
});

describe('kshaya: two sign changes in one month (the month of 14 Jan – 13 Feb 1983)', () => {
  // The New Moon of 14 Jan 1983 05:07:47 UTC has the Sun at the end of Sagittarius; by the next one
  // (13 Feb 1983 00:31:50 UTC) it has entered Capricorn and Aquarius. The month keeps the name from its
  // starting sign (its first sign change, into Capricorn): 10 Pausha; the name of the second (11 Magha) is
  // skipped. As usual around a kshaya month there are two adhika months in the year: Ashwin in Sep–Oct
  // 1982 and Phalguna in Feb–Mar 1983 (both as almanacs list them for that year).
  it('the New Moons and the Sun\'s signs', () => {
    const start = newMoonAfter(eph, ms('1983-01-01T00:00:00Z'))!;
    const end = newMoonAfter(eph, start)!;
    expect([iso(start), iso(end)]).toEqual(['1983-01-14T05:07:47Z', '1983-02-13T00:31:50Z']);
    expect([Math.floor(sunLon(start) / 30) + 1, Math.floor(sunLon(end) / 30) + 1]).toEqual([9, 11]);
  });
  it('Sep 1982 – Apr 1983, mid-month: adhika Ashwin, nija Ashwin, Kartika, Margashira, Pausha (kshaya), adhika Phalguna, nija Phalguna', () => {
    const months = ['1982-10-01', '1982-11-01', '1982-12-01', '1983-01-01', '1983-01-30', '1983-03-01', '1983-04-01'].map((d) => {
      const m = masaAt(eph, ms(`${d}T00:00:00Z`));
      return [m.lunarMonth, m.lunarMonthKind];
    });
    expect(months).toEqual([[7, 'adhika'], [7, 'nija'], [8, null], [9, null], [10, null], [12, 'adhika'], [12, 'nija']]);
    expect(masaAt(eph, ms('1983-01-30T00:00:00Z')).samvatsara).toBe(56); // Dundubhi, from Ugadi 1982
  });
});

describe('before the ephemeris data (files start 1800-01-01 01:08:07 UTC)', () => {
  // The first New Moon in the data is 1800-01-25 03:21:00 UTC. Before it, the month's starting New Moon
  // is in December 1799: all three fields are null. From it on: 11 Magha (the Sun is in Capricorn), in the
  // year that began at Chaitra 1799: ((1799 − 1987) mod 60) + 1 = 53, Siddharthi.
  it('1800-01-10 and one second before the first New Moon: null', () => {
    const nullMasa = { lunarMonth: null, lunarMonthKind: null, samvatsara: null };
    expect(masaAt(eph, ms('1800-01-10T00:00:00Z'))).toEqual(nullMasa);
    expect(masaAt(eph, ms('1800-01-25T03:20:59Z'))).toEqual(nullMasa);
  });
  it('from 1800-01-25 03:21:00 UTC: 11 Magha, year 53', () => {
    expect(iso(newMoonAfter(eph, ms('1800-01-01T01:08:07Z')))).toBe('1800-01-25T03:21:00Z');
    expect(masaAt(eph, ms('1800-01-25T03:21:00Z'))).toEqual({ lunarMonth: 11, lunarMonthKind: null, samvatsara: 53 });
  });
  it('a chart on 2 Jan 1800 still has the rest of its Panchanga, with the three fields null', () => {
    const chart = calculateChart({ utc: '1800-01-02T12:00:00Z', ...CHENNAI });
    const p = panchangaForChart(chart, { utcOffsetSeconds: IST });
    expect(p.tithi).toBeGreaterThanOrEqual(1);
    expect(p.weekdayFrom).toBe('sunrise');
    expect([p.lunarMonth, p.lunarMonthKind, p.samvatsara]).toEqual([null, null, null]);
  });
});
