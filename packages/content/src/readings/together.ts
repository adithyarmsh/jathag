import data from '../../data/en/two_together.json' with { type: 'json' };
import { grahaOrder, indexBy, isGraha } from '../keys.ts';
import type { GrahaCode, Reading, ReadingFile } from '../types.ts';

const find = indexBy(data as ReadingFile<'two_together'>, (r) => {
  const [a, b] = [...r.factors.planets].sort((x, y) => grahaOrder(x) - grahaOrder(y));
  return `${a}|${b}`;
});

/** The reading for two planets sitting together, in either order. The same planet twice, and Rahu with Ketu, → null. */
export function together(planetA: GrahaCode, planetB: GrahaCode): Reading<'two_together'> | null {
  if (!isGraha(planetA) || !isGraha(planetB) || planetA === planetB) return null;
  const [a, b] = [planetA, planetB].sort((x, y) => grahaOrder(x) - grahaOrder(y));
  return find(`${a}|${b}`);
}
