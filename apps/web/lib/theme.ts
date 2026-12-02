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

/** The browser's address-bar colour for each theme: the bg token (tokens.json). */
export const THEME_COLOR = { light: "#F8F4EB", dark: "#0F1322" } as const;

/**
 * The address-bar colour (meta theme-color) follows Jathag's own theme, not the device (D-183): Light →
 * the light bg, Dark → the dark bg, Match device → the device's. There are always two metas, one per
 * device setting (media), and only their colours change, so the same two tags serve every choice.
 */
export const THEME_COLOR_MEDIA = {
  light: "(prefers-color-scheme: light)",
  dark: "(prefers-color-scheme: dark)",
} as const;

/** Marks the two theme-color metas this site manages (made by THEME_SCRIPT, updated by the theme store). */
export const THEME_COLOR_ATTR = "data-theme-color";

/** The address-bar colour shown on a light device and on a dark device, for a choice. */
export function themeColorsFor(choice: ThemeChoice): { light: string; dark: string } {
  if (choice === "light") return { light: THEME_COLOR.light, dark: THEME_COLOR.light };
  if (choice === "dark") return { light: THEME_COLOR.dark, dark: THEME_COLOR.dark };
  return { light: THEME_COLOR.light, dark: THEME_COLOR.dark };
}

/**
 * Runs in <head> before the page paints (layout.tsx), so a stored choice never flashes the wrong
 * colours, in the page or in the address bar. It sets data-theme on <html> and makes (or updates) the
 * two theme-color metas. Must stay in step with choiceFromStorage / dataThemeFor / themeColorsFor
 * (lib/theme.test.ts runs it). Blocked storage = Light.
 */
export const THEME_SCRIPT = `(function(){try{var d=document,r=d.documentElement,t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t!=="dark"&&t!=="system")t="light";if(t==="light")delete r.dataset.theme;else r.dataset.theme=t;var c={light:t==="dark"?"${THEME_COLOR.dark}":"${THEME_COLOR.light}",dark:t==="light"?"${THEME_COLOR.light}":"${THEME_COLOR.dark}"};["light","dark"].forEach(function(k){var m=d.head.querySelector("meta[${THEME_COLOR_ATTR}="+k+"]");if(!m){m=d.createElement("meta");m.setAttribute("name","theme-color");m.setAttribute("media","(prefers-color-scheme: "+k+")");m.setAttribute("${THEME_COLOR_ATTR}",k);d.head.appendChild(m)}m.setAttribute("content",c[k])})}catch(e){}})();`;
