// The chart page as tabs on phones (step 0.9.7b.2, D-309, D-310, FR-UI-19, design spec §6.14). Pure rules,
// tested in lib/phone-tabs.test.ts; the page side is app/chart-page.tsx (PhoneTabs state, the "Next"
// button) and app/contents-panel.tsx (goToSection sends a tab choice on phones).
//
// Below 640 px the section pills are tabs: only the chosen section is shown. A tab change never changes
// the address (a received chart's link lives after "#", §13.6) and adds NO history entry (D-312, amends
// D-310): the tabs are views of one page, so the phone's Back closes an open card or pop-up first and
// otherwise leaves the chart page. A reload opens the Chart tab; an arriving "#<section>" anchor opens its
// tab, but only on a page without a chart link in the fragment.

import { isShareHash } from "./share-link";
import { SECTIONS, sectionFromHash, type SectionId } from "./contents";

/** The tab every chart opens on. */
export const DEFAULT_TAB: SectionId = "chart";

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
