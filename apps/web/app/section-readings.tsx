"use client";

// Readings on screen, part 2 (step 0.7.5.3.2, D-253, design spec §6.13 last paragraph): the reading groups
// of the chart page's lower sections and of the period, Sade Sati and transit cards. The same reading
// block as part 1 (components/reading-block.tsx: nutshell first, "Read more", one-liners whole); the
// choice of readings is lib/readings.ts's (from the chart response only); the texts are @jathag/content's,
// loaded on demand (lib/readings-loader.ts: PERIODS, SADE_SATI, TRANSITS). While loading, the blocks hold
// their place; if loading fails the group is left out and the facts around it stay.
// - The whole-chart line (0.9.7a, D-299, spec §6.13) is never shown in these groups: it is the last
//   paragraph of the group's term "i" (Right now: the "Mahadasha" one; Sade Sati; the Mahadasha card's
//   period term; the Sade Sati card), and left out where there is none (Transits, the Antardasha and
//   transit cards). It shows once on the page, under "Your chart in words" (app/chart-words.tsx).
// - Right now: "What this period may bring", then "Mahadasha" (term "i"): the
//   Mahadasha reading and its planet's house; "Antardasha" (term "i"): the one-liner. No Mahadasha
//   running: no group.
// - Sade Sati: "What this phase may bring" (Sade Sati term "i"), the phase running
//   now. None running: nothing.
// - Transits: "The slow planets, from your Moon", Saturn, Jupiter, Rahu, Ketu (one-liners: no whole-chart line).
// - Cards: the old "Coming soon" box's heading stays ("What this period means" with the period's term "i",
//   "What this Sade Sati means" with the Sade Sati term "i", "What this transit means" without); then the
//   readings (the whole-chart line inside the "i" of the Mahadasha and Sade Sati cards only).
// Every group sits in one centred column of at most 720 px (.reading-group), as "Your chart in words".

import { useId, useMemo } from "react";
import type { ChartResponse } from "@jathag/api";
import type { Messages } from "@/lib/i18n";
import type { GrahaCode } from "@/lib/list-context";
import {
  periodCardReadingsView,
  rightNowReadingsView,
  sadeSatiCardReadingsView,
  sadeSatiNowReadingsView,
  slowTransitReadings,
  transitReading,
} from "@/lib/readings";
import { PERIODS, SADE_SATI, TRANSITS, useReadings } from "@/lib/readings-loader";
import { ReadingBlock, ReadingGroupHeading } from "@/components/reading-block";

// ---------------------------------------------------------------- the chart page

