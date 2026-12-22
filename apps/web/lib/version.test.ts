// Footer version (D-094 item 8).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import { STEP, versionLabel } from './version.ts';

describe('footer version', () => {
  it('"v<step> · <short commit>" on Vercel', () => {
    expect(versionLabel('0.2.15', '7e5a8dc0123456789abcdef', en.footer)).toBe('v0.2.15 · 7e5a8dc');
  });
  it('only the step locally (no commit)', () => {
    expect(versionLabel('0.2.15', undefined, en.footer)).toBe('v0.2.15');
    expect(versionLabel('0.2.15', '', en.footer)).toBe('v0.2.15');
  });
  it('STEP is a roadmap step ID that exists in docs/roadmap.md', () => {
    expect(STEP).toMatch(/^\d+\.\d+\.\d+(\.\d+){0,2}(\.[A-Z]|\.?[a-z]\d*(\.\d+)?(\.[A-Z])?)?$/); // e.g. 0.3.2, an inserted step like 0.3.2.1 or 0.6.3.3.1, a polish step like 0.6.1.1.A, a split step like 0.8.7a, its follow-up like 0.9.7a.1 (D-300) or that one's polish 0.9.7a.1.A (D-301), a numbered split part like 0.9.7a2.1 (D-305), a split part after a dot like 1.0.1.a (D-314)
    const roadmap = readFileSync(join(import.meta.dirname, '../../../docs/roadmap.md'), 'utf8');
    expect(roadmap).toContain(`| ${STEP} |`);
  });
});
