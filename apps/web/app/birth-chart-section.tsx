"use client";

// "Birth chart", the first section of the chart page (step 0.5.1, design spec §6.3; drawn charts 0.5.2,
// §7, D-143; house cards 0.5.4, D-154; one centred column 0.5.5, D-158). Since step 0.5.5.1 (D-164,
// D-165) the section has two layouts, switched by CSS alone at 68rem = 1088 px (`.pair-only` /
// `.single-only` in globals.css; the same markup on the server and in the browser):
// - Wide screens (≥ 1088 px, where two 440 px charts fit beside the contents column): LEFT-ALIGNED,
//   912 px wide. Eyebrow + h1 + one-liner → ONE shared caption "<date>, <time> · <place>" → Rasi (D1)
//   on the left ("Rasi (D-1)" + "your main chart", the drawing, its gold note) and Navamsa (D9) on the
//   right (a native select as its title, listing every divisional chart in two groups since 0.6.1.3,
//   with "read alongside your main chart" beside it; the drawing;
//   its gold note), 440 px each, 32 px apart → the hint centred under both → South | North, 440 px,
//   centred → "How to read your chart ›" → the three fact tiles in one row across both charts. No Rasi | Navamsa switch.
// - Narrower screens: one chart at a time, as in 0.5.5: caption → the shown chart's title → the chart →
//   hint → Rasi (D1) | Navamsa (D9) → South | North → the shown chart's note → guide link → tiles.
//   ("Compare charts · Coming soon" was removed in 0.9.7a, D-299; nothing in its place until 1.1.5.) Both charts stay in the page, stacked in one grid cell with the other one invisible
//   (visibility, not display: invisible things take no clicks, no focus and are not read out), and both
//   notes likewise, so switching D1 / D9 or South / North never moves anything below (D-148, D-149).
// Every box of both charts opens its house card (chart-boxes.tsx; D9 cards show the D9 facts only).
// - Step 0.6.1.1 (D-167, D-168, spec §6.3, §7.5): the right (second) chart can be any built divisional
//   chart. Wide screens: its title select lists them in two option groups ("Shodashavarga", "Additional
//   charts", a group shown only when it has charts) + the disabled coming-soon line. Narrower screens:
//   the switch reads "Rasi (D1) | <chosen chart>" with a small ▾ INSIDE the second half (0.6.1.1.A,
//   D-170): its 44 px area is a native select laid over it (accessible name "Choose the second chart"),
//   so a tap there opens the platform's own list; a double-tap anywhere on the second half opens it too;
//   a single tap elsewhere switches to the chart. Choosing a chart also shows it. Choosing changes only the right chart
//   (drawing, centre name, note); Rasi stays. Every second chart's note is in the page, stacked in one
//   grid cell, so changing the choice never moves anything below.
// - The right chart ALWAYS opens on the Navamsa (a new chart, the sample, a refresh, a profile): the
//   choice lives in this component's state only, never stored, never in the address (D-167 item 4).
// - Step 0.6.3.3.2 (D-208, spec §7.5): a third group "Today's sky" holds "Transits (today)": the same
//   drawings fed `transitChart(result)` (today's signs from `transits.positions`, the birth Lagna as the
//   1st house), its own gold note with the calculation date, boxes opening D1 house cards at "In today's
//   sky". Still never stored; the page still opens on the Navamsa.
// - The page always opens on D1; the D1 / D9 choice is not remembered (D-143 item 2).
// - The one-liner under the heading follows South / North (0.9.7a, D-299), on two lines since 0.9.7a.1
//   (D-300): `oneLinerPlace` ("A map of the sky … seen from <place>."), then on its own line `oneLinerSouth`
//   (each box is a sign) or `oneLinerNorth` (each box is a house); the same in the phones' "i". Since
//   0.9.7a.1.A (D-301) both sentences sit in one grid cell (`.one-liner-styles`), the other one invisible and
//   aria-hidden, so the line keeps the taller one's height and switching never moves the page.
// - South / North is the ONE remembered style ("chartStyle"), the same as the form's Chart style
//   cards (components/chart-style-store.ts, D-143 item 1).
// - The fact tiles are always the D1 birth facts (D-143 item 6).
// - Phones (< 640 px, step 0.7.5.1, spec §6.13): one title block (eyebrow, h1 with the one-liner in an
//   "i", then `titleBlock`: for the sample its date-and-place line, note and "Make your own chart"); the
//   caption above the chart is not shown (the date and place are already in the title block or the
//   details bar), and the three fact tiles sit in one row
//   (label 11 px, value Fraunces 19, long values wrap).

