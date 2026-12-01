// Divisional charts D-2, D-3, D-4, D-7, D-10, D-12 (step 0.6.1.1, D-167). The JHora answer key for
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
});

describe('divisionalCharts', () => {
  const lons = Object.fromEntries(BODIES.map((b, i) => [b, (i * 37.3 + 11) % 360])) as Record<BodyCode, number>;
  const charts = divisionalCharts(lons);

  it('builds exactly D-2, D-3, D-4, D-7, D-10, D-12', () => {
    expect(Object.keys(charts).sort((a, b) => Number(a) - Number(b))).toEqual(['2', '3', '4', '7', '10', '12']);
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
