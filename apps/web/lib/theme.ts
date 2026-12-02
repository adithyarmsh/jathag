// Theme choice (FR-UI-02, design spec §1.1): Light (the default since 0.6.2.A, D-181), Dark or Match device.
//
// The choice is kept only in this browser, under the localStorage key "theme": "light", "dark" or
// "system". Nothing else is stored. "dark" and "system" set data-theme on <html>; "light" (or nothing
// stored, or anything unknown) removes it, so the light values on :root apply. The device's own setting
// (prefers-color-scheme) is followed only under data-theme="system", i.e. only when Match device was
// chosen. Values stored before 0.6.2.A keep their meaning ("light" / "dark" / "system"); a visitor who
// never chose anything now sees light (intended, D-181).

export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "theme";

/** The choice a stored value stands for (nothing or anything unknown = Light, D-181). */
export function choiceFromStorage(stored: string | null | undefined): ThemeChoice {
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "light";
}

/** The data-theme attribute for a choice (undefined = no attribute = light). */
export function dataThemeFor(choice: ThemeChoice): "dark" | "system" | undefined {
  return choice === "light" ? undefined : choice;
}

/**
 * Runs in <head> before the page paints (layout.tsx), so a stored choice never flashes the wrong
 * colours. Must stay in step with choiceFromStorage / dataThemeFor (lib/theme.test.ts runs it).
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="dark"||t==="system")document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme}catch(e){}`;

/** The browser's address-bar colour for each theme: the bg token (tokens.json). */
export const THEME_COLOR = { light: "#F8F4EB", dark: "#0F1322" } as const;
