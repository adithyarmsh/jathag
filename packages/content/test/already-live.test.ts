// F. Already live: the export's Lagna and birth-star pop-up texts and the wellness line still match
// apps/web/messages/en.json word for word (they stay there and are not copied into the package, D-243).

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ON_SCREEN_SOURCE } from '../scripts/build.mjs';
import { ROOT } from './data.ts';

const en = JSON.parse(readFileSync(`${ROOT}apps/web/messages/en.json`, 'utf8'));
const items: Record<string, { label: string | null; title: string | null; body: string; more: string | null }> = Object.fromEntries(
  JSON.parse(readFileSync(`${ROOT}${ON_SCREEN_SOURCE}`, 'utf8')).items.map((i: { id: string }) => [i.id, i]),
);
const popup = (id: string) => {
  const { label, title, body, more } = items[id];
  return { label, title, body, more };
};

describe('already-live texts match the site', () => {
  it('Lagna pop-up', () => expect(popup('term_lagna')).toEqual(en.chartPage.chart.info.lagna));
  it('birth star pop-up', () => expect(popup('term_nakshatra')).toEqual(en.chartPage.chart.info.star));
  it('wellness line (house card and period card)', () => {
    expect(items.wellness_line.body).toBe(en.houseCard.healthNote);
    expect(items.wellness_line.body).toBe(en.periodCard.healthNote);
  });
});
