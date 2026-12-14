"use client";

// The Time format in the browser (lib/time-format.ts has the rules). The Settings page changes it; the
// form and every time shown read it. A change updates <html data-time-format>, the stored value and every
// part of the page at once (an event here, the "storage" event from other tabs). Blocked storage: the
// choice is kept in this page's memory for the visit.
//
// While the page is drawn on the server the snapshot is 12-hour; in the browser it is the stored value,
// which TIME_FORMAT_SCRIPT has already put on <html> before the first paint.

import { useSyncExternalStore } from "react";
import { browserStore } from "@/lib/chart-style";
import { DEFAULT_TIME_FORMAT, readTimeFormat, saveTimeFormat, TIME_FORMAT_KEY, type TimeFormat } from "@/lib/time-format";

const EVENT = "jathag-time-format";

/** The choice made on this page when storage would not keep it. */
let memory: TimeFormat | null = null;

/** The Time format now, in the browser (12-hour on the server). */
export function currentTimeFormat(): TimeFormat {
  if (typeof window === "undefined") return DEFAULT_TIME_FORMAT;
  if (memory) return memory;
  return readTimeFormat(browserStore());
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === TIME_FORMAT_KEY) {
      mark(currentTimeFormat());
      onChange();
    }
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The Time format for a component (12-hour while drawn on the server). */
export function useTimeFormat(): TimeFormat {
  return useSyncExternalStore(subscribe, currentTimeFormat, () => DEFAULT_TIME_FORMAT);
}

function mark(format: TimeFormat) {
  if (format === "24") document.documentElement.dataset.timeFormat = "24";
  else delete document.documentElement.dataset.timeFormat;
}

/** Keeps a new Time format and tells every part of the page that shows a time. */
export function setTimeFormat(format: TimeFormat) {
  const store = browserStore();
  saveTimeFormat(store, format);
  memory = readTimeFormat(store) === format ? null : format;
  mark(format);
  window.dispatchEvent(new Event(EVENT));
}
