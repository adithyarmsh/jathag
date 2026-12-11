"use client";

// The calculation settings in the browser (step 0.8.2; rules in lib/calc-settings.ts). The Settings page
// writes them, the birth form and the chart page read them. A change shows at once on this page (an
// event) and in other tabs (the browser's "storage" event). When storage is blocked the choice is kept in
// this page's memory for the visit, like the chart style.

import { useSyncExternalStore } from "react";
import { browserStore } from "@/lib/chart-style";
import { CALC_SETTINGS_KEY, DEFAULT_DASHA_YEAR, readCalcSettings, resetCalcSettings, saveCalcSettings, type DashaYear } from "@/lib/calc-settings";

const EVENT = "jathag-calc-settings";

/** The choice made on this page when storage would not keep it (blocked storage). */
let memory: DashaYear | null = null;

/** The dasha year to calculate with now (outside React: the form's submit, the chart page's requests). */
export function currentDashaYear(): DashaYear {
  const stored = readCalcSettings(browserStore()).dashaYear;
  return memory && memory !== stored ? memory : stored;
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === CALC_SETTINGS_KEY) onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The dasha year setting (365.25 while the page is drawn on the server). */
export function useDashaYear(): DashaYear {
  return useSyncExternalStore(subscribe, currentDashaYear, () => DEFAULT_DASHA_YEAR);
}

/** Saves a new dasha year at once (no Save button) and tells every part of the page. */
export function setDashaYear(dashaYear: DashaYear) {
  const store = browserStore();
  saveCalcSettings(store, { dashaYear });
  memory = readCalcSettings(store).dashaYear === dashaYear ? null : dashaYear;
  window.dispatchEvent(new Event(EVENT));
}

/** "Reset all settings": every calculation setting back to its default. Theme, chart format and saved
 *  charts live in their own entries and are never touched here. */
export function resetAllCalcSettings() {
  setDashaYear(resetCalcSettings().dashaYear);
}
