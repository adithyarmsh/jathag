// The last chart result of this tab, kept only in the page's memory (a module variable: nothing is stored,
// nothing is sent), so moving between /chart and the planet pages never asks the calculator again
// (step 0.5.3, D-151 item 2). A refresh or a new tab empties it; the page then calculates from the saved
// profile exactly as before. Also remembers that a planet page was opened FROM the chart page of the same
// birth in this tab, so its back link can step back in the history (and the chart page comes back at
// the place it was left).
//
// A kept result is used for at most KEEP_MS (the "Right now" date and the transits are as of the moment
// of calculation), and only for exactly the same birth inputs.

import type { ChartResponse } from "@jathag/api";
import type { BirthInputs } from "./profiles";

export const KEEP_MS = 30 * 60_000;

type Source = { kind: "sample" } | { kind: "profile"; id: string };

/** "sample" or "profile:<id>": which birth a page shows. */
export const sourceKey = (s: Source) => (s.kind === "sample" ? "sample" : `profile:${s.id}`);

interface Kept {
  key: string;
  birth: string;
  result: ChartResponse;
  at: number;
}

let kept: Kept | null = null;
let leftChart: string | null = null;

export function keepChart(key: string, birth: BirthInputs, result: ChartResponse, now = Date.now()) {
  kept = { key, birth: JSON.stringify(birth), result, at: now };
}

/** The kept result for this birth, if it is the same birth and fresh enough; else null. */
export function recallChart(key: string, birth: BirthInputs, now = Date.now()): ChartResponse | null {
  if (!kept || kept.key !== key || kept.birth !== JSON.stringify(birth)) return null;
  if (now - kept.at > KEEP_MS || now < kept.at) return null;
  return kept.result;
}

/** The chart page of `key` opened a planet page (a link click in this tab). */
export function noteLeftChart(key: string) {
  leftChart = key;
}

/** True when this tab came to the planet pages from the chart page of the same birth. */
export function cameFromChart(key: string): boolean {
  return leftChart === key;
}

/** Tests only. */
export function forgetChart() {
  kept = null;
  leftChart = null;
}
