// Input checks and the one-reading-per-key index shared by the lookups. Out-of-range or wrongly typed
// input gives null, never a different reading.

import type { Reading, ReadingCategory, ReadingFile } from './types.ts';

const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const;

/** A whole number from 1 to max (signs and houses 12, nakshatras 27). */
export const isIndex = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= max;

/** One of the nine planet codes. */
export const isGraha = (p: unknown): p is (typeof GRAHAS)[number] => typeof p === 'string' && (GRAHAS as readonly string[]).includes(p);

/** Position in the engine's planet order (Su … Ke), for order-free pairs. */
export const grahaOrder = (p: (typeof GRAHAS)[number]) => GRAHAS.indexOf(p);

/** Builds a lookup from a key to the one reading for it. Throws if two readings share a key. */
export function indexBy<C extends ReadingCategory>(file: ReadingFile<C>, keyOf: (r: Reading<C>) => string) {
  const map = new Map<string, Reading<C>>();
  for (const r of file.readings) {
    const key = keyOf(r);
    if (map.has(key)) throw new Error(`@jathag/content: two ${file.category} readings for ${key}`);
    map.set(key, r);
  }
  return (key: string): Reading<C> | null => map.get(key) ?? null;
}
