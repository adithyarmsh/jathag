"use client";

// "Birth chart", the first section of the chart page (step 0.5.1, design spec §6.3; drawn charts 0.5.2,
// §7, D-143; house cards 0.5.4, D-154; one centred column 0.5.5, D-158). Since step 0.5.5.1 (D-164,
// D-165) the section has two layouts, switched by CSS alone at 68rem = 1088 px (`.pair-only` /
// `.single-only` in globals.css; the same markup on the server and in the browser):
// - Wide screens (≥ 1088 px, where two 440 px charts fit beside the contents column): LEFT-ALIGNED,
//   912 px wide. Eyebrow + h1 + one-liner → ONE shared caption "<date>, <time> · <place>" → Rasi (D1)
//   on the left ("Rasi (D-1)" + "your main chart", the drawing, its gold note) and Navamsa (D9) on the
//   right (a native select as its title, holding only "Navamsa (D-9)" and the disabled line "All other
//   divisional charts are coming soon.", with "read alongside your main chart" beside it; the drawing;
//   its gold note), 440 px each, 32 px apart → the hint centred under both → South | North, 440 px,
//   centred → "How to read your chart ›" → "Compare charts" + "Coming soon" on its own line → the three
//   fact tiles in one row across both charts. No Rasi | Navamsa switch.
// - Narrower screens: one chart at a time, as in 0.5.5: caption → the shown chart's title → the chart →
//   hint → Rasi (D1) | Navamsa (D9) → South | North → the shown chart's note → guide link → Compare
//   charts → tiles. Both charts stay in the page, stacked in one grid cell with the other one invisible
//   (visibility, not display: invisible things take no clicks, no focus and are not read out), and both
//   notes likewise, so switching D1 / D9 or South / North never moves anything below (D-148, D-149).
// Every box of both charts opens its house card (chart-boxes.tsx; D9 cards show the D9 facts only).
// - The page always opens on D1; the D1 / D9 choice is not remembered (D-143 item 2).
// - South / North is the ONE remembered style ("chartStyle"), the same as the form's Chart style
//   cards (components/chart-style-store.ts, D-143 item 1).
// - The fact tiles are always the D1 birth facts (D-143 item 6).

import { useCallback, useId, useRef, useState } from "react";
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

const KINDS = ["d1", "d9"] as const;

export interface ChartBirth {
  /** "14 Aug 1992, 6:45 AM" */
  dateTime: string;
  /** The place label, or "Near …" for typed coordinates (D-144) */
  place: string;
}

/**
 * One drawing (South or North, D1 or D9): a 400 × 400 square at the full width of its column, so every
 * combination takes the same space (tested in chart-block.test.ts). With `boxes`, every box opens its
 * house card through the page's card host and the twelve hidden house buttons follow the drawing.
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
      {style === "north" ? (
        <NorthChart chart={chart} kind={kind} label={label} t={t.chart} active={active} svgRef={svgRef} />
      ) : (
        <SouthChart chart={chart} kind={kind} centre={chartCentreName(kind, t.chart)} label={label} t={t.chart} active={active} svgRef={svgRef} />
      )}
      {boxes && <ChartBoxes svgRef={svgRef} chart={chart} kind={kind} style={style} t={t} onActive={onActive} />}
    </>
  );
}

/** The title above one chart. D1: "Rasi (D-1)" + "your main chart". D9: on wide screens a native select
 *  (only Navamsa, plus the disabled "coming soon" line, D-165) + "read alongside your main chart"; on
 *  narrower screens the plain "Navamsa (D-9)". */
function ChartColumnTitle({ kind, t }: { kind: ChartKind; t: Messages }) {
  const n = t.chartPage.chart.titles;
  const subId = useId();
  if (kind === "d1") {
    return (
      <div className="chart-col-title">
        <h2 className="chart-col-name">{n.d1}</h2>
        <span className="chart-col-sub">{n.d1Sub}</span>
      </div>
    );
  }
  return (
    <div className="chart-col-title">
      <span className="select-wrap chart-second pair-only">
        <select className="form-input form-select chart-second-select" aria-label={n.second} aria-describedby={subId} defaultValue="d9">
          <option value="d9">{n.d9}</option>
          <option value="soon" disabled>
            {n.secondSoon}
          </option>
        </select>
      </span>
      <span id={subId} className="chart-col-sub pair-only">
        {n.d9Sub}
      </span>
      <h2 className="chart-col-name single-only">{n.d9}</h2>
    </div>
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

  const noteFor = (k: ChartKind) =>
    richText(k === "d1" ? c.rasiNotice : c.navamsaNotice, (part, key) => (
      <strong key={key} className="font-semibold">
        {part}
      </strong>
    ));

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
      {/* The caption (each drawing's aria-label says the same, so it is hidden from screen readers). */}
      <p className="chart-caption" aria-hidden="true">
        {chartCaption(birth, t.chart)}
      </p>
      <div className="chart-pair">
        {KINDS.map((k) => (
          <div key={k} className={k === kind ? "chart-col" : "chart-col chart-col-off"} data-chart={k}>
            <ChartColumnTitle kind={k} t={t} />
            <div className="birth-chart-drawing">
              <ChartDrawing chart={chart} kind={k} style={style} birth={birth} t={t} boxes />
            </div>
            <Notice className="chart-note pair-only">{noteFor(k)}</Notice>
          </div>
        ))}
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
          className="chart-switch single-only"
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
      {/* Narrower screens: the shown chart's note; both share one grid cell, so switching moves nothing. */}
      <div className="chart-notes single-only">
        {KINDS.map((k) => (
          <Notice key={k} className={k === kind ? "chart-note" : "chart-note chart-note-off"}>
            {noteFor(k)}
          </Notice>
        ))}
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
