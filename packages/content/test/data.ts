// Test helper: reads the generated files in data/en/ straight from disk.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Reading, ReadingFile } from '../src/types.ts';

export const DATA_DIR = fileURLToPath(new URL('../data/en/', import.meta.url));
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export const dataFileNames = () => readdirSync(DATA_DIR).filter((n) => n.endsWith('.json')).sort();
export const readDataText = (name: string) => readFileSync(`${DATA_DIR}${name}`, 'utf8');

/** Every reading in every category file. */
export function allReadings(): Reading[] {
  return dataFileNames()
    .filter((n) => n !== 'on-screen.json')
    .flatMap((n) => (JSON.parse(readDataText(n)) as ReadingFile).readings);
}

/** English sign names, test-only (the package itself holds no names). */
export const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
