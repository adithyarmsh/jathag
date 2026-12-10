"use client";

// Loads the reading categories a screen needs, when it needs them (step 0.7.5.3.1, handoff E): the 764
// readings are NOT in the chart page's first load. Each category of @jathag/content is its own module
// (subpath exports in packages/content/package.json), so each `import()` here becomes its own small file
// the browser fetches from this site the first time it is asked for (no outside request, nothing stored).
// - "Your chart in words" asks for CHART_WORDS as soon as the chart page starts (alongside the chart
//   calculation); a D1 house card asks for HOUSE_CARD when it first opens. Since 0.7.5.3.2 Right now,
//   Sade Sati and Transits ask for PERIODS, SADE_SATI and TRANSITS as the page starts too, and the
//   period, Sade Sati and transit cards for the same sets when they open.
// - Loaded modules are kept for the page's life, so a second card opens with its readings at once.
// - A failed load is forgotten (the next card or visit tries again); the screen then shows its facts
//   without the readings (status "failed").

import { useEffect, useMemo, useState } from "react";
import type { ReadingSource } from "./readings";

const LOADERS = {
  lagna: () => import("@jathag/content/readings/lagna").then((m): ReadingSource => ({ lagna: m.lagna })),
  planetInSign: () => import("@jathag/content/readings/planet-in-sign").then((m): ReadingSource => ({ planetInSign: m.planetInSign })),
  planetInHouse: () => import("@jathag/content/readings/planet-in-house").then((m): ReadingSource => ({ planetInHouse: m.planetInHouse })),
  houseLordInHouse: () => import("@jathag/content/readings/house-lord-in-house").then((m): ReadingSource => ({ houseLordInHouse: m.houseLordInHouse })),
  birthStar: () => import("@jathag/content/readings/birth-star").then((m): ReadingSource => ({ birthStar: m.birthStar })),
  mahadasha: () => import("@jathag/content/readings/mahadasha").then((m): ReadingSource => ({ mahadasha: m.mahadasha })),
  antardasha: () => import("@jathag/content/readings/antardasha").then((m): ReadingSource => ({ antardasha: m.antardasha })),
  sadeSati: () => import("@jathag/content/readings/sade-sati").then((m): ReadingSource => ({ sadeSati: m.sadeSati })),
  transitFromMoon: () => import("@jathag/content/readings/transit-from-moon").then((m): ReadingSource => ({ transitFromMoon: m.transitFromMoon })),
  mahadashaByHouse: () => import("@jathag/content/readings/mahadasha-by-house").then((m): ReadingSource => ({ mahadashaByHouse: m.mahadashaByHouse })),
  strongOrWeak: () => import("@jathag/content/readings/strong-or-weak").then((m): ReadingSource => ({ strongOrWeak: m.strongOrWeak })),
  together: () => import("@jathag/content/readings/together").then((m): ReadingSource => ({ together: m.together })),
  onScreen: () => import("@jathag/content/on-screen").then((m): ReadingSource => ({ term: m.term, reminderLine: m.reminderLine })),
} as const;

export type ReadingPart = keyof typeof LOADERS;

/** "Your chart in words" (chart page). */
export const CHART_WORDS: readonly ReadingPart[] = ["lagna", "planetInSign", "birthStar", "onScreen"];
/** A D1 house card. */
export const HOUSE_CARD: readonly ReadingPart[] = ["planetInHouse", "planetInSign", "strongOrWeak", "together", "houseLordInHouse", "mahadashaByHouse", "onScreen"];
// Step 0.7.5.3.2 (D-253): the chart page's lower sections ask for theirs as the page starts (beside
// CHART_WORDS); the period, Sade Sati and transit cards ask for theirs when they first open (by then most
// are in memory already, from the sections).
/** "Right now" and the period cards: the Mahadasha, its planet's house, the Antardasha, the term pop-ups. */
export const PERIODS: readonly ReadingPart[] = ["mahadasha", "mahadashaByHouse", "antardasha", "onScreen"];
/** The Sade Sati section and the Sade Sati cards. */
export const SADE_SATI: readonly ReadingPart[] = ["sadeSati", "onScreen"];
/** Transits (the four slow planets) and the transit cards (no whole-chart line, no term pop-up). */
export const TRANSITS: readonly ReadingPart[] = ["transitFromMoon"];
/** The PDF report (step 0.8.4.2): every category, loaded when the download pop-up's PDF part is first used. */
export const PDF_REPORT: readonly ReadingPart[] = Object.keys(LOADERS) as ReadingPart[];

const pending = new Map<ReadingPart, Promise<ReadingSource>>();
const loaded = new Map<ReadingPart, ReadingSource>();

function loadPart(part: ReadingPart): Promise<ReadingSource> {
  const had = pending.get(part);
  if (had) return had;
  const p = LOADERS[part]().then(
    (src) => {
      loaded.set(part, src);
      return src;
    },
    (err: unknown) => {
      pending.delete(part); // try again next time
      throw err;
    },
  );
  pending.set(part, p);
  return p;
}

/** Starts loading (or reuses) the given categories; resolves with them all together. */
export function loadReadings(parts: readonly ReadingPart[]): Promise<ReadingSource> {
  return Promise.all(parts.map(loadPart)).then((all) => Object.assign({}, ...all) as ReadingSource);
}

/** The categories already in memory (one stable object per set), or null when any is still missing. */
const readySets = new Map<string, ReadingSource>();
function ready(parts: readonly ReadingPart[]): ReadingSource | null {
  const key = parts.join(",");
  const had = readySets.get(key);
  if (had) return had;
  if (!parts.every((p) => loaded.has(p))) return null;
  const src = Object.assign({}, ...parts.map((p) => loaded.get(p)!)) as ReadingSource;
  readySets.set(key, src);
  return src;
}

export type ReadingsState = { status: "loading"; src: null } | { status: "ready"; src: ReadingSource } | { status: "failed"; src: null };

const LOADING: ReadingsState = { status: "loading", src: null };
const FAILED: ReadingsState = { status: "failed", src: null };

/** The given categories for a component: at once when already in memory, else loading, then ready or failed. */
export function useReadings(parts: readonly ReadingPart[], enabled = true): ReadingsState {
  const key = parts.join(",");
  // Bumped when a load ends, so the render below reads what is now in memory.
  const [, setDone] = useState(0);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || ready(parts)) return;
    let live = true;
    loadReadings(parts).then(
      () => live && setDone((n) => n + 1),
      () => live && setFailedKey(key),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `parts`
  }, [key, enabled]);
  const src = enabled ? ready(parts) : null;
  // A state object per source, so components can depend on it.
  const state = useMemo<ReadingsState>(() => (src ? { status: "ready", src } : LOADING), [src]);
  return !src && failedKey === key ? FAILED : state;
}
