import data from '../../data/en/strong_or_weak.json' with { type: 'json' };
import { indexBy, isGraha } from '../keys.ts';
import type { DignityCode, GrahaCode, Reading, ReadingDignity, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'strong_or_weak'>, (r) => `${r.factors.planet}|${r.factors.dignity}`);

/** The engine's dignity code → the reading written for it. Moolatrikona shows the own-sign reading (D-245). */
const READING_FOR: Partial<Record<DignityCode, ReadingDignity>> = { EX: 'EX', DB: 'DB', MT: 'OS', OS: 'OS' };

/**
 * The strong-or-weak reading for a planet with the engine's dignity code. Friend's, neutral and enemy's
 * signs, null, and Rahu and Ketu (no dignity, D-076) have none.
 */
export function strongOrWeak(planet: GrahaCode, dignity: DignityCode | null): Reading<'strong_or_weak'> | null {
  if (!isGraha(planet) || dignity === null || !Object.hasOwn(READING_FOR, dignity)) return null;
  const code = READING_FOR[dignity];
  return code ? find(`${planet}|${code}`) : null;
}
