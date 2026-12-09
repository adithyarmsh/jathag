import data from '../data/en/on-screen.json' with { type: 'json' };
import type { TermId, TermText } from './types.ts';

const TEXTS = data.texts as Record<`term_${TermId}`, TermText> & { reminder_line: { body: string } };
const TERM_IDS: readonly string[] = ['mahadasha', 'antardasha', 'sade_sati', 'rahu', 'ketu'];

/** The "i" pop-up text for a term (label, title, body, more), or null for an unknown term. */
export function term(id: TermId): TermText | null {
  return TERM_IDS.includes(id) ? TEXTS[`term_${id}`] : null;
}

/** The whole-chart line shown once above each group of readings (style guide §7, D-243). */
export function reminderLine(): string {
  return TEXTS.reminder_line.body;
}
