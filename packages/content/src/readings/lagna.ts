import data from '../../data/en/lagna.json' with { type: 'json' };
import { indexBy, isIndex } from '../keys.ts';
import type { Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'lagna'>, (r) => `${r.factors.sign}`);

/** The Lagna reading for a rising sign (1 Aries … 12 Pisces). */
export function lagna(sign: number): Reading<'lagna'> | null {
  return isIndex(sign, 12) ? find(`${sign}`) : null;
}
