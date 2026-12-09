import data from '../../data/en/mahadasha_by_house.json' with { type: 'json' };
import { indexBy, isGraha, isIndex } from '../keys.ts';
import type { GrahaCode, Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'mahadasha_by_house'>, (r) => `${r.factors.planet}|${r.factors.house}`);

/** A planet's Mahadasha read by the house (1–12) the planet sits in. */
export function mahadashaByHouse(planet: GrahaCode, house: number): Reading<'mahadasha_by_house'> | null {
  return isGraha(planet) && isIndex(house, 12) ? find(`${planet}|${house}`) : null;
}
