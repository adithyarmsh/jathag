import data from '../../data/en/planet_in_sign.json' with { type: 'json' };
import { indexBy, isGraha, isIndex } from '../keys.ts';
import type { GrahaCode, Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'planet_in_sign'>, (r) => `${r.factors.planet}|${r.factors.sign}`);

/** A planet's reading for the sign it sits in (sign 1–12). */
export function planetInSign(planet: GrahaCode, sign: number): Reading<'planet_in_sign'> | null {
  return isGraha(planet) && isIndex(sign, 12) ? find(`${planet}|${sign}`) : null;
}
