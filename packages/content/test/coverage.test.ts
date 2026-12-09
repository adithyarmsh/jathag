// A. Coverage (step 0.7.5.2, D-246): built from the engine's own constants, not from the content files.
// Every factor the engine can produce has exactly one approved reading, and no reading is left over.

import { describe, expect, it } from 'vitest';
import { GRAHAS, SEVEN_PLANETS, type GrahaCode, type SadeSatiPhase } from '@jathag/engine';
import * as content from '../src/index.ts';
import type { Reading } from '../src/types.ts';
import { allReadings } from './data.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const SIGNS = range(12);
const HOUSES = range(12);
const NAKSHATRAS = range(27);
/** The engine's Sade Sati phases and where Saturn is counted from the Moon sign in each (D-099). */
const SADE_SATI: [SadeSatiPhase, number][] = [['rising', 12], ['peak', 1], ['setting', 2]];
const pairs: [GrahaCode, GrahaCode][] = GRAHAS.flatMap((a, i) => GRAHAS.slice(i + 1).map((b) => [a, b] as [GrahaCode, GrahaCode]));

/** category → [expected factors, what the lookup returned] for every factor. */
const cases: Record<string, [unknown, Reading | null][]> = {
  lagna: SIGNS.map((s) => [{ sign: s }, content.lagna(s)]),
  planet_in_sign: GRAHAS.flatMap((p) => SIGNS.map((s) => [{ planet: p, sign: s }, content.planetInSign(p, s)] as [unknown, Reading | null])),
  planet_in_house: GRAHAS.flatMap((p) => HOUSES.map((h) => [{ planet: p, house: h }, content.planetInHouse(p, h)] as [unknown, Reading | null])),
  house_lord_in_house: HOUSES.flatMap((l) => HOUSES.map((h) => [{ lordOf: l, sitsIn: h }, content.houseLordInHouse(l, h)] as [unknown, Reading | null])),
  birth_star: NAKSHATRAS.map((n) => [{ nakshatra: n }, content.birthStar(n)]),
  mahadasha: GRAHAS.map((p) => [{ planet: p }, content.mahadasha(p)]),
  mahadasha_by_house: GRAHAS.flatMap((p) => HOUSES.map((h) => [{ planet: p, house: h }, content.mahadashaByHouse(p, h)] as [unknown, Reading | null])),
  antardasha: GRAHAS.flatMap((m) => GRAHAS.map((a) => [{ mahadasha: m, antardasha: a }, content.antardasha(m, a)] as [unknown, Reading | null])),
  transit_from_moon: GRAHAS.flatMap((p) => HOUSES.map((h) => [{ planet: p, houseFromMoon: h }, content.transitFromMoon(p, h)] as [unknown, Reading | null])),
  sade_sati: SADE_SATI.map(([phase, saturnFromMoon]) => [{ phase, saturnFromMoon }, content.sadeSati(phase)]),
  strong_or_weak: SEVEN_PLANETS.flatMap((p) =>
    (['EX', 'DB', 'OS'] as const).map((d) => [{ planet: p, dignity: d }, content.strongOrWeak(p, d)] as [unknown, Reading | null]),
  ),
  // Rahu and Ketu are always opposite, so they never sit together (D-232).
  two_together: pairs.filter(([a, b]) => !(a === 'Ra' && b === 'Ke')).map(([a, b]) => [{ planets: [a, b] }, content.together(a, b)]),
};

const COUNTS = {
  lagna: 12, planet_in_sign: 108, planet_in_house: 108, house_lord_in_house: 144, birth_star: 27, mahadasha: 9,
  mahadasha_by_house: 108, antardasha: 81, transit_from_moon: 108, sade_sati: 3, strong_or_weak: 21, two_together: 35,
};

