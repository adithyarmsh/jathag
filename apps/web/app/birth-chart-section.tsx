"use client";

// "Birth chart", the first section of the chart page (step 0.5.1, design spec §6.3; drawn charts 0.5.2,
// §7, D-143; polish 0.5.2.1, D-146): eyebrow "BIRTH CHART", the h1, the one-liner, the drawn chart (South
// or North Indian, Rasi D1 or Navamsa D9), directly under it two identical joined switches, each the full
// width of the chart and stacked (Rasi (D1) | Navamsa (D9), then South | North), and the small "Index"
// button (D-146 items 1–2, on phones and desktop); then the "what this is" notice for the chart shown and
// the three fact tiles (always the D1 birth facts, D-143 item 6).
// Desktop: the drawing with its switches on the left (440 px), the rest in the right column.
// Same space for every chart (D-148 item 3): one caption line ABOVE the drawing in both styles and both
// chart types ("Rasi chart (D-1) · 14 Aug 1992, 6:45 AM · Chennai, …"); both captions (D1 and D9) sit in
// the same grid cell with the other one invisible, so the caption takes the height of the taller one and
// switching never moves the switches, the Index button or anything below. Both drawings are 400 × 400
// squares at the full width of the column.
// - The page always opens on D1; the D1 / D9 choice is not remembered (D-143 item 2).
// - South / North is the ONE remembered style ("chartStyle"), the same as the form's Chart style
//   cards (components/chart-style-store.ts, D-143 item 1).

import { useState } from "react";
import type { ChartResponse } from "@jathag/api";
import { fill } from "@/lib/chart-format";
import { chartAriaLabel, chartCaption, chartCentreName, type ChartKind, type ChartStyleName } from "@/lib/drawn-chart";
import type { Messages } from "@/lib/i18n";
import { richText } from "@/lib/i18n";
import { moonFacts } from "@/lib/south-chart";
import { setChartStyle, useChartStyle } from "@/components/chart-style-store";
import { InfoPopup } from "@/components/info-popup";
import { Notice } from "@/components/notice";
import { Toggle } from "@/components/toggle";
import { ChartIndex } from "./chart-index";
import { ChartSection } from "./list-bits";
import { NorthChart } from "./north-chart";
import { SouthChart } from "./south-chart";

export interface ChartBirth {
  /** "14 Aug 1992, 6:45 AM" */
  dateTime: string;
  /** The place label, or "Near …" for typed coordinates (D-144) */
  place: string;
}

/**
 * The caption and the drawing for one style and chart type. Every combination has the same boxes: the
 * caption grid (both captions, one invisible) and a 400 × 400 square at the full column width, so the
 * block is the same height in all four (tested in chart-controls.test.ts).
 */
export function ChartDrawing({
  chart,
  kind,
  style,
  birth,
  t,
}: {
  chart: ChartResponse["chart"];
  kind: ChartKind;
  style: ChartStyleName;
  birth: ChartBirth;
  t: Messages;
}) {
  const label = chartAriaLabel(chart, kind, style, birth, t.chart);
  return (
    <>
      {/* The caption (the drawing's aria-label says the same, so it is hidden from screen readers). */}
      <div className="chart-caption" aria-hidden="true">
        {(["d1", "d9"] as const).map((k) => (
          <p key={k} className={k === kind ? undefined : "chart-caption-spare"}>
            {chartCaption(k, birth, t.chart)}
          </p>
        ))}
      </div>
      {style === "north" ? (
        <NorthChart chart={chart} kind={kind} label={label} t={t.chart} />
      ) : (
        <SouthChart chart={chart} kind={kind} centre={chartCentreName(kind, t.chart)} label={label} t={t.chart} />
      )}
    </>
  );
}

export function BirthChartSection({
  result,
  birth,
  heading,
  place,
  t,
}: {
  result: ChartResponse;
  /** For the caption above the chart (and its screen-reader sentence): date, time and the place shown. */
  birth: ChartBirth;
  heading: string;
  /** "Chennai" for the one-liner */
  place: string;
  t: Messages;
}) {
  const c = t.chartPage.chart;
  const [kind, setKind] = useState<ChartKind>("d1");
  const style = useChartStyle();
  const chart = result.chart;
  const moon = moonFacts(chart, t.chart);
  const lagna = t.chart.signs[chart.bodies.La.sign - 1]!;
  const facts = [
    { key: "lagna", label: c.facts.lagna, value: lagna, info: c.info.lagna, align: "start" as const },
    { key: "moon", label: c.facts.moon, value: moon.sign, info: c.info.moon, align: "start" as const },
    { key: "star", label: c.facts.star, value: moon.nakshatra, pada: moon.pada, info: c.info.star, align: "end" as const },
  ];

  return (
    <ChartSection id="chart" level={1} eyebrow={c.eyebrow} heading={heading} intro={fill(c.oneLiner, { place })} className="birth-chart">
      <div className="birth-chart-drawing">
        <ChartDrawing chart={chart} kind={kind} style={style} birth={birth} t={t} />
        <div className="birth-chart-controls">
          <Toggle
            label={c.types.label}
            options={[
              { value: "d1", label: c.types.d1 },
              { value: "d9", label: c.types.d9 },
            ]}
            value={kind}
            onChange={setKind}
            className="chart-switch"
          />
          <Toggle
            label={c.style.label}
            options={[
              { value: "south", label: c.style.south },
              { value: "north", label: c.style.north },
            ]}
            value={style}
            onChange={setChartStyle}
            className="chart-switch"
          />
          <ChartIndex t={t.chart} />
        </div>
      </div>
      <div className="birth-chart-facts">
        <Notice className="text-[14px] leading-[22px]">
          {richText(kind === "d1" ? c.rasiNotice : c.navamsaNotice, (part, key) => (
            <strong key={key} className="font-semibold">
              {part}
            </strong>
          ))}
        </Notice>
        <ul className="fact-tiles mt-4">
          {facts.map((f) => (
            <li key={f.key} className="fact-tile">
              <div className="flex items-start justify-between gap-1">
                <div className="min-w-0 pt-2.5">
                  <p className="text-[12px] leading-4 font-semibold tracking-[0.06em] text-muted uppercase">{f.label}</p>
                  <p className="mt-1 font-display text-[20px] leading-7">
                    {f.value}
                    {f.pada && <span className="hidden lg:inline"> {f.pada}</span>}
                  </p>
                </div>
                <InfoPopup label={f.info.label} title={f.info.title} body={f.info.body} more={f.info.more} align={f.align} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </ChartSection>
  );
}
