"use client";

// Every box of the drawn chart opens its house card (step 0.5.4, D-154 item 2, spec §7.4, FR-CH-04),
// South and North, D1 and D9.
// - Pointer: the listeners sit on the <svg> itself (no wrapper, so the chart block keeps its size, D-148).
//   A mouse over a box lifts it with a gold outline (the drawing draws it, `onActive`); a click or tap on
//   a box opens the card for that house (the South centre is no box).
// - Keyboard and screen readers: the drawing stays ONE image (role="img", its full sentence). After it come
//   twelve real buttons, one per house, in house order (the Lagna's house first, then 2nd … 12th), named
//   "1st house, Leo: Lagna, Jupiter and Venus" (D9: "Navamsa 1st house, …", in a group named "Houses of
//   the Navamsa chart", so the two charts' buttons differ when both are shown, step 0.5.5.1). They are
//   visually hidden; the focused one is shown on the
//   drawing itself (its box lifted with the focus ring), and Enter / Space opens its card.
// - The card itself, its history entry and closing are app/card-host.tsx's (step 0.5.5: the planet table
//   opens the same cards). It grows from the box and shrinks back into the box of the house it shows at
//   that moment; focus returns to that house's button.
// - The transit chart (step 0.6.3.3.2, D-208, `chart` = `transitChart(result)`): its boxes open the D1
//   house card of the same house (no card kind of its own) with "In today's sky" scrolled into view; its
//   buttons are named "Transits 1st house, …". The card remembers it came from this drawing (`drawn`), so
//   this drawing's box stays lifted, not the Rasi's.

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { ChartResponse } from "@jathag/api";
import { boxOnScreen } from "@/lib/card-motion";
import { boxOfHouse, boxRect, DRAWING, houseAt } from "@/lib/chart-taps";
import { fill } from "@/lib/chart-format";
import { isVarga, vargaName, type ChartKind, type ChartStyleName } from "@/lib/drawn-chart";
import { boxBodiesText } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import { useCardHost } from "./card-host";
import type { ActiveBox } from "./south-chart";

const HOUSES = Array.from({ length: 12 }, (_, i) => i + 1);

/** "Houses of the Rasi chart" / "… Navamsa chart" / "… Dasamsa chart" / "… Transits chart". */
function groupLabel(kind: ChartKind, t: Messages): string {
  const c = t.chartPage.chart;
  if (kind === "d9") return c.boxesLabelD9;
  if (kind === "transits") return c.boxesLabelTransits;
  if (isVarga(kind)) return fill(c.boxesLabelVarga, { chart: vargaName(kind, t.chart) });
  return c.boxesLabel;
}

export function ChartBoxes({
  svgRef,
  chart,
  kind,
  style,
  t,
  onActive,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  chart: ChartResponse["chart"];
  kind: ChartKind;
  style: ChartStyleName;
  t: Messages;
  onActive: (active: ActiveBox | null) => void;
}) {
  const host = useCardHost();
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const keysRef = useRef<HTMLDivElement>(null);

  // The house card opened from this drawing keeps its box lifted while open.
  const opened = host?.opened && host.opened.origin === "box" && host.opened.drawn === kind ? host.opened.house : null;
  const busy = host?.busy ?? false;

  // What the drawing lifts: the open card's box, else the focused one, else the one under the mouse.
  useEffect(() => {
    const house = opened ?? (busy ? null : (focused ?? hover));
    onActive(house === null ? null : { house, focus: opened === null && focused === house });
  }, [opened, busy, focused, hover, onActive]);

  // A switch of chart or style: nothing is hovered any more.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the drawing under the mouse changed
    setHover(null);
  }, [kind, style]);

  const openCard = useCallback(
    (house: number) => {
      if (!host) return;
      const sky = kind === "transits";
      host.openHouse({
        kind: sky ? "d1" : kind,
        drawn: kind,
        sky,
        house,
        origin: "box",
        source: (h) => {
          const svg = svgRef.current;
          if (!svg) return null;
          const r = svg.getBoundingClientRect();
          if (r.width === 0) return null;
          return boxOnScreen(boxRect(boxOfHouse(chart, kind, style, h)), { left: r.left, top: r.top, width: r.width, height: r.height }, DRAWING);
        },
        focusBack: (h) => keysRef.current?.querySelector<HTMLButtonElement>(`[data-house="${h}"]`) ?? null,
      });
    },
    [host, kind, style, chart, svgRef],
  );

  // Pointer: hover and click on the drawing itself.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const at = (e: MouseEvent) => {
      const m = svg.getScreenCTM();
      if (!m) return null;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return houseAt(chart, kind, style, p.x, p.y);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const h = at(e);
      setHover(h);
      svg.style.cursor = h === null ? "" : "pointer";
    };
    const onLeave = () => {
      setHover(null);
      svg.style.cursor = "";
    };
    const onClick = (e: MouseEvent) => {
      const h = at(e);
      if (h !== null) openCard(h);
    };
    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerleave", onLeave);
    svg.addEventListener("click", onClick);
    return () => {
      svg.removeEventListener("pointermove", onMove);
      svg.removeEventListener("pointerleave", onLeave);
      svg.removeEventListener("click", onClick);
    };
  }, [svgRef, chart, kind, style, openCard]);

  return (
    <div ref={keysRef} className="chart-box-keys" role="group" aria-label={groupLabel(kind, t)}>
      {HOUSES.map((h) => (
        <button
          key={h}
          type="button"
          className="chart-box-key"
          data-house={h}
          onFocus={(e) => setFocused(e.currentTarget.matches(":focus-visible") ? h : null)}
          onBlur={() => setFocused((f) => (f === h ? null : f))}
          onClick={() => openCard(h)}
        >
          {boxBodiesText(chart, kind, h, t)}
        </button>
      ))}
    </div>
  );
}
