// Divisional charts D-2, D-3, D-4, D-7, D-10, D-12 (step 0.6.1.1, D-167) and D-16, D-20, D-24, D-27,
// D-30, D-40, D-45, D-60 (step 0.6.1.2, D-172) and D-5, D-6, D-8, D-11 (step 0.6.1.3, D-176). The JHora answer key for
// all 29 births is in tests/reference/engine.test.ts; these are hand-made cases for each rule and edge.

import { describe, expect, it } from 'vitest';
import { BODIES, divisionalCharts, divisionalSign, signLord, type BodyCode } from '../src/index.ts';

const lon = (sign: number, deg: number) => (sign - 1) * 30 + deg;

describe('divisionalSign', () => {
  it('D-2 Parasara hora: odd signs Leo then Cancer, even signs Cancer then Leo', () => {
    expect(divisionalSign(lon(1, 0), 2)).toBe(5);
    expect(divisionalSign(lon(1, 14.999), 2)).toBe(5);
    expect(divisionalSign(lon(1, 15), 2)).toBe(4);
    expect(divisionalSign(lon(2, 3), 2)).toBe(4);
    expect(divisionalSign(lon(2, 20), 2)).toBe(5);
    expect(divisionalSign(lon(12, 29.99), 2)).toBe(5);
    // Every longitude lands in Cancer or Leo.
    for (let d = 0; d < 360; d += 0.37) expect([4, 5]).toContain(divisionalSign(d, 2));
  });

  it('D-3: 1st, 5th, 9th from the sign', () => {
    expect(divisionalSign(lon(1, 5), 3)).toBe(1);
    expect(divisionalSign(lon(1, 10), 3)).toBe(5);
    expect(divisionalSign(lon(1, 25), 3)).toBe(9);
    expect(divisionalSign(lon(2, 25), 3)).toBe(10);
    expect(divisionalSign(lon(12, 15), 3)).toBe(4);
  });

  it('D-4: 1st, 4th, 7th, 10th from the sign', () => {
    expect(divisionalSign(lon(1, 7), 4)).toBe(1);
    expect(divisionalSign(lon(1, 7.5), 4)).toBe(4);
    expect(divisionalSign(lon(1, 22.5), 4)).toBe(10);
    expect(divisionalSign(lon(11, 29), 4)).toBe(8);
  });

  it('D-7: odd signs from the sign, even signs from the 7th', () => {
    expect(divisionalSign(lon(1, 0), 7)).toBe(1);
    expect(divisionalSign(lon(1, 29.9), 7)).toBe(7);
    expect(divisionalSign(lon(2, 0), 7)).toBe(8);
    expect(divisionalSign(lon(2, 29.9), 7)).toBe(2);
    // Boundary between parts 1 and 2 of Aries is 30/7 × 2 = 8.571…°
    expect(divisionalSign(lon(1, 8.57), 7)).toBe(2);
    expect(divisionalSign(lon(1, 8.58), 7)).toBe(3);
  });

  it('D-10: odd signs from the sign, even signs from the 9th', () => {
    expect(divisionalSign(lon(1, 0), 10)).toBe(1);
    expect(divisionalSign(lon(1, 27), 10)).toBe(10);
    expect(divisionalSign(lon(2, 0), 10)).toBe(10);
    expect(divisionalSign(lon(2, 3), 10)).toBe(11);
    expect(divisionalSign(lon(2, 29.9), 10)).toBe(7);
  });

  it('D-12: from the sign itself', () => {
    expect(divisionalSign(lon(1, 0), 12)).toBe(1);
    expect(divisionalSign(lon(1, 2.5), 12)).toBe(2);
    expect(divisionalSign(lon(12, 29.99), 12)).toBe(11);
  });

  // 0.6.1.2 (D-172). One sign of each type; parts start at their boundary (inclusive).
  it('D-16: from Aries / Leo / Sagittarius for movable / fixed / dual signs', () => {
    // 30/16 = 1.875° per part
    expect(divisionalSign(lon(4, 0), 16)).toBe(1); // Cancer (movable), part 1 → Aries
    expect(divisionalSign(lon(4, 1.875), 16)).toBe(2); // boundary belongs to part 2
    expect(divisionalSign(lon(4, 29.99), 16)).toBe(4); // part 16 = 16th from Aries
    expect(divisionalSign(lon(8, 0), 16)).toBe(5); // Scorpio (fixed) → Leo
    expect(divisionalSign(lon(8, 5.7), 16)).toBe(8); // part 4 → Scorpio
    expect(divisionalSign(lon(3, 0), 16)).toBe(9); // Gemini (dual) → Sagittarius
    expect(divisionalSign(lon(3, 29.99), 16)).toBe(12);
  });

  it('D-20: from Aries / Sagittarius / Leo for movable / fixed / dual signs', () => {
    // 1.5° per part
    expect(divisionalSign(lon(7, 0), 20)).toBe(1); // Libra (movable) → Aries
    expect(divisionalSign(lon(7, 29.99), 20)).toBe(8); // 20th from Aries
    expect(divisionalSign(lon(2, 0), 20)).toBe(9); // Taurus (fixed) → Sagittarius
    expect(divisionalSign(lon(2, 1.5), 20)).toBe(10);
    expect(divisionalSign(lon(12, 0), 20)).toBe(5); // Pisces (dual) → Leo
    expect(divisionalSign(lon(12, 4.5), 20)).toBe(8);
  });

  it('D-24: odd signs from Leo, even signs from Cancer', () => {
    // 1.25° per part
    expect(divisionalSign(lon(1, 0), 24)).toBe(5);
    expect(divisionalSign(lon(1, 1.25), 24)).toBe(6);
    expect(divisionalSign(lon(1, 29.99), 24)).toBe(4); // 24th from Leo
    expect(divisionalSign(lon(2, 0), 24)).toBe(4);
    expect(divisionalSign(lon(2, 29.99), 24)).toBe(3);
  });

  it('D-27: from Aries / Cancer / Libra / Capricorn for fire / earth / air / water signs', () => {
    // 30/27 = 1.111…° per part
    expect(divisionalSign(lon(5, 0), 27)).toBe(1); // Leo (fire) → Aries
    expect(divisionalSign(lon(5, 29.99), 27)).toBe(3); // 27th from Aries
    expect(divisionalSign(lon(6, 0), 27)).toBe(4); // Virgo (earth) → Cancer
    expect(divisionalSign(lon(11, 0), 27)).toBe(7); // Aquarius (air) → Libra
    expect(divisionalSign(lon(4, 0), 27)).toBe(10); // Cancer (water) → Capricorn
    expect(divisionalSign(lon(4, 2.23), 27)).toBe(12); // part 3
  });

  it('D-30 Trimsamsa, odd sign: every part edge', () => {
    const at = (deg: number) => divisionalSign(lon(3, deg), 30); // Gemini, odd
    const s = 1 / 3600; // one arcsecond
    expect(at(0)).toBe(1);
    expect(at(5 - s)).toBe(1);
    expect(at(5)).toBe(11);
    expect(at(10 - s)).toBe(11);
    expect(at(10)).toBe(9);
    expect(at(18 - s)).toBe(9);
    expect(at(18)).toBe(3);
    expect(at(25 - s)).toBe(3);
    expect(at(25)).toBe(7);
    expect(at(30 - s)).toBe(7);
  });

  it('D-30 Trimsamsa, even sign: every part edge', () => {
    const at = (deg: number) => divisionalSign(lon(10, deg), 30); // Capricorn, even
    const s = 1 / 3600;
    expect(at(0)).toBe(2);
    expect(at(5 - s)).toBe(2);
    expect(at(5)).toBe(6);
    expect(at(12 - s)).toBe(6);
    expect(at(12)).toBe(12);
    expect(at(20 - s)).toBe(12);
    expect(at(20)).toBe(10);
    expect(at(25 - s)).toBe(10);
    expect(at(25)).toBe(8);
    expect(at(30 - s)).toBe(8);
  });

  it('D-30: no longitude ever lands in Cancer or Leo', () => {
    for (let d = 0; d < 360; d += 0.13) expect([4, 5]).not.toContain(divisionalSign(d, 30));
  });

  it('D-40: odd signs from Aries, even signs from Libra', () => {
    // 0.75° per part
    expect(divisionalSign(lon(1, 0), 40)).toBe(1);
    expect(divisionalSign(lon(1, 0.75), 40)).toBe(2);
    expect(divisionalSign(lon(1, 29.99), 40)).toBe(4); // 40th from Aries
    expect(divisionalSign(lon(2, 0), 40)).toBe(7);
    expect(divisionalSign(lon(2, 29.99), 40)).toBe(10);
  });

  it('D-45: from Aries / Leo / Sagittarius for movable / fixed / dual signs', () => {
    // 30/45 = 0.666…° per part
    expect(divisionalSign(lon(10, 0), 45)).toBe(1); // Capricorn (movable) → Aries
    expect(divisionalSign(lon(10, 29.99), 45)).toBe(9); // 45th from Aries
    expect(divisionalSign(lon(11, 0), 45)).toBe(5); // Aquarius (fixed) → Leo
    expect(divisionalSign(lon(6, 0), 45)).toBe(9); // Virgo (dual) → Sagittarius
    expect(divisionalSign(lon(6, 2), 45)).toBe(12); // part 4
  });

  it('D-5: every part of an odd and an even sign (a lookup table, not a count)', () => {
    // 6° per part; each part's start belongs to it.
    const odd = [1, 11, 9, 3, 7]; // Ar Aq Sg Ge Li
    const even = [2, 6, 12, 10, 8]; // Ta Vi Pi Cp Sc
    for (let i = 0; i < 5; i++) {
      expect(divisionalSign(lon(3, i * 6), 5), `Gemini part ${i}`).toBe(odd[i]);
      expect(divisionalSign(lon(3, i * 6 + 5.999), 5), `Gemini part ${i} end`).toBe(odd[i]);
      expect(divisionalSign(lon(8, i * 6), 5), `Scorpio part ${i}`).toBe(even[i]);
      expect(divisionalSign(lon(8, i * 6 + 5.999), 5), `Scorpio part ${i} end`).toBe(even[i]);
    }
  });

  it('D-6: odd signs from Aries, even signs from Libra', () => {
    // 5° per part
    expect(divisionalSign(lon(5, 0), 6)).toBe(1); // Leo part 0 → Aries
    expect(divisionalSign(lon(5, 4.999), 6)).toBe(1);
    expect(divisionalSign(lon(5, 5), 6)).toBe(2);
    expect(divisionalSign(lon(5, 29.99), 6)).toBe(6); // part 5 → Virgo
    expect(divisionalSign(lon(10, 0), 6)).toBe(7); // Capricorn part 0 → Libra
    expect(divisionalSign(lon(10, 29.99), 6)).toBe(12); // part 5 → Pisces
  });

  it('D-8: movable from Aries, fixed from Sagittarius, dual from Leo', () => {
    // 3.75° per part
    expect(divisionalSign(lon(4, 0), 8)).toBe(1); // Cancer (movable) → Aries
    expect(divisionalSign(lon(4, 29.99), 8)).toBe(8); // part 7 → Scorpio
    expect(divisionalSign(lon(11, 0), 8)).toBe(9); // Aquarius (fixed) → Sagittarius
    expect(divisionalSign(lon(11, 3.75), 8)).toBe(10); // part 1 starts exactly at its boundary
    expect(divisionalSign(lon(11, 29.99), 8)).toBe(4); // part 7 → Cancer
    expect(divisionalSign(lon(6, 0), 8)).toBe(5); // Virgo (dual) → Leo
    expect(divisionalSign(lon(6, 29.99), 8)).toBe(12); // part 7 → Pisces
  });

  it('D-11: start sign for all twelve signs, then forward', () => {
    // start = ((13 − s) mod 12) + 1: Ar→Ar, Ta→Pi, Ge→Aq, Cn→Cp, Le→Sg, Vi→Sc, Li→Li, Sc→Vi,
    // Sg→Le, Cp→Cn, Aq→Ge, Pi→Ta.
    const start = [1, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
    for (let s = 1; s <= 12; s++) {
      expect(divisionalSign(lon(s, 0), 11), `sign ${s} part 0`).toBe(start[s - 1]);
      // part 10 (the last) = 11th sign from the start
      expect(divisionalSign(lon(s, 29.99), 11), `sign ${s} part 10`).toBe(((start[s - 1]! + 9) % 12) + 1);
    }
    // 30/11 ≈ 2.7273° per part: Taurus part 1 starts at 2.7273° and is Aries (Pisces + 1).
    expect(divisionalSign(lon(2, 2.727), 11)).toBe(12);
    expect(divisionalSign(lon(2, 2.7275), 11)).toBe(1);
  });

  it('D-60: from the sign itself', () => {
    // 0.5° per part
    expect(divisionalSign(lon(7, 0), 60)).toBe(7);
    expect(divisionalSign(lon(7, 0.5), 60)).toBe(8);
    expect(divisionalSign(lon(7, 29.99), 60)).toBe(6); // 60th from Libra
  });
});

describe('divisionalCharts', () => {
  const lons = Object.fromEntries(BODIES.map((b, i) => [b, (i * 37.3 + 11) % 360])) as Record<BodyCode, number>;
  const charts = divisionalCharts(lons);

  it('builds every divisional chart besides D-1 and D-9 (18 charts)', () => {
    expect(Object.keys(charts).sort((a, b) => Number(a) - Number(b))).toEqual(
      ['2', '3', '4', '5', '6', '7', '8', '10', '11', '12', '16', '20', '24', '27', '30', '40', '45', '60'],
    );
  });

  it('houses count from the chart’s own Lagna, with lords and occupants', () => {
    for (const [n, c] of Object.entries(charts)) {
      expect(c.houses[0]!.sign, `D-${n}`).toBe(c.signs.La);
      c.houses.forEach((h, i) => {
        expect(h.house).toBe(i + 1);
        expect(h.lord).toBe(signLord(h.sign));
        for (const g of h.occupants) expect(c.signs[g]).toBe(h.sign);
      });
      const placed = c.houses.flatMap((h) => h.occupants);
      expect(placed).toHaveLength(9);
    }
  });
});
