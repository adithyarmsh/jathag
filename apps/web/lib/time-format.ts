// The Time format setting (step 0.9.7a2.2, D-299 item 2, D-305 items 2–3, FR-SET-05, spec §12): "12-hour"
// (the default) or "24-hour". A display preference like the theme: kept only in this browser under the
// localStorage key "timeFormat" ("12" | "24"; nothing or anything unknown = 12-hour), kept by "Reset all
// settings", never in a share link, no "Not the default" notice. It sets how times are typed in the form
// and shown everywhere; chart requests, saved charts and links never change (lib/typed-entry.ts converts).
//
// No 12-hour flash (D-305 item 3): TIME_FORMAT_SCRIPT runs in <head> before the page paints and marks
// <html data-time-format="24">; the only times drawn on the server (the home form's time hint and its
// AM | PM buttons) are written both ways and CSS shows the matching one (.tf-12 / .tf-24 in globals.css).

import { to12hText } from "./time-12h";

export type TimeFormat = "12" | "24";

export const TIME_FORMAT_KEY = "timeFormat";
export const DEFAULT_TIME_FORMAT: TimeFormat = "12";

/** The format a stored value stands for. */
export function timeFormatFromStorage(stored: string | null | undefined): TimeFormat {
  return stored === "24" ? "24" : "12";
}

/**
 * "HH:MM" or "HH:MM:SS" (24-hour, as the API and share links have it) → as the visitor reads times:
 * 12-hour "6:45 AM", 24-hour "06:45" (zero-padded, as typed on a 24-hour clock).
 */
export function formatTime(time24: string, format: TimeFormat, words: { am: string; pm: string }): string {
  if (format === "12") return to12hText(time24, words.am, words.pm);
  return time24
    .split(":")
    .map((p) => p.padStart(2, "0"))
    .join(":");
}

/** The data attribute on <html> (only for 24-hour; 12-hour = no attribute, like the light theme). */
export const TIME_FORMAT_ATTR = "timeFormat"; // dataset name → data-time-format

/**
 * Runs in <head> before the page paints (layout.tsx, right after THEME_SCRIPT). Must stay in step with
 * timeFormatFromStorage (lib/time-format.test.ts runs it). Blocked storage = 12-hour.
 */
export const TIME_FORMAT_SCRIPT = `(function(){try{var r=document.documentElement,v=null;try{v=localStorage.getItem("${TIME_FORMAT_KEY}")}catch(e){}if(v==="24")r.dataset.${TIME_FORMAT_ATTR}="24";else delete r.dataset.${TIME_FORMAT_ATTR}}catch(e){}})();`;

type Store = Pick<Storage, "getItem" | "setItem">;

/** The stored format; 12-hour when nothing (or something unknown) is stored or storage is blocked. */
export function readTimeFormat(store: Store | null | undefined): TimeFormat {
  try {
    return timeFormatFromStorage(store?.getItem(TIME_FORMAT_KEY));
  } catch {
    return DEFAULT_TIME_FORMAT;
  }
}

/** Keeps the format (ignored when storage is blocked; the store keeps it in page memory then). */
export function saveTimeFormat(store: Store | null | undefined, format: TimeFormat): void {
  try {
    store?.setItem(TIME_FORMAT_KEY, format);
  } catch {
    // not remembered
  }
}