import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import type { ChartResponse } from "@jathag/api";
import { fill } from "@/lib/chart-format";
import {
  chartAriaLabel,
  chartCaption,
  chartCentreName,
  chartTitle,
  DEFAULT_SECOND,
  SECOND_CHART_GROUPS,
  type ChartKind,
  type ChartStyleName,
  switchLabelLayout,
  transitChart,
  type SecondKind,
} from "@/lib/drawn-chart";
import { birthClockFormatter } from "@/lib/date-format";
import type { Messages } from "@/lib/i18n";
import { richText } from "@/lib/i18n";
import { longestWordEm, moonFacts, tileRowStackAt } from "@/lib/south-chart";
import { setChartStyle, useChartStyle } from "@/components/chart-style-store";
import { setShownSecond } from "@/components/second-chart-store";
import { InfoPopup } from "@/components/info-popup";
import { ChartWords } from "./chart-words";
import { Notice } from "@/components/notice";
import { Toggle } from "@/components/toggle";
import { secondHalfTap } from "@/lib/double-tap";
import { useCardHost } from "./card-host";
import { ChartBoxes } from "./chart-boxes";
import { ChartSection } from "./list-bits";
import { NorthChart } from "./north-chart";
import { SouthChart, type ActiveBox } from "./south-chart";

/** Every chart the second (right) chart can show, in the dropdown's order. */
const SECOND_KINDS: readonly SecondKind[] = SECOND_CHART_GROUPS.flatMap((g) => g.kinds);
/** Which half of the narrow screens' chart-type switch is shown. */
type Shown = "d1" | "second";

/** Opens a select's own list (showPicker, where the browser has it; otherwise the select gets focus, and
 *  the arrow keys or a further tap on the ▾ open it). */
