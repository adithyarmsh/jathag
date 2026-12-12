// The calculation settings of this browser (step 0.8.2, D-294, D-295, FR-SET-02, design spec §12).
// Kept under ONE versioned localStorage entry, "calcSettings" = { "version": 1, "dashaYear": "360" },
// next to "theme" and "chartStyle". Today the only calculation setting that can change is the dasha
// year: 365.25 days (the default, checked against the reference charts), 360 or 365.2422 days. Lahiri,
// Mean node and Whole sign are fixed (shown on the Settings page, never stored).
//
// Anything that cannot be read (blocked storage, no entry, bad JSON, an unknown version or value) gives
// the defaults. The chart request sends `settings.dashaYear` only when it is not the default
// (lib/chart-request.ts), so a default request is byte-identical to the requests before 0.8.2.
// Pure functions; tested in calc-settings.test.ts.

export type DashaYear = "365.25" | "360" | "365.2422";

/** The three choices in the Settings page's order (the default first). */
export const DASHA_YEARS: readonly DashaYear[] = ["365.25", "360", "365.2422"];
export const DEFAULT_DASHA_YEAR: DashaYear = "365.25";

export const CALC_SETTINGS_KEY = "calcSettings";
export const CALC_SETTINGS_VERSION = 1;

export interface CalcSettings {
  dashaYear: DashaYear;
}

export const DEFAULT_CALC_SETTINGS: CalcSettings = { dashaYear: DEFAULT_DASHA_YEAR };

type Store = Pick<Storage, "getItem" | "setItem">;

export const isDashaYear = (v: unknown): v is DashaYear => typeof v === "string" && (DASHA_YEARS as readonly string[]).includes(v);

/** The stored settings, or the defaults when nothing usable is stored or storage is blocked. */
export function readCalcSettings(store: Store | null | undefined): CalcSettings {
  try {
    const raw = store?.getItem(CALC_SETTINGS_KEY);
    if (!raw) return DEFAULT_CALC_SETTINGS;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null || Array.isArray(data)) return DEFAULT_CALC_SETTINGS;
    const d = data as Record<string, unknown>;
    if (d.version !== CALC_SETTINGS_VERSION || !isDashaYear(d.dashaYear)) return DEFAULT_CALC_SETTINGS;
    return { dashaYear: d.dashaYear };
  } catch {
    return DEFAULT_CALC_SETTINGS;
  }
}

/** Remembers the settings (ignored when storage is blocked). */
export function saveCalcSettings(store: Store | null | undefined, s: CalcSettings): void {
  try {
    store?.setItem(CALC_SETTINGS_KEY, JSON.stringify({ version: CALC_SETTINGS_VERSION, dashaYear: s.dashaYear }));
  } catch {
    // not remembered; the page still works for this visit
  }
}

/** True when every calculation setting is at its default (the Settings page then starts closed). */
export const allDefault = (s: CalcSettings) => s.dashaYear === DEFAULT_DASHA_YEAR;

/** What "Reset all settings" leaves: every calculation setting at its default (never the theme, the
 *  chart format or saved charts, which are not calculation settings). */
export const resetCalcSettings = (): CalcSettings => ({ ...DEFAULT_CALC_SETTINGS });

/** The dasha year when it is NOT the default ("360" / "365.2422"), else null. Accepts any string (a
 *  chart response's own settings), so it is the one test for "show the not-the-default words". */
export function nonDefaultDashaYear(v: string | null | undefined): Exclude<DashaYear, "365.25"> | null {
  return isDashaYear(v) && v !== DEFAULT_DASHA_YEAR ? (v as Exclude<DashaYear, "365.25">) : null;
}
