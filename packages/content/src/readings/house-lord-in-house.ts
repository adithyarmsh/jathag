import data from '../../data/en/house_lord_in_house.json' with { type: 'json' };
import { indexBy, isIndex } from '../keys.ts';
import type { Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'house_lord_in_house'>, (r) => `${r.factors.lordOf}|${r.factors.sitsIn}`);

/** The reading for the lord of house `lordOf` sitting in house `sitsIn` (both 1–12). */
export function houseLordInHouse(lordOf: number, sitsIn: number): Reading<'house_lord_in_house'> | null {
  return isIndex(lordOf, 12) && isIndex(sitsIn, 12) ? find(`${lordOf}|${sitsIn}`) : null;
}
