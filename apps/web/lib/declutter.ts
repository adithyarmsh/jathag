// The phone declutter of the chart page (step 0.7.5.1, design spec §6.13, D-244): which rows stay in
// view while a list is folded, and the words on the fold buttons. Pure; tested in declutter.test.ts.
// Folding is for phones (< 640 px) only: the components mark folded items with `max-sm:hidden`, so
// tablets and desktop always show everything. Except the Dasha periods: folded on every screen size since
// 0.9.7a.1 (D-300), with one set of rows for phones and one for wider screens.

import { fill } from "./chart-format";
import type { GrahaCode } from "./list-context";
import type { Messages } from "./i18n";

/** A Mahadasha row's status (lib/period-view.ts). */
export type RowStatus = "beforeBirth" | "done" | "now" | "next" | "later";

/** Which screens a fold is for: phones (< 640 px) or tablets and desktop (≥ 640 px). */
export type FoldSize = "phone" | "wide";

/**
 * The Dasha rows shown while folded (0.9.7a.1, D-300, spec §6.5; FR-TM-01), as indexes in their usual order:
 * - phones: the current Mahadasha and the next two;
 * - tablets and desktop: the latest finished Mahadasha (at most one; "done", not one that ended before
 *   birth) and the three after it, or, when none is finished, the current one and the next three;
 * - no running Mahadasha (before birth, or more than 120 years after it): the first three / four rows.
 * Near the end of the cycle the list simply stops at the last period.
 */
export function foldedDashaRows(statuses: readonly RowStatus[], size: FoldSize): number[] {
  const count = size === "phone" ? 3 : 4;
  const now = statuses.indexOf("now");
  let start = 0;
  if (now >= 0) start = size === "wide" && now > 0 && statuses[now - 1] === "done" ? now - 1 : now;
  return Array.from({ length: count }, (_, k) => start + k).filter((i) => i < statuses.length);
}

/** "Show all 9 periods (2 done, 5 later)": the rows hidden at that size counted; a part that is 0 is left out. */
export function dashaFoldLabel(statuses: readonly RowStatus[], t: Messages["chartPage"]["dashas"], size: FoldSize): string {
  const shown = new Set(foldedDashaRows(statuses, size));
  const hidden = statuses.filter((_, i) => !shown.has(i));
  const done = hidden.filter((s) => s === "done" || s === "beforeBirth").length;
  const later = hidden.length - done;
  const parts = [done ? fill(t.partDone, { n: done }) : null, later ? fill(t.partLater, { n: later }) : null].filter((p): p is string => p !== null);
  return fill(t.showAll, { count: statuses.length, parts: parts.join(t.partJoiner) });
}

/** "All 5 Sade Sati periods, birth to 120 years", or for one: "The Sade Sati period, birth to 120 years". */
export function sadeSatiFoldLabel(count: number, t: Messages["chartPage"]["sadeSati"]): string {
  return count === 1 ? t.showAllOne : fill(t.showAll, { count });
}

/** The four slow planets, shown first in "Planets today" on phones (Saturn, Jupiter, Rahu, Ketu). */
export const SLOW_PLANETS: readonly GrahaCode[] = ["Sa", "Ju", "Ra", "Ke"];

/** Phones: the slow four first (in SLOW_PLANETS order), then the others in their usual order. */
export function slowFirst<T extends { code: GrahaCode }>(rows: readonly T[]): T[] {
  const slow = SLOW_PLANETS.map((c) => rows.find((r) => r.code === c)).filter((r): r is T => r !== undefined);
  return [...slow, ...rows.filter((r) => !SLOW_PLANETS.includes(r.code))];
}

/** "Next sign changes · 3"; with none to show, just the title. */
export function nextChangesLabel(count: number, t: Messages["chartPage"]["transits"]): string {
  return count > 0 ? fill(t.nextOpener, { count }) : t.nextTitle;
}
