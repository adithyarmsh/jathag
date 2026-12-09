// E. Freshness: the committed files in data/en/ equal a fresh build from docs/content/ (so a changed export
// without `pnpm content:build` fails CI), carry the notice, language and version, and hold no internal field.
// Also: the build refuses bad input loudly and gives the same bytes twice.

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildFiles, buildFromRepo, CATEGORIES, KEPT_FIELDS, ON_SCREEN_SOURCE, READINGS_SOURCE } from '../scripts/build.mjs';
import { ROOT, dataFileNames, readDataText } from './data.ts';

const INTERNAL = ['basis', 'sensitive', 'sensitiveTopics', 'status', 'state', 'where', 'item'];
const readingsText = readFileSync(`${ROOT}${READINGS_SOURCE}`, 'utf8');
const onScreenText = readFileSync(`${ROOT}${ON_SCREEN_SOURCE}`, 'utf8');

describe('generated data is fresh', () => {
  const fresh = buildFromRepo();

  it('the committed files are exactly a fresh build (13 files)', () => {
    expect(dataFileNames()).toEqual(Object.keys(fresh).sort());
    expect(dataFileNames()).toEqual([...CATEGORIES.map((c: string) => `${c}.json`), 'on-screen.json'].sort());
    for (const name of dataFileNames()) expect(readDataText(name), name).toBe(fresh[name]);
  });

  it('the same input gives byte-identical output', () => {
    expect(buildFiles(readingsText, onScreenText)).toEqual(fresh);
  });

  it('every file carries the notice, language and version', () => {
    for (const name of dataFileNames()) {
      const f = JSON.parse(readDataText(name));
      expect(f.notice.startsWith('© Jathag. All rights reserved.'), name).toBe(true);
      expect(f.notice).toBe(JSON.parse(readingsText).notice);
      expect(f.language).toBe('en');
      expect(f.version).toBe('1');
    }
  });

  it('no internal field is in any output file', () => {
    for (const name of dataFileNames()) {
      const text = readDataText(name);
      for (const key of INTERNAL) expect(text, `${name} has "${key}"`).not.toContain(`"${key}":`);
      const f = JSON.parse(text);
      for (const r of f.readings ?? []) expect(Object.keys(r)).toEqual(KEPT_FIELDS);
    }
  });

  it('the texts are copied unchanged from the export', () => {
    const exported = new Map(JSON.parse(readingsText).readings.map((r: Record<string, unknown>) => [r.id, r]));
    let n = 0;
    for (const name of dataFileNames().filter((x) => x !== 'on-screen.json'))
      for (const r of JSON.parse(readDataText(name)).readings) {
        for (const f of KEPT_FIELDS) expect(r[f]).toEqual((exported.get(r.id) as Record<string, unknown>)[f]);
        n++;
      }
    expect(n).toBe(764);
  });
});

describe('the build fails loudly on bad data', () => {
  const edit = (change: (exp: { readings: Record<string, unknown>[] }) => void) => {
    const exp = JSON.parse(readingsText);
    change(exp);
    return () => buildFiles(JSON.stringify(exp), onScreenText);
  };

  it('a reading that is not approved', () => {
    expect(edit((e) => (e.readings[5].status = 'draft'))).toThrow(/not "approved"/);
  });
  it('an id that repeats', () => {
    expect(edit((e) => (e.readings[5].id = e.readings[4].id))).toThrow(/repeats/);
  });
  it('an unknown category', () => {
    expect(edit((e) => (e.readings[5].category = 'yoga'))).toThrow(/unknown category/);
  });
  it('a notice without the copyright line', () => {
    expect(edit((e) => ((e as unknown as { notice: string }).notice = 'AGPL'))).toThrow(/notice/);
  });
  it('an on-screen text that is not approved', () => {
    const s = JSON.parse(onScreenText);
    s.items[0].state = 'draft';
    expect(() => buildFiles(readingsText, JSON.stringify(s))).toThrow(/not "approved"/);
  });
});
