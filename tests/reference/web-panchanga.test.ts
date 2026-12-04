// The website's Panchanga section (steps 0.9.2 + 0.9.3, D-201, D-202) for all 29 reference births, built
// from the real chart API response (like web-lists.test.ts). Checks that every tile's value is the chart
// response's ID turned into the §6.11 name, that those names agree with the JHora answer key
// (expected/*.json `panchanga`: the IDs, and the names JHora printed, allowing for its spellings), that
// the Nakshatra tile is the Moon's nakshatra with the Moon's pada and sign, and the before-sunrise line.
// Since 0.9.3.1 (D-205) also the sixth tile, month and year: the IDs, and the names JHora printed in its
// "Lunar day" line ("<year> [Nija] <month> <paksha> <tithi>").

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calculateChartResponse, type ChartResponse } from '@jathag/api';
import { loadBirths } from './scripts/parse.mjs';
import { panchangaView } from '../../apps/web/lib/panchanga-view.ts';
import en from '../../apps/web/messages/en.json';

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
type Expected = {
  panchanga: {
    tithi: number; weekday: number; nakshatra: number; yoga: number; karana: number; printed: string[];
    samvatsara: number; lunarMonth: number; lunarMonthKind: 'adhika' | 'nija' | null;
  };
};
const births: Birth[] = loadBirths();
const AS_OF = '2026-11-22T06:00:00Z';
const w = en.chartPage.panchanga;

function responseFor(b: Birth): ChartResponse {
  const utcOffsetSeconds = Math.round(b.utc_offset * 3600);
  return calculateChartResponse({ date: b.date, time: b.time, manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds } }, { asOf: AS_OF });
}
const expectedFor = (id: string): Expected => JSON.parse(readFileSync(new URL(`./expected/${id}.json`, import.meta.url), 'utf8'));

/** JHora's spellings → ours, where they differ by more than the loose match below. */
const JHORA_SPELLING: Record<string, string> = {
  pratipat: 'pratipada',
  pournimasya: 'purnima',
  taitula: 'taitila',
  sakuna: 'shakuni',
  garija: 'gara',
  soubhagya: 'saubhagya',
  // month and year (0.9.3.1)
  aswayuja: 'ashwin',
  pushya: 'pausha',
  raktaaksha: 'raktakshi',
  vilamba: 'vilambi',
  siddarthi: 'siddharthi',
};
/** Loose spelling: lower case, letters only, sh → s, w → v, aa → a, oo → u, th → t. */
const loose = (s: string) =>
  (JHORA_SPELLING[s.toLowerCase()] ?? s.toLowerCase())
    .replace(/[^a-z]/g, '')
    .replace(/sh/g, 's')
    .replace(/w/g, 'v')
    .replace(/aa/g, 'a')
    .replace(/oo/g, 'u')
    .replace(/th/g, 't');

/**
 * The names JHora printed: year, Nija / Adhika, month and tithi (incl. paksha) from line 1
 * ("Lunar day: Dhaata Nija Bhadrapada Krishna Dwitiya (70.37% left)"), weekday / yoga / karana from line 3.
 */
function printedNames(printed: string[]) {
  const words = printed[0]!.replace(/^Lunar day: /, '').replace(/\s*\(.*\)$/, '').split(' ');
  const tithi = /^(Sukla|Krishna)$/.test(words.at(-2)!) ? words.splice(-2) : words.splice(-1);
  const [year, ...rest] = words;
  const kind = rest.length === 2 ? rest[0]! : null;
  const [weekday, yoga, karana] = printed[2]!.split(', ').map((s) => s.replace(/ (Yoga|Karana)$/, ''));
  return { tithi, year: year!, kind, month: rest.at(-1)!, weekday: weekday!, yoga: yoga!, karana: karana! };
}

