import data from '../../data/en/sade_sati.json' with { type: 'json' };
import { indexBy } from '../keys.ts';
import type { Reading, ReadingFile, SadeSatiPhase } from '../types.ts';

const find = indexBy(data as ReadingFile<'sade_sati'>, (r) => r.factors.phase);
const PHASES: readonly string[] = ['rising', 'peak', 'setting'];

/** The reading for a Sade Sati phase, as the engine names them (rising, peak, setting). */
export function sadeSati(phase: SadeSatiPhase): Reading<'sade_sati'> | null {
  return PHASES.includes(phase) ? find(phase) : null;
}
