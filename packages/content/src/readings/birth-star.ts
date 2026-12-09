import data from '../../data/en/birth_star.json' with { type: 'json' };
import { indexBy, isIndex } from '../keys.ts';
import type { Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'birth_star'>, (r) => `${r.factors.nakshatra}`);

/** The birth-star reading for the Moon's nakshatra (1 Ashwini … 27 Revati). */
export function birthStar(nakshatra: number): Reading<'birth_star'> | null {
  return isIndex(nakshatra, 27) ? find(`${nakshatra}`) : null;
}
