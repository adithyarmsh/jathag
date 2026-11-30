// The South Indian chart (step 0.5.2, design spec §7.1, D-101, D-143), Rasi (D1) or Navamsa (D9),
// drawn as one SVG (400 × 400 units, scaled to its width) from lib/south-chart.ts. Colours come only
// from the theme tokens (CSS classes in globals.css), so it follows light and dark. role="img" with a
// full sentence; the planet table stays the text version (NFR-ACC-01). With `linkFor` (the chart page,
// step 0.5.3, D-151 item 4) every planet's letters are an SVG link to its planet page, kept out of the tab
// order (keyboard users have the planet list and the table); app/chart-taps.tsx handles clicks and taps.
// The centre shows only "Rasi" or "Navamsa" (D-148 item 3); the chart name, date, time and place are the
// caption ABOVE the drawing (birth-chart-section.tsx), the same for both styles.

import { useId, type ReactNode, type Ref } from "react";
import type { ChartResponse } from "@jathag/api";
import type { BodyCode, ChartKind } from "@/lib/drawn-chart";
import { CELL, CENTRE_NAME_FONT, CENTRE_NAME_Y, CHART_SIZE, HOUSE_FONT, HOUSE_POS, LAGNA_MARK, SIGN_FONT, SIGN_POS, southChartBoxes } from "@/lib/south-chart";
import type { Messages } from "@/lib/i18n";

export function SouthChart({
  chart,
  kind,
  centre,
  label,
  t,
  linkFor,
  svgRef,
}: {
  chart: ChartResponse["chart"];
  kind: ChartKind;
  /** "Rasi" / "Navamsa" */
  centre: string;
  /** The screen-reader sentence (with the date, time and place) */
  label: string;
  t: Messages["chart"];
  /** The planet page of a body (step 0.5.3); without it the letters are plain text. */
  linkFor?: (code: BodyCode) => string;
  svgRef?: Ref<SVGSVGElement>;
}) {
  const boxes = southChartBoxes(chart, t, kind);
  const clip = `chart-clip-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg ref={svgRef} viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`} role="img" aria-label={label} className="drawn-chart block h-auto w-full font-sans" data-style="south" data-kind={kind}>
      <defs>
        <clipPath id={clip}>
          <rect x={0} y={0} width={CHART_SIZE} height={CHART_SIZE} rx={10} />
        </clipPath>
      </defs>
      <rect x={0.5} y={0.5} width={CHART_SIZE - 1} height={CHART_SIZE - 1} rx={10} className="chart-paper" />
      <g clipPath={`url(#${clip})`}>
      {boxes.map((box) => (
        <g key={box.sign} transform={`translate(${box.col * CELL} ${box.row * CELL})`} data-sign={box.sign} data-house={box.house}>
          {box.isLagna && <rect x={0.5} y={0.5} width={CELL - 1} height={CELL - 1} className="chart-lagna-fill" />}
          {box.isLagna && <path d={`M0 ${LAGNA_MARK}L${LAGNA_MARK} 0`} className="chart-lagna-mark" />}
          <text x={SIGN_POS.x} y={SIGN_POS.y} fontSize={SIGN_FONT} className="fill-muted">
            {box.signName}
          </text>
          <text x={HOUSE_POS.x} y={HOUSE_POS.y} fontSize={HOUSE_FONT} textAnchor="end" className="fill-muted">
            {box.houseLabel}
          </text>
          {box.layout.labels.map((l) => (
            <PlanetLetters key={l.code} code={l.code} href={linkFor?.(l.code)}>
              <text
                x={l.x}
                y={l.y}
                fontSize={box.layout.fontSize}
                fontWeight={l.code === "La" ? 600 : 500}
                className={l.code === "La" ? "fill-accent-text" : "fill-ink"}
                data-code={l.code}
              >
                {l.text}
              </text>
            </PlanetLetters>
          ))}
        </g>
      ))}
      {/* The grid: outer lines are the frame; the middle 2 × 2 is the centre, in the raised colour */}
      <rect x={CELL} y={CELL} width={2 * CELL} height={2 * CELL} className="chart-centre" />
      <path
        d={`M${CELL} 0V${CHART_SIZE}M${2 * CELL} 0V${CELL}M${2 * CELL} ${3 * CELL}V${CHART_SIZE}M${3 * CELL} 0V${CHART_SIZE}M0 ${CELL}H${CHART_SIZE}M0 ${2 * CELL}H${CELL}M${3 * CELL} ${2 * CELL}H${CHART_SIZE}M0 ${3 * CELL}H${CHART_SIZE}`}
        className="chart-line"
      />
      </g>
      <rect x={0.5} y={0.5} width={CHART_SIZE - 1} height={CHART_SIZE - 1} rx={10} className="chart-frame" />
      <text x={CHART_SIZE / 2} y={CENTRE_NAME_Y} textAnchor="middle" fontSize={CENTRE_NAME_FONT} className="chart-title fill-ink font-display" data-centre="name">
        {centre}
      </text>
    </svg>
  );
}

/**
 * A planet's letters: an SVG link to its page when there is one (out of the tab order: the drawing is one
 * image for screen readers and keyboards, D-151 item 4), else just the text.
 */
export function PlanetLetters({ code, href, children }: { code: BodyCode; href?: string; children: ReactNode }) {
  if (!href) return <>{children}</>;
  return (
    <a href={href} tabIndex={-1} className="chart-planet-link" data-link={code}>
      {children}
    </a>
  );
}
