// The last chart result of this tab, kept only in the page's memory (a module variable: nothing is stored,
// nothing is sent), so showing /chart again in this tab (e.g. back from "Your charts") never asks the
// calculator again (step 0.5.3, D-151 item 2; kept in 0.5.5 for /chart alone, the planet pages are gone).
// A refresh or a new tab empties it; the page then calculates from the saved profile exactly as before.
//
// A kept result is used for at most KEEP_MS (the "Right now" date and the transits are as of the moment
// of calculation), and only for exactly the same birth inputs.

import type { ChartResponse } from "@jathag/api";
import type { BirthInputs } from "./profiles";

export const KEEP_MS = 30 * 60_000;

type Source = { kind: "sample" } | { kind: "profile"; id: string } | { kind: "shared"; code: string };

/** "sample" or "profile:<id>": which birth a page shows. */
export const sourceKey = (s: Source) => (s.kind === "sample" ? "sample" : s.kind === "shared" ? `shared:${s.code}` : `profile:${s.id}`);

interface Kept {
  key: string;
  birth: string;
  result: ChartResponse;
  at: number;
}

let kept: Kept | null = null;

export function keepChart(key: string, birth: BirthInputs, result: ChartResponse, now = Date.now()) {
  kept = { key, birth: JSON.stringify(birth), result, at: now };
}

/** The kept result for this birth, if it is the same birth and fresh enough; else null. */
export function recallChart(key: string, birth: BirthInputs, now = Date.now()): ChartResponse | null {
  if (!kept || kept.key !== key || kept.birth !== JSON.stringify(birth)) return null;
  if (now - kept.at > KEEP_MS || now < kept.at) return null;
  return kept.result;
}

/** Tests only. */
export function forgetChart() {
  kept = null;
}
