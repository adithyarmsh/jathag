"use client";

// "Your chart in words" (step 0.7.5.3.1, design spec §6.13, D-246 item 6, D-250): under the three fact
// tiles of the Birth chart section, a small heading, the whole-chart line once, then three reading blocks:
// the Lagna, the Moon in its sign, the birth star. One centred column, at most 720 px wide, on every
// screen size; always the D1 (whatever chart is shown above, D-143). No "i" on these three blocks: the
// fact tiles right above already say why (D-251). The readings load on demand
// (lib/readings-loader.ts, CHART_WORDS); if that fails the section is left out and the facts above stay.

import { useMemo } from "react";
import type { ChartResponse } from "@jathag/api";
import type { Messages } from "@/lib/i18n";
import { chartWordsView } from "@/lib/readings";
import { CHART_WORDS, useReadings } from "@/lib/readings-loader";
import { ReadingBlock, ReadingGroupLine } from "@/components/reading-block";

export function ChartWords({ result, t }: { result: ChartResponse; t: Messages }) {
  const state = useReadings(CHART_WORDS);
  const view = useMemo(() => chartWordsView(result.chart, state.src, t), [result, state.src, t]);
  if (state.status === "failed") return null;
  return (
    <section className="reading-group chart-words" aria-labelledby="chart-words-title" aria-busy={state.status === "loading"} data-chart-words="">
      <h2 id="chart-words-title" className="sub-heading reading-group-title">
        {t.readings.chartWords}
      </h2>
      <ReadingGroupLine text={view.reminder} pending={state.status === "loading"} />
      <div className="reading-list">
        {view.blocks.map((b) => (
          <ReadingBlock key={b.key} view={b} t={t} info={false} />
        ))}
      </div>
    </section>
  );
}
