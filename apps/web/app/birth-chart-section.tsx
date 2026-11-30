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
// Step 0.5.3 (D-151): with `planetHref` (the chart page), on desktop (from 1024 px) the right column ends
// with a compact planet list: Lagna first, the table's order, always the D1 birth facts, each row a link to
// that planet's page.
// Step 0.5.4 (D-154, spec §7.4): on the chart page every box of the drawing opens its house card
// (app/chart-boxes.tsx), and a one-line hint sits under the switches and the Index button ("Tap any box …"
// on touch screens, "Click any box …" with a mouse; both are in the page, CSS shows the right one).

import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { ChartResponse } from "@jathag/api";
import { fill } from "@/lib/chart-format";
import { chartAriaLabel, chartCaption, chartCentreName, type BodyCode, type ChartKind, type ChartStyleName } from "@/lib/drawn-chart";
import { planetListRows } from "@/lib/planet-page";
import type { Messages } from "@/lib/i18n";
import { richText } from "@/lib/i18n";
import { moonFacts } from "@/lib/south-chart";
import { setChartStyle, useChartStyle } from "@/components/chart-style-store";
import { InfoPopup } from "@/components/info-popup";
import { Notice } from "@/components/notice";
import { Toggle } from "@/components/toggle";
import { ChartIndex } from "./chart-index";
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
  result,
  planetHref,
}: {
  chart: ChartResponse["chart"];
  kind: ChartKind;
  style: ChartStyleName;
  birth: ChartBirth;
  t: Messages;
  /** The whole chart response and the planet pages: when given, every box opens its house card (0.5.4). */
  result?: ChartResponse;
  planetHref?: (code: BodyCode) => string;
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
      {result && planetHref && <ChartBoxes svgRef={svgRef} result={result} kind={kind} style={style} planetHref={planetHref} t={t} onActive={onActive} />}
    </>
  );
}

export function BirthChartSection({
  result,
  birth,
  heading,
  place,
  t,
  planetHref,
}: {
  result: ChartResponse;
  /** For the caption above the chart (and its screen-reader sentence): date, time and the place shown. */
  birth: ChartBirth;
  heading: string;
  /** "Chennai" for the one-liner */
  place: string;
  t: Messages;
  /** The planet page of a body (the chart page passes it; step 0.5.3). */
  planetHref?: (code: BodyCode) => string;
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
        <ChartDrawing chart={chart} kind={kind} style={style} birth={birth} t={t} result={planetHref ? result : undefined} planetHref={planetHref} />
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
          {planetHref && (
            <p className="chart-hint">
              <span className="chart-hint-tap">{c.hintTap}</span>
              <span className="chart-hint-click">{c.hintClick}</span>
            </p>
          )}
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
        {planetHref && <PlanetList chart={chart} planetHref={planetHref} t={t} />}
      </div>
    </ChartSection>
  );
}

/**
 * The planet list beside the chart, desktop only (D-151 item 1; two columns since the 0.5.3 fix round):
 * Lagna, Sun, Moon, Mars, Mercury in the first column, Jupiter … Ketu in the second; always the D1 birth
 * facts. Each row stays on one line: when any full row ("Mercury · Capricorn · 12th") would not fit at the
 * current width, the whole list uses the short sign names ("Mercury · Cap · 12th") instead of wrapping.
 */
function PlanetList({ chart, planetHref, t }: { chart: ChartResponse["chart"]; planetHref: (code: BodyCode) => string; t: Messages }) {
  const rows = planetListRows(chart, t);
  const listRef = useRef<HTMLUListElement>(null);
  const [short, setShort] = useState(false);
  useLayoutEffect(() => {
    const ul = listRef.current;
    if (!ul || typeof ResizeObserver === "undefined") return;
    const check = () => {
      const tooWide = [...ul.querySelectorAll<HTMLElement>(".planet-row")].some((a) => {
        const slot = a.querySelector<HTMLElement>(".planet-row-text");
        const full = a.querySelector<HTMLElement>(".planet-row-measure");
        return !!slot && !!full && full.offsetWidth > slot.clientWidth + 0.5;
      });
      setShort(tooWide);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(ul);
    window.addEventListener("resize", check);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", check);
    };
  }, [rows.length]);
  return (
    <div className="planet-list hidden lg:block">
      <h2 id="planet-list-title" className="planet-list-heading sub-heading">
        {t.chartPage.planetList.heading}
      </h2>
      <ul ref={listRef} aria-labelledby="planet-list-title" className="planet-list-grid mt-3" data-short={short ? "" : undefined}>
        {rows.map((r) => (
          <li key={r.code}>
            <Link href={planetHref(r.code)} className="planet-row">
              <span className="planet-row-text">{short ? r.short : r.text}</span>
              {/* The full row, invisible and out of the flow: measured to decide when to use short names. */}
              <span className="planet-row-measure" aria-hidden="true">
                {r.text}
              </span>
              <svg aria-hidden="true" viewBox="0 0 16 16" className="planet-row-chevron">
                <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
