// C. Real charts: for all 29 reference births, every factor the chart produces gets its reading.
// Reads tests/reference only (births.json through its own loader); changes nothing there.

import { describe, expect, it } from 'vitest';
import { calculateChart, GRAHAS, SEVEN_PLANETS, transitsForChart, vimshottariForChart, type SadeSatiPhase } from '@jathag/engine';
import * as content from '../src/index.ts';
import { loadBirths } from '../../../tests/reference/scripts/parse.mjs';

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = loadBirths();
const AS_OF = '2026-11-22T06:00:00Z'; // the same fixed moment as tests/reference/transits.test.ts

function utcOf(b: Birth) {
  const [y, mo, d] = b.date.split('-').map(Number);
  const [h, mi, sec = 0] = b.time.split(':').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi, sec) - Math.round(b.utc_offset * 3600) * 1000).toISOString();
}

describe('every factor of every reference chart has its reading', () => {
  it('there are 29 births', () => expect(births).toHaveLength(29));

  it.each(births.map((b) => [b.id, b] as const))('%s', (_id, b) => {
    const chart = calculateChart({ utc: utcOf(b), lat: b.lat, lng: b.lng });
    const { bodies, houses } = chart;

    expect(content.lagna(bodies.La.sign)!.factors.sign).toBe(bodies.La.sign);
    expect(content.birthStar(bodies.Mo.nakshatra)!.factors.nakshatra).toBe(bodies.Mo.nakshatra);

    for (const g of GRAHAS) {
      expect(content.planetInSign(g, bodies[g].sign)!.factors).toEqual({ planet: g, sign: bodies[g].sign });
      expect(content.planetInHouse(g, bodies[g].house)!.factors).toEqual({ planet: g, house: bodies[g].house });
    }

    expect(houses).toHaveLength(12);
    for (const h of houses) {
      const sitsIn = bodies[h.lord].house;
      expect(content.houseLordInHouse(h.house, sitsIn)!.factors).toEqual({ lordOf: h.house, sitsIn });
    }

    // Strong or weak: a reading exactly when the dignity is EX, DB, MT or OS, naming a sign it covers.
    for (const p of SEVEN_PLANETS) {
      const d = bodies[p].dignity;
      const r = content.strongOrWeak(p, d);
      if (d === 'EX' || d === 'DB' || d === 'MT' || d === 'OS') expect(r!.factors.signs).toContain(bodies[p].sign);
      else expect(r).toBeNull();
    }
    for (const p of ['Ra', 'Ke'] as const) expect(content.strongOrWeak(p, bodies[p].dignity)).toBeNull();

    // Two planets sharing a house.
    for (const h of houses)
      for (let i = 0; i < h.occupants.length; i++)
        for (let j = i + 1; j < h.occupants.length; j++) {
          const [a, c] = [h.occupants[i], h.occupants[j]];
          expect(content.together(a, c), `${a}+${c}`).not.toBeNull();
        }

    // Every Mahadasha (general and by its planet's house) and every Antardasha in the timeline.
    const timeline = vimshottariForChart(chart);
    expect(timeline.mahadashas.length).toBeGreaterThanOrEqual(9);
    for (const m of timeline.mahadashas) {
      expect(content.mahadasha(m.lord)!.factors.planet).toBe(m.lord);
      expect(content.mahadashaByHouse(m.lord, bodies[m.lord].house)).not.toBeNull();
      expect(m.antardashas).toHaveLength(9);
      for (const a of m.antardashas) expect(content.antardasha(m.lord, a.lord)!.factors).toEqual({ mahadasha: m.lord, antardasha: a.lord });
    }

    // Today's transits counted from the Moon, and every Sade Sati phase the chart has.
    const t = transitsForChart(chart, { asOf: AS_OF });
    for (const g of GRAHAS) {
      const h = t.positions[g].houseFromMoon;
      expect(content.transitFromMoon(g, h)!.factors).toEqual({ planet: g, houseFromMoon: h });
    }
    const phases = new Set<SadeSatiPhase>(t.sadeSati.periods.flatMap((p) => Object.keys(p.phases) as SadeSatiPhase[]));
    if (t.sadeSati.status.phase !== 'none') phases.add(t.sadeSati.status.phase);
    expect(phases.size).toBe(3);
    for (const ph of phases) expect(content.sadeSati(ph)!.factors.phase).toBe(ph);
  });
});
