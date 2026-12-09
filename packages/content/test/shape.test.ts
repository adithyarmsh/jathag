// D. Shape (style guide §3, D-220, D-233): word counts by length; a nutshell of up to 20 words on full and
// short readings and none on one-liners; no empty text; no repeated body.

import { describe, expect, it } from 'vitest';
import { allReadings } from './data.ts';

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const LIMITS = { full: [60, 90], short: [35, 55], one_liner: [1, 25] } as const;

describe('reading shape', () => {
  const readings = allReadings();

  it.each(Object.entries(LIMITS))('%s readings are within their word count', (length, [min, max]) => {
    const list = readings.filter((r) => r.length === length);
    expect(list.length).toBeGreaterThan(0);
    for (const r of list) {
      const n = words(r.body);
      expect(n >= min && n <= max, `${r.id}: ${n} words`).toBe(true);
    }
  });

  it('full and short readings have a nutshell of up to 20 words; one-liners have none', () => {
    for (const r of readings) {
      if (r.length === 'one_liner') expect(r.nutshell, r.id).toBeNull();
      else {
        expect(r.nutshell?.trim(), r.id).toBeTruthy();
        expect(words(r.nutshell!), r.id).toBeLessThanOrEqual(20);
      }
    }
  });

  it('no empty text, no stray spaces', () => {
    for (const r of readings)
      for (const text of [r.id, r.title, r.body]) {
        expect(text.trim(), r.id).not.toBe('');
        expect(text, r.id).toBe(text.trim());
      }
  });

  it('no two readings share a body, and no id repeats', () => {
    expect(new Set(readings.map((r) => r.body)).size).toBe(readings.length);
    expect(new Set(readings.map((r) => r.id)).size).toBe(readings.length);
  });
});
