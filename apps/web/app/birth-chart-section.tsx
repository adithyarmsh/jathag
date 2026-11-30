"use client";

// "Birth chart", the first section of the chart page (step 0.5.1, design spec §6.3; drawn charts 0.5.2,
// §7, D-143; polish 0.5.2.1, D-146; house cards 0.5.4, D-154). Since step 0.5.5 (D-158, D-161, D-162) ONE
// centred column on every screen, in this order: eyebrow "BIRTH CHART", the h1 and the one-liner → the
// caption line → the drawn chart (South or North Indian, Rasi D1 or Navamsa D9) → the hint ("Tap any box
// …" on touch screens, "Click any box …" with a mouse; both are in the page, CSS shows the right one) →
// two identical joined switches, stacked (Rasi (D1) | Navamsa (D9), then South | North) → a row with
// "How to read your chart ›" (opens the guide card, app/guide-card.tsx) and "Compare charts" with a
// "Coming soon" tag (not clickable, D-160) → the "what this is" notice for the chart shown → the three
// fact tiles (always the D1 birth facts, D-143 item 6).
// The column is as wide as the chart: 440 px on desktop (≥ 1024 px), at most 520 px below (never larger
// than the 0.5.4 chart, D-161 item 1, D-162 a); centred in the content area.
// Same space for every chart (D-148 item 3): one caption line ABOVE the drawing in both styles and both
// chart types ("Rasi chart (D-1) · 14 Aug 1992, 6:45 AM · Chennai, …"); both captions (D1 and D9) sit in
// the same grid cell with the other one invisible, so the caption takes the height of the taller one and
// switching never moves the hint, the switches or anything below. Both drawings are 400 × 400 squares at
// the full width of the column.
// - The page always opens on D1; the D1 / D9 choice is not remembered (D-143 item 2).
// - South / North is the ONE remembered style ("chartStyle"), the same as the form's Chart style
//   cards (components/chart-style-store.ts, D-143 item 1).
// - The planet list beside the chart (0.5.3) and the small "Index" button (0.5.2.1) are gone (D-158):
//   the index is inside the guide card.

import { useCallback, useRef, useState } from "react";
import type { ChartResponse } from "@jathag/api";
import { fill } from "@/lib/chart-format";
import { chartAriaLabel, chartCaption, chartCentreName, type ChartKind, type ChartStyleName } from "@/lib/drawn-chart";
import type { Messages } from "@/lib/i18n";
import { richText } from "@/lib/i18n";
import { moonFacts } from "@/lib/south-chart";
import { setChartStyle, useChartStyle } from "@/components/chart-style-store";
import { InfoPopup } from "@/components/info-popup";
import { Notice } from "@/components/notice";
import { Tag } from "@/components/tag";
import { Toggle } from "@/components/toggle";
import { useCardHost } from "./card-host";
import { ChartBoxes } from "./chart-boxes";
import { ChartSection } from "./list-bits";
import { NorthChart } from "./north-chart";
import { SouthChart, type ActiveBox } from "./south-chart";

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
  boxes = false,
}: {
  chart: ChartResponse["chart"];
  kind: ChartKind;
  style: ChartStyleName;
  birth: ChartBirth;
  t: Messages;
  /** The chart page: every box opens its house card (0.5.4) through the page's card host. */
  boxes?: boolean;
}) {
  const label = chartAriaLabel(chart, kind, style, birth, t.chart);
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<ActiveBox | null>(null);
  const onActive = useCallback((a: ActiveBox | null) => setActive((old) => (old?.house === a?.house && old?.focus === a?.focus ? old : a)), []);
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
        <NorthChart chart={chart} kind={kind} label={label} t={t.chart} active={active} svgRef={svgRef} />
      ) : (
        <SouthChart chart={chart} kind={kind} centre={chartCentreName(kind, t.chart)} label={label} t={t.chart} active={active} svgRef={svgRef} />
      )}
      {boxes && <ChartBoxes svgRef={svgRef} chart={chart} kind={kind} style={style} t={t} onActive={onActive} />}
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
  const host = useCardHost();
  const guideRef = useRef<HTMLButtonElement>(null);
  const chart = result.chart;
  const moon = moonFacts(chart, t.chart);
  const lagna = t.chart.signs[chart.bodies.La.sign - 1]!;
  const facts = [
    { key: "lagna", label: c.facts.lagna, value: lagna, info: c.info.lagna, align: "start" as const },
    { key: "moon", label: c.facts.moon, value: moon.sign, info: c.info.moon, align: "start" as const },
    { key: "star", label: c.facts.star, value: moon.nakshatra, pada: moon.pada, info: c.info.star, align: "end" as const },
  ];

  const openGuide = useCallback(() => {
    host?.openGuide({
      source: () => {
        const r = guideRef.current?.getBoundingClientRect();
        return r && r.width ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
      },
      focusBack: () => guideRef.current,
    });
  }, [host]);

  return (
    <ChartSection id="chart" level={1} eyebrow={c.eyebrow} heading={heading} intro={fill(c.oneLiner, { place })} className="birth-chart">
      <div className="birth-chart-drawing">
        <ChartDrawing chart={chart} kind={kind} style={style} birth={birth} t={t} boxes />
      </div>
      <p className="chart-hint">
        <span className="chart-hint-tap">{c.hintTap}</span>
        <span className="chart-hint-click">{c.hintClick}</span>
      </p>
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
      </div>
      <div className="chart-guide-row">
        <button ref={guideRef} type="button" className="advanced-toggle guide-link" aria-haspopup="dialog" onClick={openGuide}>
          {c.guideLink}
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" className="guide-chevron">
            <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <p className="compare-soon">
          <span>{c.compare}</span>
          <Tag kind="soon">{t.pages.placeholder.comingSoon}</Tag>
        </p>
      </div>
      <Notice className="birth-chart-notice text-[14px] leading-[22px]">
        {richText(kind === "d1" ? c.rasiNotice : c.navamsaNotice, (part, key) => (
          <strong key={key} className="font-semibold">
            {part}
          </strong>
        ))}
      </Notice>
      <ul className="fact-tiles">
        {facts.map((f) => (
          <li key={f.key} className="fact-tile">
            <p className="fact-tile-label text-[12px] leading-4 font-semibold tracking-[0.06em] text-muted uppercase">{f.label}</p>
            <p className="mt-1 font-display text-[20px] leading-7">
              {f.value}
              {f.pada && <span className="hidden lg:inline"> {f.pada}</span>}
            </p>
            {/* The "i" sits in the tile's top-right corner, so the value has the tile's full width. */}
            <div className="fact-tile-info">
              <InfoPopup label={f.info.label} title={f.info.title} body={f.info.body} more={f.info.more} align={f.align} />
            </div>
          </li>
        ))}
      </ul>
    </ChartSection>
  );
}