describe('Panchanga section for every reference birth (JHora answer key)', () => {
  it('covers 29 births', () => expect(births).toHaveLength(29));

  it('R01, the sample chart: Krishna Pratipada · Friday · Dhanishta · Shobhana · Kaulava · Shravana', () => {
    const v = panchangaView(responseFor(births.find((b) => b.id === 'R01')!), en, '1992-08-14');
    if (v.kind !== 'tiles') throw new Error('no panchanga');
    expect(v.tiles.map((t) => t.value)).toEqual(['Krishna Pratipada', 'Friday', 'Dhanishta', 'Shobhana', 'Kaulava', 'Shravana']);
    expect(v.tiles[2]!.line).toBe('Pada 4, in Aquarius: your birth star');
    expect(v.tiles[5]!.line).toBe('Angirasa year, 6th of the 60-year cycle');
    expect(v.tiles[5]!.extra).toBeNull();
  });

  it('R07 and R24 are in a nija month: the regular-month line', () => {
    const lines = ['R07', 'R24'].map((id) => {
      const b = births.find((x) => x.id === id)!;
      const v = panchangaView(responseFor(b), en, b.date);
      if (v.kind !== 'tiles') throw new Error('no panchanga');
      return [v.tiles[5]!.value, v.tiles[5]!.extra];
    });
    expect(lines).toEqual([
      ['Bhadrapada', 'The regular Bhadrapada; this year also had an extra one before it.'],
      ['Jyeshtha', 'The regular Jyeshtha; this year also had an extra one before it.'],
    ]);
  });

  it.each(births.map((b) => [b.id, b] as const))('%s', (id, b) => {
    const res = responseFor(b);
    const p = res.panchanga!;
    const key = expectedFor(id).panchanga;
    const v = panchangaView(res, en, b.date);
    if (v.kind !== 'tiles') throw new Error('no panchanga');
    const [tithi, vara, nak, yoga, karana, masa] = v.tiles;
    expect(v.tiles).toHaveLength(6);

    // The chart response agrees with the answer key's IDs …
    expect([p.tithi, p.weekday, p.nakshatra, p.yoga, p.karana]).toEqual([key.tithi, key.weekday, key.nakshatra, key.yoga, key.karana]);
    expect([p.samvatsara, p.lunarMonth, p.lunarMonthKind]).toEqual([key.samvatsara, key.lunarMonth, key.lunarMonthKind]);
    // … the tiles show exactly those IDs' names …
    const tithiName = p.tithi === 15 ? 'Purnima' : p.tithi === 30 ? 'Amavasya' : `${w.pakshas[p.tithi > 15 ? 1 : 0]} ${w.tithiNames[(p.tithi - 1) % 15]}`;
    expect(tithi!.value).toBe(tithiName);
    expect(vara!.value).toBe(w.weekdays[p.weekday - 1]);
    expect(yoga!.value).toBe(w.yogas[p.yoga - 1]);
    expect(karana!.value).toBe(w.karanas[p.karana - 1]);
    expect(masa!.value).toBe(w.months[p.lunarMonth! - 1]); // none of the 29 is adhika
    expect(masa!.line).toBe(`${w.samvatsaras[p.samvatsara! - 1]} year, ${w.ordinals[p.samvatsara! - 1]} of the 60-year cycle`);
    expect(masa!.extra).toBe(p.lunarMonthKind === 'nija' ? `The regular ${masa!.value}; this year also had an extra one before it.` : null);
    // … the Nakshatra tile is the Moon's …
    const moon = res.chart.bodies.Mo;
    expect(p.nakshatra).toBe(moon.nakshatra);
    expect(nak!.value).toBe(en.chart.nakshatras[moon.nakshatra - 1]);
    expect(nak!.line).toBe(`Pada ${moon.pada}, in ${en.chart.signs[moon.sign - 1]}: your birth star`);
    expect(karana!.line).toBe(`${p.tithiLeftPercent > 50 ? 'First' : 'Second'} half of ${tithiName}`);

    // … and the names match the ones JHora printed (its spellings allowed for).
    const printed = printedNames(key.printed);
    const ours = tithi!.value.split(' ');
    expect(ours.map(loose)).toEqual(printed.tithi.map(loose));
    expect(loose(vara!.value)).toBe(loose(printed.weekday));
    expect(loose(yoga!.value)).toBe(loose(printed.yoga));
    expect(loose(karana!.value)).toBe(loose(printed.karana));
    expect(loose(masa!.value)).toBe(loose(printed.month));
    expect(loose(w.samvatsaras[p.samvatsara! - 1]!)).toBe(loose(printed.year));
    expect(printed.kind).toBe(p.lunarMonthKind === 'nija' ? 'Nija' : null);

    // Every reference birth has a sunrise (none is in polar day or night), so there is a sunrise line.
    expect(p.weekdayFrom).toBe('sunrise');
    expect(v.sunrise).toMatch(/^The day is counted from sunrise: \d{1,2}:\d\d (AM|PM) on \d{1,2} [A-Z][a-z]{2} \d{4} \(clock at birth, UTC[+−]\d/);

    // Before-sunrise line exactly when the entered date's weekday differs from the Vedic weekday.
    const [y, m, d] = b.date.split('-').map(Number);
    const day = new Date(0);
    day.setUTCFullYear(y!, m! - 1, d!);
    const calendar = day.getUTCDay() + 1;
    expect(vara!.extra).toBe(calendar === p.weekday ? null : `Born before sunrise on ${w.weekdays[calendar - 1]}, so it still counts as ${w.weekdays[p.weekday - 1]}.`);
  });

  // R24 (Pune, 4 min before sunrise) and R19 (Oslo, winter) are the cases chosen for it (D-123); R07, R11,
  // R12 and R21 are born between midnight and sunrise too. The answer key's weekday is the day before for
  // all six (checked per birth above).
  it('the before-sunrise line shows for exactly the six births between midnight and sunrise', () => {
    const before = births.filter((b) => {
      const v = panchangaView(responseFor(b), en, b.date);
      return v.kind === 'tiles' && v.tiles[1]!.extra !== null;
    });
    expect(before.map((b) => b.id)).toEqual(['R07', 'R11', 'R12', 'R19', 'R21', 'R24']);
  });
});
