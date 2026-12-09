import data from '../../data/en/mahadasha.json' with { type: 'json' };
import { indexBy, isGraha } from '../keys.ts';
import type { GrahaCode, Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'mahadasha'>, (r) => r.factors.planet);

/** The general reading for a planet's Mahadasha. */
export function mahadasha(planet: GrahaCode): Reading<'mahadasha'> | null {
  return isGraha(planet) ? find(planet) : null;
}