describe('coverage: every factor has exactly one approved reading', () => {
  it.each(Object.entries(cases))('%s', (category, list) => {
    expect(list.length).toBe(COUNTS[category as keyof typeof COUNTS]);
    for (const [factors, reading] of list) {
      expect(reading, JSON.stringify(factors)).not.toBeNull();
      expect(reading!.category).toBe(category);
      if (category === 'strong_or_weak') expect(reading!.factors).toMatchObject(factors as object);
      else expect(reading!.factors).toEqual(factors);
    }
    // Different factors → different readings.
    expect(new Set(list.map(([, r]) => r!.id)).size).toBe(list.length);
  });

  it('the readings found are exactly the readings in the package: 764, none left over', () => {
    const found = Object.values(cases).flatMap((list) => list.map(([, r]) => r!.id)).sort();
    const all = allReadings().map((r) => r.id).sort();
    expect(Object.values(COUNTS).reduce((a, b) => a + b, 0)).toBe(764);
    expect(found).toHaveLength(764);
    expect(all).toEqual(found);
  });
});

describe('lookup rules', () => {
  it('two planets together works in either order; the same planet twice and Rahu with Ketu have none', () => {
    for (const [a, b] of pairs) expect(content.together(b, a)).toBe(content.together(a, b));
    for (const p of GRAHAS) expect(content.together(p, p)).toBeNull();
    expect(content.together('Ra', 'Ke')).toBeNull();
    expect(content.together('Ke', 'Ra')).toBeNull();
  });

  it('strong or weak maps the engine dignity codes (D-245)', () => {
    for (const p of SEVEN_PLANETS) {
      expect(content.strongOrWeak(p, 'MT')).toBe(content.strongOrWeak(p, 'OS'));
      expect(content.strongOrWeak(p, 'EX')!.factors.dignity).toBe('EX');
      expect(content.strongOrWeak(p, 'DB')!.factors.dignity).toBe('DB');
      for (const d of ['FR', 'NE', 'EN', null] as const) expect(content.strongOrWeak(p, d)).toBeNull();
    }
    for (const p of ['Ra', 'Ke'] as const) for (const d of ['EX', 'DB', 'MT', 'OS'] as const) expect(content.strongOrWeak(p, d)).toBeNull();
  });

  it('out-of-range or wrongly typed input returns null, never another reading', () => {
    const bad = [0, 13, -1, 1.5, NaN, Infinity] as number[];
    for (const n of bad) {
      expect(content.lagna(n)).toBeNull();
      expect(content.planetInSign('Su', n)).toBeNull();
      expect(content.planetInHouse('Su', n)).toBeNull();
      expect(content.houseLordInHouse(n, 1)).toBeNull();
      expect(content.houseLordInHouse(1, n)).toBeNull();
      expect(content.mahadashaByHouse('Su', n)).toBeNull();
      expect(content.transitFromMoon('Su', n)).toBeNull();
    }
    for (const n of [0, 28, 2.5]) expect(content.birthStar(n)).toBeNull();
    expect(content.birthStar(27)).not.toBeNull();
    const any = (v: unknown) => v as never;
    expect(content.lagna(any('1'))).toBeNull();
    expect(content.mahadasha(any('La'))).toBeNull();
    expect(content.mahadasha(any('su'))).toBeNull();
    expect(content.antardasha('Su', any('Xx'))).toBeNull();
    expect(content.sadeSati(any('none'))).toBeNull();
    expect(content.strongOrWeak('Su', any('toString'))).toBeNull();
    expect(content.together('Su', any('La'))).toBeNull();
    expect(content.term(any('lagna'))).toBeNull();
  });

  it('the antardasha lookup keeps the order (main period first)', () => {
    expect(content.antardasha('Su', 'Mo')!.factors).toEqual({ mahadasha: 'Su', antardasha: 'Mo' });
    expect(content.antardasha('Mo', 'Su')!.factors).toEqual({ mahadasha: 'Mo', antardasha: 'Su' });
  });

  it('on-screen texts: five term pop-ups and the reminder line', () => {
    for (const id of ['mahadasha', 'antardasha', 'sade_sati', 'rahu', 'ketu'] as const) {
      const t = content.term(id)!;
      expect(Object.keys(t)).toEqual(['label', 'title', 'body', 'more']);
      for (const v of Object.values(t)) expect(v.trim()).not.toBe('');
    }
    expect(content.reminderLine()).toBe('Each reading looks at one part of your chart. The parts work together, so read them as tendencies, not verdicts.');
  });
});
