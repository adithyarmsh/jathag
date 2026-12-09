import data from '../../data/en/planet_in_house.json' with { type: 'json' };
import { indexBy, isGraha, isIndex } from '../keys.ts';
import type { GrahaCode, Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'planet_in_house'>, (r) => `${r.factors.planet}|${r.factors.house}`);

/** A planet's reading for the house it sits in (house 1–12, counted from the Lagna). */
export function planetInHouse(planet: GrahaCode, house: number): Reading<'planet_in_house'> | null {
  return isGraha(planet) && isIndex(house, 12) ? find(`${planet}|${house}`) : null;
}
