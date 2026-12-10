// Shared by the page-count tests (page-count-*.test.ts; split in three so they run side by side): the
// PDF's page count (step 0.8.4.2, D-266, FR-DL-06). The number the pop-up shows is EXACT: for every
// reference birth and many tick combinations, the counter (components/pdf-maker.ts `countPages`, the same
// code the pop-up runs) gives the same number as the page objects in the real PDF file `makePdf` makes.
// Fonts are served from public/ by a stand-in fetch (lib/pdf/test-env.ts).
import { expect, it } from "vitest";
import en from "../../messages/en.json";
import { countPages, makePdf, type EngineInput } from "../../components/pdf-maker";
import type { ChartOwner } from "../chart-page";
import type { SecondKind } from "../drawn-chart";
import type { Messages } from "../i18n";
import { ALL_HOUSES, ALL_MAHAS, initialChoices, type PdfChoices } from "./choices";
import { pdfPageCount } from "./writer";
import { BIRTHS, birthInputsOf, responseOf, seeded } from "./test-env";

const t = en as unknown as Messages;
const SIMPLE = ["words", "sadeSati", "transits", "panchanga", "positions"] as const;
const SECONDS: SecondKind[] = ["d9", "d10", "transits", "d2", "d60"];

const none = (base: PdfChoices): PdfChoices => ({ on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, houses: [], dashas: base.dashas.slice(0, 0) });
const everything = (): PdfChoices => ({ on: { words: true, sadeSati: true, transits: true, panchanga: true, positions: true }, houses: [...ALL_HOUSES], dashas: [...ALL_MAHAS] });

export function combos(seed: number, base: PdfChoices): PdfChoices[] {
  const out: PdfChoices[] = [none(base), everything()];
  for (const k of SIMPLE) out.push({ ...none(base), on: { ...none(base).on, [k]: true } });
  out.push({ ...none(base), houses: [...ALL_HOUSES] }, { ...none(base), dashas: [...ALL_MAHAS] });
  const rnd = seeded(seed);
  for (let i = 0; i < 30; i++) {
    const on = Object.fromEntries(SIMPLE.map((k) => [k, rnd() < 0.5])) as PdfChoices["on"];
    out.push({ on, houses: ALL_HOUSES.filter(() => rnd() < 0.35), dashas: ALL_MAHAS.filter(() => rnd() < 0.3) });
  }
  return out;
}

export async function check(input: EngineInput): Promise<number> {
  const counted = await countPages(input);
  const made = await makePdf(input);
  const bytes = new Uint8Array(await made.blob.arrayBuffer());
  expect(pdfPageCount(bytes), JSON.stringify(input.choices)).toBe(counted);
  expect(made.pages).toBe(counted);
  return counted;
}


/** One test per reference birth in [from, to): every combination of `combos`, counted and made. */
export function birthTests(from: number, to: number) {
  it.each(BIRTHS.slice(from, to).map((b, k) => [b.id, from + k] as const))("%s: always-included part, each section alone, everything, 30 random combinations", async (_id, i) => {
    const b = BIRTHS[i]!;
    const result = responseOf(b);
    const birth = birthInputsOf(b);
    const owner: ChartOwner = { kind: "named", name: `Test ${b.id}` };
    const counts: number[] = [];
    for (const [k, choices] of combos(1000 + i, initialChoices(result)).entries()) {
      counts.push(await check({ result, birth, owner, second: SECONDS[k % SECONDS.length]!, style: k % 2 ? "north" : "south", t, choices }));
    }
    // The always-included part is the cover and the last page; everything is the longest.
    expect(counts[0]).toBe(2);
    expect(Math.max(...counts)).toBe(counts[1]);
  }, 120_000);
}

export { everything, t };