function openList(select: HTMLSelectElement | null) {
  if (!select) return;
  try {
    if (typeof select.showPicker === "function") {
      select.showPicker();
      return;
    }
  } catch {
    // not allowed here (no user gesture, or not supported for selects): fall through
  }
  select.focus();
}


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
  skyDate = "",
}: {
  /** For "transits": `transitChart(result)`. */
  chart: ChartResponse["chart"];
  kind: ChartKind;
  style: ChartStyleName;
  birth: ChartBirth;
  t: Messages;
  /** The chart page: every box opens its house card (0.5.4) through the page's card host. */
  boxes?: boolean;
  /** The transit chart's date ("4 Dec 2026"), for its screen-reader sentence. */
  skyDate?: string;
}) {
  const label = chartAriaLabel(chart, kind, style, birth, t.chart, skyDate);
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

/** Every chart a note box can show, Rasi first. */
const NOTE_KINDS: readonly ChartKind[] = ["d1", ...SECOND_KINDS];

/**
 * A note box (spec §6.3, §7.5, D-170): every chart's note in ONE grid cell, only `shown` visible (the others
 * keep their room, are invisible and not read out), so the box is always as tall as the tallest note.
 * Used under both wide charts and once on narrower screens, so all of them have the same height.
 */
/**
 * The chosen chart's name in the switch's second half (spec §7.5 "Long names", D-172): always in full.
 * The CSS sets its size to min(14 px, the half's content width ÷ the name's width in em) with a container
 * query, so it shrinks only as far as the phone needs; a very long name puts "(Dn)" on a second line.
 */
function SwitchName({ label }: { label: string }) {
  const layout = switchLabelLayout(label);
  const style = { "--name-em": layout.em.toFixed(3) } as CSSProperties;
  if (layout.lines.length === 1) return <span className="switch-name" style={style}>{label}</span>;
  return (
    <span className="switch-name" data-lines="2" style={style}>
      <span className="block">{layout.lines[0]}</span> <span className="block">{layout.lines[1]}</span>
    </span>
  );
}

function NoteStack({ shown, className, noteFor }: { shown: ChartKind; className: string; noteFor: (k: ChartKind) => ReactNode }) {
  return (
    <div className={`chart-notes ${className}`}>
      {NOTE_KINDS.map((k) => (
        <Notice key={k} className={k === shown ? "chart-note" : "chart-note chart-note-off"}>
          {noteFor(k)}
        </Notice>
      ))}
    </div>
  );
}

/** The second chart's options: the groups that have charts (native option groups), nothing after them
 *  (the coming-soon line went in 0.6.1.3, D-176). Shared by the wide title select and the phone arrow. */
function SecondOptions({ t }: { t: Messages }) {
  const n = t.chartPage.chart.titles;
  const groupLabel = { shodashavarga: n.groupShodashavarga, additional: n.groupAdditional, sky: n.groupSky };
  return (
    <>
      {SECOND_CHART_GROUPS.filter((g) => g.kinds.length > 0).map((g) => (
        <optgroup key={g.id} label={groupLabel[g.id]}>
          {g.kinds.map((k) => (
            <option key={k} value={k}>
              {chartTitle(k, t.chart)}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

/** The title above one chart. D1: "Rasi (D-1)" + "your main chart". The second chart: on wide screens a
 *  native select (every chart in its two groups) + "read alongside
 *  your main chart"; on narrower screens the plain name of the chosen chart ("Dasamsa (D-10)"). */
export function ChartColumnTitle({ kind, t, onPick }: { kind: ChartKind; t: Messages; onPick?: (k: SecondKind) => void }) {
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
        <select
          className="form-input form-select chart-second-select"
          aria-label={n.second}
          aria-describedby={subId}
          value={kind}
          onChange={(e) => onPick?.(e.target.value as SecondKind)}
        >
          <SecondOptions t={t} />
        </select>
      </span>
      {/* "today's sky over your houses" for the transit chart (D-209), else "read alongside your main chart" */}
      <span id={subId} className="chart-col-sub pair-only">
        {kind === "transits" ? n.transitsSub : n.d9Sub}
      </span>
      <h2 className="chart-col-name single-only">{kind === "d9" ? n.d9 : chartTitle(kind, t.chart)}</h2>
    </div>
  );
}

export function BirthChartSection({
  result,
  birth,
  heading,
  place,
  t,
  titleBlock = null,
}: {
  result: ChartResponse;
  /** For the caption above the chart (and its screen-reader sentence): date, time and the place shown. */
  birth: ChartBirth;
  heading: string;
  /** "Chennai" for the one-liner */
  place: string;
  t: Messages;
  /** Phones: shown right under the h1 (the sample's date line, note and "Make your own chart"). */
  titleBlock?: ReactNode;
}) {
  const c = t.chartPage.chart;
  const [shown, setShown] = useState<Shown>("d1");
  const [second, setSecond] = useState<SecondKind>(DEFAULT_SECOND);
  // The download pop-up and image use the second chart shown (step 0.8.4.1; page memory only).
  useEffect(() => setShownSecond(second), [second]);
  const style = useChartStyle();
  const host = useCardHost();
  const guideRef = useRef<HTMLButtonElement>(null);
  const chart = result.chart;
  // Today's sky (0.6.3.3.2): the transit drawing's chart and the calculation moment on the clock at birth.
  const skyChart = useMemo(() => transitChart(result), [result]);
  const skyDate = useMemo(
    () => birthClockFormatter(result.clock.utcOffsetSeconds, t.lists.monthsShort)(result.transits.asOf),
    [result, t],
  );
  const moon = moonFacts(chart, t.chart);
  const lagna = t.chart.signs[chart.bodies.La.sign - 1]!;
  const facts = [
    { key: "lagna", label: c.facts.lagna, short: c.factsPhone.lagna, value: lagna, info: c.info.lagna, align: "start" as const },
    { key: "moon", label: c.facts.moon, short: c.factsPhone.moon, value: moon.sign, info: c.info.moon, align: "start" as const },
    { key: "star", label: c.facts.star, short: c.factsPhone.star, value: moon.nakshatra, pada: moon.pada, info: c.info.star, align: "end" as const },
  ];

  const shownKind: ChartKind = shown === "d1" ? "d1" : second;
  const arrowRef = useRef<HTMLSelectElement>(null);
  const lastTap = useRef(0);
  // A double-tap on the second half opens the list (lib/double-tap.ts); the first tap has already switched
  // to the chart as usual.
  const onSecondTap = (e: ReactMouseEvent<HTMLButtonElement>) => {
    const tap = secondHalfTap(lastTap.current, e.timeStamp, e.detail);
    lastTap.current = tap.last;
    if (tap.open) openList(arrowRef.current);
  };
  const secondLabel = second === "d9" ? c.types.d9 : chartCentreName(second, t.chart);
  const noteText = (k: ChartKind) =>
    k === "d1" ? c.rasiNotice : k === "d9" ? c.navamsaNotice : k === "transits" ? fill(c.transitsNotice, { date: skyDate }) : c.vargaNotices[k];
  const noteFor = (k: ChartKind) =>
    richText(noteText(k), (part, key) => (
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
    <ChartSection
      id="chart"
      level={1}
      eyebrow={c.eyebrow}
      heading={heading}
      intro={
        <>
          {fill(c.oneLinerPlace, { place })}
          {/* Both sentences in one grid cell, the other one invisible (0.9.7a.1.A, D-301): the line is always
              as tall as the taller of the two, so switching South | North never moves anything below. */}
          <span className="one-liner-styles">
            <span className={style === "north" ? "one-liner-off" : undefined} aria-hidden={style === "north" ? true : undefined}>
              {c.oneLinerSouth}
            </span>
            <span className={style === "north" ? undefined : "one-liner-off"} aria-hidden={style === "north" ? undefined : true}>
              {c.oneLinerNorth}
            </span>
          </span>
        </>
      }
      infoLabel={t.chartPage.aboutSection}
      afterHeading={titleBlock}
      className="birth-chart"
    >
      {/* The caption (each drawing's aria-label says the same, so it is hidden from screen readers).
          Not on phones: the date and place are already in the title block or the details bar (0.7.5.1). */}
      <p className="chart-caption max-sm:hidden" aria-hidden="true">
        {chartCaption(birth, t.chart)}
      </p>
      <div className="chart-pair">
        {(["d1", "second"] as const).map((col) => {
          const k: ChartKind = col === "d1" ? "d1" : second;
          return (
            <div key={col} className={col === shown ? "chart-col" : "chart-col chart-col-off"} data-chart={k} data-column={col}>
              <ChartColumnTitle kind={k} t={t} onPick={setSecond} />
              <div className="birth-chart-drawing">
                <ChartDrawing chart={k === "transits" ? skyChart : chart} kind={k} style={style} birth={birth} t={t} boxes skyDate={skyDate} />
              </div>
              {/* Wide screens: under each chart ALL the notes in one grid cell, only its own visible, so both
                  boxes are as tall as the tallest note and always line up (D-170). */}
              <NoteStack shown={k} className="pair-only" noteFor={noteFor} />
            </div>
          );
        })}
      </div>
      <p className="chart-hint">
        <span className="chart-hint-tap">{c.hintTap}</span>
        <span className="chart-hint-click">{c.hintClick}</span>
      </p>
      <div className="birth-chart-controls">
        {/* "Rasi (D1) | <chosen chart>" with a small ▾ inside the second half (D-170). The ▾ area is a
            native select ("Choose the second chart") laid invisibly over the right 44 px of that half, so a
            tap there opens the platform's own grouped list, and keyboard and screen-reader users meet a
            normal select. A double-tap anywhere on the second half also opens it (openList). */}
        <div className="chart-type-row single-only">
          <Toggle
            label={c.types.label}
            options={[
              { value: "d1", label: c.types.d1 },
              { value: "second", label: secondLabel },
            ]}
            value={shown}
            onChange={setShown}
            className="chart-switch"
            extras={{
              second: {
                className: "chart-second-half",
                label: <SwitchName label={secondLabel} />,
                after: (
                  <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" className="chart-arrow-icon">
                    <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ),
                onClick: onSecondTap,
              },
            }}
          />
          <select
            ref={arrowRef}
            className="chart-arrow-select"
            aria-label={c.titles.secondArrow}
            value={second}
            onChange={(e) => {
              setSecond(e.target.value as SecondKind);
              setShown("second");
            }}
          >
            <SecondOptions t={t} />
          </select>
        </div>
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
      {/* Narrower screens: the shown chart's note, the same stack, so switching moves nothing. */}
      <NoteStack shown={shownKind} className="single-only" noteFor={noteFor} />
      <div className="chart-guide-row">
        <button ref={guideRef} type="button" className="advanced-toggle guide-link" aria-haspopup="dialog" onClick={openGuide}>
          {c.guideLink}
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" className="guide-chevron">
            <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {/* Phones: one row of three, stacked only where a long name would need less than 12 px (D-309).
          A tile = 18 px padding + 2 px border + the value's 4 px right padding around the value's room. */}
      <ul className="fact-tiles" style={{ "--stack-at": `${tileRowStackAt(facts.map((f) => f.value), 24)}px` } as CSSProperties}>
        {facts.map((f) => (
          <li key={f.key} className="fact-tile">
            <p className="fact-tile-label text-[12px] leading-4 font-semibold tracking-[0.06em] text-muted uppercase">
              {/* Phones: the short labels (D-248). */}
              {f.short === f.label ? (
                f.label
              ) : (
                <>
                  <span className="max-sm:hidden">{f.label}</span>
                  <span className="sm:hidden">{f.short}</span>
                </>
              )}
            </p>
            {/* The value's room is a size container (phones), so a long name shrinks to fit its widest word
                instead of breaking inside it (0.9.7a, D-251). Not the tile itself: a container would hold the
                "i" pop-up's floating panel. */}
            <div className="fact-tile-room">
              <p
                className="fact-tile-value mt-1 font-display text-[20px] leading-7"
                style={{ "--word-em": longestWordEm(f.value).toFixed(3) } as CSSProperties}
              >
                {f.value}
                {f.pada && <span className="hidden lg:inline"> {f.pada}</span>}
              </p>
            </div>
            {/* The "i" sits in the tile's top-right corner, so the value has the tile's full width. */}
            <div className="fact-tile-info">
              <InfoPopup label={f.info.label} title={f.info.title} body={f.info.body} more={f.info.more} align={f.align} />
            </div>
          </li>
        ))}
      </ul>
      <ChartWords result={result} t={t} />
    </ChartSection>
  );
}
