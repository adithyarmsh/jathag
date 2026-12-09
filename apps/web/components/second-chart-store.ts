"use client";

// The second chart currently shown in the Birth chart section (step 0.8.4.1), for the download pop-up's
// line and the chart image (design spec §13.2, §13.3). The section owns the choice (state only, always
// opening on Navamsa, D-167 item 4) and reports it here on every change and on every mount; the Download
// pop-up reads it. Page memory only: never stored, never in the address or the title.

import { useSyncExternalStore } from "react";
import { DEFAULT_SECOND, type SecondKind } from "@/lib/drawn-chart";

let current: SecondKind = DEFAULT_SECOND;
const listeners = new Set<() => void>();

export function setShownSecond(kind: SecondKind) {
  if (kind === current) return;
  current = kind;
  for (const l of listeners) l();
}

export function shownSecond(): SecondKind {
  return current;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The second chart shown right now (on the server nothing has changed it, so Navamsa). */
export function useShownSecond(): SecondKind {
  return useSyncExternalStore(subscribe, shownSecond, shownSecond);
}
