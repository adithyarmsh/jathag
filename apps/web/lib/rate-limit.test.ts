// Abuse limits (step 0.8.6, D-281, NFR-SEC-02). Vercel's Firewall answers 429 after 300 /api/ requests
// in 10 minutes from one address; the site then shows "Too many requests. Please wait a few minutes and
// try again." wherever that request's error would show, and never reads the 429's body (it is Vercel's,
// not our JSON). /api/chart/range is switched off (404) until 0.8.1.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import en from '../messages/en.json';
import {
  chartAnswerProblem,
  chartPageMessage,
  isRateLimited,
  readChartAnswer,
  readSearchAnswer,
  type ChartAnswer,
} from './api-errors';

const WORDS = 'Too many requests. Please wait a few minutes and try again.';
const WEB = join(import.meta.dirname, '..');
const src = (file: string) => readFileSync(join(WEB, file), 'utf8');

/** A Response whose body must never be read: reading it fails the test. */
function untouched429() {
  const res = new Response('<html>Vercel says slow down</html>', { status: 429, headers: { 'Content-Type': 'text/html' } });
  const json = vi.spyOn(res, 'json');
  const text = vi.spyOn(res, 'text');
  return { res, read: () => json.mock.calls.length + text.mock.calls.length };
}
const jsonRes = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const notChart = (a: ChartAnswer) => {
  if (a.kind === 'chart') throw new Error('expected no chart');
  return a;
};

afterEach(() => vi.unstubAllGlobals());

describe('the words (en.json errors.RATE_LIMITED)', () => {
  it('are exactly as decided', () => {
    expect(en.errors.RATE_LIMITED).toBe(WORDS);
  });
  it('only 429 counts', () => {
    expect(isRateLimited({ status: 429 })).toBe(true);
    for (const status of [200, 400, 404, 413, 500, 503]) expect(isRateLimited({ status })).toBe(false);
  });
});

describe('birth form and chart page (POST /api/chart)', () => {
  it('a 429 shows the words and its body is never read', async () => {
    const { res, read } = untouched429();
    const answer = notChart(await readChartAnswer(res));
    expect(answer).toEqual({ kind: 'rateLimited' });
    expect(read()).toBe(0);
    // Birth form: under the button (the form-wide error spot), like "Something went wrong".
    expect(chartAnswerProblem(answer, en.errors)).toEqual({ field: 'form', code: 'RATE_LIMITED', message: WORDS });
    // Chart page: in the error box's title, where the API's error words show.
    expect(chartPageMessage(answer, en.errors)).toBe(WORDS);
  });
  it('other errors are unchanged', async () => {
    const bad = notChart(await readChartAnswer(jsonRes(400, { error: { code: 'INVALID_DATE' } })));
    expect(chartAnswerProblem(bad, en.errors)).toEqual({ field: 'date', code: 'INVALID_DATE', message: en.errors.INVALID_DATE });
    expect(chartPageMessage(bad, en.errors)).toBe(en.errors.INVALID_DATE);
    const crash = notChart(await readChartAnswer(new Response('oops', { status: 500 })));
    expect(chartAnswerProblem(crash, en.errors).message).toBe(en.errors.unknown);
    expect(chartPageMessage(crash, en.errors)).toBeNull(); // the "couldn't reach" box, as before
  });
  it('a chart is still a chart', async () => {
    expect(await readChartAnswer(jsonRes(200, { chart: { x: 1 } }))).toEqual({ kind: 'chart', data: { chart: { x: 1 } } });
  });
  it('both callers use the shared reader and no longer parse the body themselves', () => {
    for (const file of ['app/birth-form.tsx', 'app/chart-page.tsx']) {
      const s = src(file);
      expect(s, file).toContain('await readChartAnswer(res)');
      expect(s, file).not.toContain('res.json(');
    }
    expect(src('app/birth-form.tsx')).toContain('chartAnswerProblem(answer, t.errors)');
    expect(src('app/chart-page.tsx')).toContain('chartPageMessage(answer, t.errors)');
  });
});

describe('place search (POST /api/places/search)', () => {
  it('a 429 is told apart from a failed search and its body is never read', async () => {
    const { res, read } = untouched429();
    expect(await readSearchAnswer(res)).toEqual({ kind: 'rateLimited' });
    expect(read()).toBe(0);
  });
  it('other failures still throw (→ "Place search isn\'t working just now…"), results still arrive', async () => {
    await expect(readSearchAnswer(new Response('x', { status: 500 }))).rejects.toThrow();
    expect(await readSearchAnswer(jsonRes(200, { results: [{ id: 1 }] }))).toEqual({ kind: 'results', results: [{ id: 1 }] });
  });
  it('shows the words in place of the search error, in the same visible status line', () => {
    const s = src('app/place-search.tsx');
    expect(s).toContain('await readSearchAnswer<PlaceSearchResult>(res)');
    expect(s).toMatch(/status === "error"\s*\?\s*searchError\s*:\s*status === "rateLimited"\s*\?\s*rateLimitedError/);
    expect(s).toContain('const visibleStatus = status === "searching" || status === "error" || status === "rateLimited";');
    expect(src('app/birth-form.tsx')).toContain('rateLimitedError={t.errors.RATE_LIMITED}');
  });
});

describe('typed-coordinates place name (POST /api/places/nearest)', () => {
  it('a 429 stays silent like any failure (D-144 item 3), body never read, tried again next time', async () => {
    const { lookupNearest } = await import('../components/nearest-place');
    const made: Array<ReturnType<typeof untouched429>> = [];
    const fetchMock = vi.fn(async () => {
      const u = untouched429();
      made.push(u);
      return u.res;
    });
    vi.stubGlobal('fetch', fetchMock);
    expect(await lookupNearest(12.5, 77.5)).toBeUndefined(); // undefined = failed, nothing shown
    expect(await lookupNearest(12.5, 77.5)).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2); // not kept as an answer
    expect(made.map((u) => u.read())).toEqual([0, 0]);
    expect(src('components/nearest-place.ts')).toContain('if (isRateLimited(res) || !res.ok) return undefined;');
  });
});

describe('/api/chart/range is switched off until 0.8.1', () => {
  it('answers 404, no-store, for every request', async () => {
    const route = await import('../app/api/chart/range/route');
    for (const res of [route.POST(), route.GET()]) {
      expect(res.status).toBe(404);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
    }
  });
  it('does no work: no engine, no API package, no ephemeris; no files copied into its function', () => {
    const code = src('app/api/chart/range/route.ts').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/import|require\(|sweph|ephemeris|handleRangeRequest/i);
    const config = src('next.config.ts').replace(/^\s*\/\/.*$/gm, '');
    expect(config).not.toContain('/api/chart/range');
  });
});
