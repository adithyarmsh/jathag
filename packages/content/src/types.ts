// Types of the generated content files (data/en/*.json). Type-only imports from the engine: the IDs are
// the engine's own (planet codes, signs 1–12, nakshatras 1–27, houses 1–12), but nothing here runs engine code.

import type { DignityCode, GrahaCode, PlanetCode, SadeSatiPhase } from '@jathag/engine';

export type { DignityCode, GrahaCode, PlanetCode, SadeSatiPhase };

/** full 60–90 words · short 35–55 · one_liner up to 25 (no nutshell). Style guide §3. */
export type ReadingLength = 'full' | 'short' | 'one_liner';

/** The dignity a strong-or-weak reading is written for. OS covers the engine's MT and OS (D-245). */
export type ReadingDignity = 'EX' | 'DB' | 'OS';

/** Each category's factors, exactly as in the export. */
export interface ReadingFactors {
  lagna: { sign: number };
  planet_in_sign: { planet: GrahaCode; sign: number };
  planet_in_house: { planet: GrahaCode; house: number };
  house_lord_in_house: { lordOf: number; sitsIn: number };
  birth_star: { nakshatra: number };
  mahadasha: { planet: GrahaCode };
  mahadasha_by_house: { planet: GrahaCode; house: number };
  antardasha: { mahadasha: GrahaCode; antardasha: GrahaCode };
  transit_from_moon: { planet: GrahaCode; houseFromMoon: number };
  sade_sati: { phase: SadeSatiPhase; saturnFromMoon: number };
  strong_or_weak: { planet: PlanetCode; dignity: ReadingDignity; signs: number[] };
  two_together: { planets: [GrahaCode, GrahaCode] };
}

export type ReadingCategory = keyof ReadingFactors;

export interface Reading<C extends ReadingCategory = ReadingCategory> {
  id: string;
  category: C;
  factors: ReadingFactors[C];
  title: string;
  body: string;
  /** "In a nutshell" line; null on one-liners. */
  nutshell: string | null;
  length: ReadingLength;
}

/** One generated category file. */
export interface ReadingFile<C extends ReadingCategory = ReadingCategory> {
  notice: string;
  generated: string;
  language: string;
  version: string;
  category: C;
  count: number;
  readings: Reading<C>[];
}

/** An "i" pop-up text, the same shape as the live ones in en.json (chartPage.chart.info). */
export interface TermText {
  label: string;
  title: string;
  body: string;
  more: string;
}

export type TermId = 'mahadasha' | 'antardasha' | 'sade_sati' | 'rahu' | 'ketu';
