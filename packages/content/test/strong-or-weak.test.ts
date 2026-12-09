// B. Strong or weak against the engine (D-245, D-248): sweep dignity() over the seven planets, all twelve
// signs and every degree range (each split boundary and one arcsecond either side). EX, DB, MT and OS give one
// reading whose signs include that sign and whose text names it; FR, NE and EN give none. In reverse, each
// reading's factors.signs is exactly the set of signs where the engine produces it.

import { describe, expect, it } from 'vitest';
import { dignity, EXALTATION, MOOLATRIKONA, SEVEN_PLANETS } from '@jathag/engine';
import { strongOrWeak } from '../src/index.ts';
import { allReadings, SIGN_NAMES } from './data.ts';

/** Points within a sign, in arcseconds: every whole arcminute, the last arcsecond, and each split boundary ± 1″. */
function samplePoints() {
  const pts = new Set<number>();
  for (let m = 0; m < 30 * 60; m++) pts.add(m * 60);
  pts.add(30 * 3600 - 1);
  for (const table of [EXALTATION, MOOLATRIKONA])
    for (const r of Object.values(table))
      for (const deg of [r.from, r.to]) for (const d of [-1, 0, 1]) pts.add(deg * 3600 + d);
  return [...pts].filter((s) => s >= 0 && s < 30 * 3600).sort((a, b) => a - b);
}

describe('strong or weak readings against the engine', () => {
  const points = samplePoints();
  const producedSigns = new Map<string, Set<number>>();

  it('every dignity the engine gives maps to the right reading, or none', () => {
    let checked = 0;
    for (const planet of SEVEN_PLANETS) {
      for (let sign = 1; sign <= 12; sign++) {
        for (const sec of points) {
          const lon = (sign - 1) * 30 + sec / 3600;
          const d = dignity(planet, lon);
          const r = strongOrWeak(planet, d);
          checked++;
          if (d === 'EX' || d === 'DB' || d === 'MT' || d === 'OS') {
            expect(r, `${planet} ${sign} ${sec}″ ${d}`).not.toBeNull();
            expect(r!.factors.planet).toBe(planet);
            expect(r!.factors.dignity).toBe(d === 'MT' ? 'OS' : d);
            expect(r!.factors.signs).toContain(sign);
            expect(`${r!.title} ${r!.body}`, `${r!.id} should name ${SIGN_NAMES[sign - 1]}`).toContain(SIGN_NAMES[sign - 1]);
            if (!producedSigns.has(r!.id)) producedSigns.set(r!.id, new Set());
            producedSigns.get(r!.id)!.add(sign);
          } else {
            expect(r, `${planet} ${sign} ${sec}″ ${d}`).toBeNull();
          }
        }
      }
    }
    expect(checked).toBe(7 * 12 * points.length);
  });

  it("each reading's signs are exactly the signs where the engine produces it", () => {
    const readings = allReadings().filter((r) => r.category === 'strong_or_weak');
    expect(readings).toHaveLength(21);
    for (const r of readings) {
      const signs = (r.factors as { signs: number[] }).signs;
      expect([...(producedSigns.get(r.id) ?? [])].sort((a, b) => a - b), r.id).toEqual([...signs].sort((a, b) => a - b));
    }
  });

  it('Moon at 10° Taurus gets dignity_mo_os, which names Taurus (D-248)', () => {
    expect(dignity('Mo', 40)).toBe('MT');
    const r = strongOrWeak('Mo', dignity('Mo', 40))!;
    expect(r.id).toBe('dignity_mo_os');
    expect(r.body).toContain('Taurus');
  });

  it('Rahu and Ketu have no dignity and no reading', () => {
    for (const p of ['Ra', 'Ke'] as const) {
      expect(dignity(p, 100)).toBeNull();
      expect(strongOrWeak(p, dignity(p, 100))).toBeNull();
    }
  });
});