/** "What this period may bring" under the Right now layout. */
export function RightNowReadings({ result, t }: { result: ChartResponse; t: Messages }) {
  const id = useId();
  const state = useReadings(PERIODS);
  const view = useMemo(() => rightNowReadingsView(result, state.src, t), [result, state.src, t]);
  if (!view || state.status === "failed") return null;
  const r = t.readings;
  const loading = state.status === "loading";
  return (
    <section className="reading-group section-readings" aria-labelledby={id} aria-busy={loading} data-readings="right-now">
      <h3 id={id} className="sub-heading reading-group-title">
        {r.periodGroup}
      </h3>
      <div className="reading-subgroup reading-subgroup-mahadasha" data-subgroup="mahadasha">
        <ReadingGroupHeading
          as="h4"
          className="sub-heading reading-subgroup-title"
          text={r.mahadashaGroup}
          term={view.mahadasha.term}
          reminder={view.reminder}
        />
        <div className="reading-list">
          {view.mahadasha.blocks.map((b) => (
            <ReadingBlock key={b.key} view={b} t={t} level={4} tone="mahadasha" />
          ))}
        </div>
      </div>
      {view.antardasha && (
        <div className="reading-subgroup reading-subgroup-antardasha" data-subgroup="antardasha">
          <ReadingGroupHeading as="h4" className="sub-heading reading-subgroup-title" text={r.antardashaGroup} term={view.antardasha.term} />
          <div className="reading-list">
            {view.antardasha.blocks.map((b) => (
              <ReadingBlock key={b.key} view={b} t={t} level={4} tone="antardasha" />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** "What this phase may bring" under the Sade Sati status card; nothing when none is running. */
export function SadeSatiNowReadings({ result, t }: { result: ChartResponse; t: Messages }) {
  const id = useId();
  const state = useReadings(SADE_SATI);
  const view = useMemo(() => sadeSatiNowReadingsView(result, state.src, t), [result, state.src, t]);
  if (!view || state.status === "failed") return null;
  const loading = state.status === "loading";
  return (
    <section className="reading-group section-readings" aria-labelledby={id} aria-busy={loading} data-readings="sade-sati">
      <ReadingGroupHeading as="h3" id={id} className="sub-heading reading-group-title" text={t.readings.phaseGroup} term={view.term} reminder={view.reminder} />
      <div className="reading-list">
        {view.blocks.map((b) => (
          <ReadingBlock key={b.key} view={b} t={t} />
        ))}
      </div>
    </section>
  );
}

/** "The slow planets, from your Moon" under the Transits layout: Saturn, Jupiter, Rahu, Ketu. */
export function SlowTransitReadings({ result, t }: { result: ChartResponse; t: Messages }) {
  const id = useId();
  const state = useReadings(TRANSITS);
  const blocks = useMemo(() => slowTransitReadings(result, state.src, t), [result, state.src, t]);
  if (state.status === "failed") return null;
  return (
    <section className="reading-group section-readings" aria-labelledby={id} aria-busy={state.status === "loading"} data-readings="transits">
      <h3 id={id} className="sub-heading reading-group-title">
        {t.readings.slowGroup}
      </h3>
      <div className="reading-list">
        {blocks.map((b) => (
          <ReadingBlock key={b.key} view={b} t={t} />
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- the cards

/** "What this period means" in a period card ([m] Mahadasha, [m, a] Antardasha). */
export function PeriodCardReadings({ result, path, t, titleId }: { result: ChartResponse; path: readonly number[]; t: Messages; titleId: string }) {
  const state = useReadings(PERIODS);
  const view = useMemo(() => periodCardReadingsView(result, path, state.src, t), [result, path, state.src, t]);
  if (!view || state.status === "failed") return null;
  const loading = state.status === "loading";
  const tone = view.level;
  return (
    <section className="reading-group card-readings mt-6" aria-labelledby={`${titleId}-meaning`} aria-busy={loading} data-readings="period">
      <ReadingGroupHeading
        as="h2"
        id={`${titleId}-meaning`}
        className="type-h3"
        text={t.periodCard.meaningHeading}
        term={view.term}
        reminder={view.level === "mahadasha" ? view.reminder : null}
      />
      <div className="reading-list">
        {view.blocks.map((b) => (
          <ReadingBlock key={b.key} view={b} t={t} tone={tone} />
        ))}
      </div>
    </section>
  );
}

/** "What this Sade Sati means" in a Sade Sati card: the three phases, the running one marked "Now". */
export function SadeSatiCardReadings({ result, index, t, titleId }: { result: ChartResponse; index: number; t: Messages; titleId: string }) {
  const state = useReadings(SADE_SATI);
  const view = useMemo(() => sadeSatiCardReadingsView(result, index, state.src, t), [result, index, state.src, t]);
  if (state.status === "failed") return null;
  const loading = state.status === "loading";
  return (
    <section className="reading-group card-readings mt-6" aria-labelledby={`${titleId}-meaning`} aria-busy={loading} data-readings="sade-sati-card">
      <ReadingGroupHeading as="h2" id={`${titleId}-meaning`} className="type-h3" text={t.sadeSatiCard.meaningHeading} term={view.term} reminder={view.reminder} />
      <div className="reading-list">
        {view.blocks.map((b) => (
          <ReadingBlock key={b.key} view={b} t={t} mark={view.now && b.key === `ss-${view.now}` ? t.sadeSatiCard.status.now : null} />
        ))}
      </div>
    </section>
  );
}

/** "What this transit means" in a transit card: its planet's one-liner, from the Moon. */
export function TransitCardReading({ result, planet, t, titleId }: { result: ChartResponse; planet: GrahaCode; t: Messages; titleId: string }) {
  const state = useReadings(TRANSITS);
  const block = useMemo(() => transitReading(result, planet, state.src, t), [result, planet, state.src, t]);
  if (!block || state.status === "failed") return null;
  return (
    <section className="reading-group card-readings mt-6" aria-labelledby={`${titleId}-meaning`} aria-busy={state.status === "loading"} data-readings="transit-card">
      <h2 id={`${titleId}-meaning`} className="type-h3">
        {t.transitCard.meaningHeading}
      </h2>
      <div className="reading-list">
        <ReadingBlock view={block} t={t} />
      </div>
    </section>
  );
}
