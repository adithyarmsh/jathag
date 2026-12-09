import data from '../../data/en/transit_from_moon.json' with { type: 'json' };
import { indexBy, isGraha, isIndex } from '../keys.ts';
import type { GrahaCode, Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'transit_from_moon'>, (r) => `${r.factors.planet}|${r.factors.houseFromMoon}`);

/** The one-liner for a planet passing the given house (1–12) counted from the natal Moon sign. */
export function transitFromMoon(planet: GrahaCode, houseFromMoon: number): Reading<'transit_from_moon'> | null {
  return isGraha(planet) && isIndex(houseFromMoon, 12) ? find(`${planet}|${houseFromMoon}`) : null;
}
