import data from '../../data/en/antardasha.json' with { type: 'json' };
import { indexBy, isGraha } from '../keys.ts';
import type { GrahaCode, Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'antardasha'>, (r) => `${r.factors.mahadasha}|${r.factors.antardasha}`);

/** The one-liner for an Antardasha inside a Mahadasha (order matters: main period first). */
export function antardasha(mahadashaLord: GrahaCode, antardashaLord: GrahaCode): Reading<'antardasha'> | null {
  return isGraha(mahadashaLord) && isGraha(antardashaLord) ? find(`${mahadashaLord}|${antardashaLord}`) : null;
}
