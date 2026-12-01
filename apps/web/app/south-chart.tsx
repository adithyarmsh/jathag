// The South Indian chart (step 0.5.2, design spec §7.1, D-101, D-143), Rasi (D1) or Navamsa (D9),
// drawn as one SVG (400 × 400 units, scaled to its width) from lib/south-chart.ts. Colours come only
// from the theme tokens (CSS classes in globals.css), so it follows light and dark. role="img" with a
// full sentence; the planet table stays the text version (NFR-ACC-01).
// The centre shows only the chart's name, "Rasi (D1)", "Navamsa (D9)", "Dasamsa (D10)" … (D-148 item 3, D-154 item 7); the chart name, date,
// time and place are the caption ABOVE the drawing (birth-chart-section.tsx), the same for both styles.
// Step 0.5.4 (D-154, spec §7.4): every box opens its house card (app/chart-boxes.tsx). `active` = the box
// under the mouse, focused by keyboard or open: it is drawn once more on top, lifted (×1.03) with a gold
// outline (motion 2; no lift with reduced motion). Decoration only, so it is aria-hidden.

import { useId, type Ref } from "react";
import type { ChartResponse } from "@jathag/api";
import type { ChartKind } from "@/lib/drawn-chart";
import { CELL, centreLineYs, centreNameLayout, CHART_SIZE, HOUSE_FONT, HOUSE_POS, LAGNA_MARK, SIGN_FONT, SIGN_POS, southChartBoxes, type ChartBox } from "@/lib/south-chart";
import type { Messages } from "@/lib/i18n";

/** The box drawn on top: its house (1–12) and why (keyboard focus adds the focus ring). */
export interface ActiveBox {
  house: number;
  focus: boolean;
}

export function SouthChart({
  chart,
  kind,
  centre,
  label,
  t,
  active,
  svgRef,
}: {
  chart: ChartResponse["chart"];
  kind: ChartKind;
  /** "Rasi (D1)" / "Navamsa (D9)" / "Dasamsa (D10)" */
  centre: string;
  /** The screen-reader sentence (with the date, time and place) */
  label: string;
  t: Messages["chart"];
  active?: ActiveBox | null;
  svgRef?: Ref<SVGSVGElement>;
}) {
  const boxes = southChartBoxes(chart, t, kind);
  const centreLayout = centreNameLayout(centre);
  const centreYs = centreLineYs(centreLayout);
  const clip = `chart-clip-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const lifted = active ? boxes.find((b) => b.house === active.house) : undefined;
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
          <SouthBox box={box} />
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
      {/* A very long name puts "(Dn)" on a second line (spec §7.5 "Long names", D-172) */}
      <text x={CHART_SIZE / 2} y={centreYs[0]} textAnchor="middle" fontSize={centreLayout.fontSize} className="chart-title fill-ink font-display" data-centre="name" data-lines={centreLayout.lines.length > 1 ? centreLayout.lines.length : undefined}>
        {centreLayout.lines.length === 1
          ? centre
          : centreLayout.lines.map((line, i) => (
              <tspan key={line} x={CHART_SIZE / 2} y={centreYs[i]}>
                {line}
              </tspan>
            ))}
      </text>
      {lifted && (
        <g transform={`translate(${lifted.col * CELL} ${lifted.row * CELL})`} aria-hidden="true">
          <g key={lifted.house} className="chart-box-lift" data-lift={lifted.house} data-focus={active?.focus ? "" : undefined}>
            <rect x={0} y={0} width={CELL} height={CELL} rx={4} className="chart-lift-paper" />
            <SouthBox box={lifted} />
            <rect x={0.75} y={0.75} width={CELL - 1.5} height={CELL - 1.5} rx={4} className="chart-lift-outline" />
          </g>
        </g>
      )}
    </svg>
  );
}

/** One box's contents, relative to its top-left corner. */
function SouthBox({ box }: { box: ChartBox }) {
  return (
    <>
      {box.isLagna && <rect x={0.5} y={0.5} width={CELL - 1} height={CELL - 1} className="chart-lagna-fill" />}
      {box.isLagna && <path d={`M0 ${LAGNA_MARK}L${LAGNA_MARK} 0`} className="chart-lagna-mark" />}
      <text x={SIGN_POS.x} y={SIGN_POS.y} fontSize={SIGN_FONT} className="fill-muted">
        {box.signName}
      </text>
      <text x={HOUSE_POS.x} y={HOUSE_POS.y} fontSize={HOUSE_FONT} textAnchor="end" className="fill-muted">
        {box.houseLabel}
      </text>
      {box.layout.labels.map((l) => (
        <text
          key={l.code}
          x={l.x}
          y={l.y}
          fontSize={box.layout.fontSize}
          fontWeight={l.code === "La" ? 600 : 500}
          className={l.code === "La" ? "fill-accent-text" : "fill-ink"}
          data-code={l.code}
        >
          {l.text}
        </text>
      ))}
    </>
  );
}
