// The chart page as tabs on phones (step 0.9.7b.2, D-309, D-310, FR-UI-19, design spec §6.14). Pure rules,
// tested in lib/phone-tabs.test.ts; the page side is app/chart-page.tsx (PhoneTabs state, the "Next"
// button) and app/contents-panel.tsx (goToSection sends a tab choice on phones).
//
// Below 640 px the section pills are tabs: only the chosen section is shown. A tab change never changes
// the address (a received chart's link lives after "#", §13.6): it adds a history entry whose state
// carries the tab under TAB_STATE, at the same address, so the phone's Back walks back through the tabs
// visited and then leaves the page. A reload opens the Chart tab; an arriving "#<section>" anchor opens its
// tab, but only on a page without a chart link in the fragment.

import { isShareHash } from "./share-link";
import { SECTIONS, sectionFromHash, type SectionId } from "./contents";

/** The history-state key holding the tab shown in that entry. */
export const TAB_STATE = "jathagTab";

/** The tab every chart opens on. */
export const DEFAULT_TAB: SectionId = "chart";

/** The tab a history entry stands for (Chart when it carries none, or something unknown). */
export function tabFromState(state: unknown): SectionId {
  if (typeof state !== "object" || state === null) return DEFAULT_TAB;
  const v = (state as Record<string, unknown>)[TAB_STATE];
  return typeof v === "string" && (SECTIONS as readonly string[]).includes(v) ? (v as SectionId) : DEFAULT_TAB;
}

/** The history state for showing `tab`: everything already there kept (Next.js's own keys included). */
export function withTab(state: unknown, tab: SectionId): Record<string, unknown> {
  const base = typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {};
  return { ...base, [TAB_STATE]: tab };
}

/** The tab a page load opens on: an arriving "#<section>" anchor's, never with a chart link; else Chart. */
export function startTab(hash: string): SectionId {
  if (isShareHash(hash)) return DEFAULT_TAB;
  return sectionFromHash(hash) ?? DEFAULT_TAB;
}

/** The tab after this one ("Next: {section} ›"), or null for the last (Planet positions). */
export function nextTab(tab: SectionId): SectionId | null {
  const i = SECTIONS.indexOf(tab);
  return i >= 0 && i + 1 < SECTIONS.length ? SECTIONS[i + 1]! : null;
}

/**
 * What choosing a tab does to history: "push" a new entry when it is another tab; "replace" the entry
 * when asked (an arriving anchor: Back still leaves the page); "none" when it is the tab already shown.
 */
export function tabHistoryStep(current: SectionId, chosen: SectionId, replace = false): "push" | "replace" | "none" {
  if (replace) return "replace";
  return chosen === current ? "none" : "push";
}
