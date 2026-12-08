// The phone declutter of the chart page (step 0.7.5.1, design spec §6.13, D-244): which rows stay in
// view while a list is folded, and the words on the fold buttons. Pure; tested in declutter.test.ts.
// Folding is for phones (< 640 px) only: the components mark folded items with `max-sm:hidden`, so
// tablets and desktop always show everything.

import { fill } from "./chart-format";
import type { GrahaCode } from "./list-context";
import type { Messages } from "./i18n";

/** A Mahadasha row's status (lib/period-view.ts). */
export type RowStatus = "beforeBirth" | "done" | "now" | "next" | "later";

/**
 * The Dasha rows shown while folded: the current Mahadasha and the next one. With no current one
 * (before birth, or after the last), the next two; when every period is over, the last two.
 * Returns the indexes in their usual order.
 */
export function foldedDashaRows(statuses: readonly RowStatus[]): number[] {
  const now = statuses.indexOf("now");
  if (now >= 0) return now + 1 < statuses.length ? [now, now + 1] : [now];
  const upcoming = statuses.findIndex((s) => s === "next" || s === "later");
  if (upcoming >= 0) return [upcoming, upcoming + 1].filter((i) => i < statuses.length);
  return [statuses.length - 2, statuses.length - 1].filter((i) => i >= 0);
}

/** "Show all 9 periods (2 done, 5 later)": the hidden rows counted; a part that is 0 is left out. */
export function dashaFoldLabel(statuses: readonly RowStatus[], t: Messages["chartPage"]["dashas"]): string {
  const shown = new Set(foldedDashaRows(statuses));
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
