"use client";

// Tapping the drawn chart (step 0.5.3, D-151 item 4, FR-CH-04), South and North, D1 and D9.
// - Mouse (fine pointer): every planet's letters (and "La") are an SVG link to its planet page
//   (app/south-chart.tsx, app/north-chart.tsx); a plain click moves there inside the app (no reload, so the
//   chart result in memory is reused); Ctrl/Cmd/middle click keep the browser's own "new tab".
// - Touch and pen (coarse pointer): a tap on a box opens a small pop-up anchored to that box, listing its
//   bodies as 44 px rows ("Saturn (R)", "Moon"), each a link to its page. An empty box does nothing;
//   Esc, a tap outside or a tap on the same box again closes it; another box switches to that box.
//   The pop-up floats (position: fixed, kept inside the screen), so nothing moves and the page never gets
//   wider; focus moves into it and goes back where it was on close (spec §3.8).
// The drawing keeps role="img" with its full sentence for screen readers (its links are not in the tab
// order, tabIndex -1); keyboard users reach every page through the planet list and the planet table.
// The listeners sit on the <svg> itself (no wrapper), so the chart block keeps exactly its size (D-148).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { ChartResponse } from "@jathag/api";
import { fill } from "@/lib/chart-format";
import { boxAt, boxBodies, boxRect, boxSign, DRAWING, tapPopupPosition, type TapBox } from "@/lib/chart-taps";
import type { BodyCode, ChartKind, ChartStyleName } from "@/lib/drawn-chart";
import type { Messages } from "@/lib/i18n";

export function ChartTaps({
  svgRef,
  chart,
  kind,
  style,
  planetHref,
  t,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  chart: ChartResponse["chart"];
  kind: ChartKind;
  style: ChartStyleName;
  planetHref: (code: BodyCode) => string;
  t: Messages;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<TapBox | null>(null);
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef<string>("");
  const returnFocus = useRef<HTMLElement | null>(null);

  // A switch of chart or style closes the pop-up (its box is gone).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the drawing under it changed
    setOpen(null);
  }, [kind, style]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onDown = (e: PointerEvent) => {
      lastPointer.current = e.pointerType;
    };
    const onClick = (e: MouseEvent) => {
      const touch = lastPointer.current ? lastPointer.current !== "mouse" : window.matchMedia("(pointer: coarse)").matches;
      const link = (e.target as Element | null)?.closest?.("a");
      if (!touch) {
        if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const href = link.getAttribute("href");
        if (!href) return;
        e.preventDefault();
        router.push(href);
        return;
      }
      e.preventDefault(); // a tap on letters opens the box's pop-up, never the page straight away
      const m = svg.getScreenCTM();
      if (!m) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      const box = boxAt(style, p.x, p.y);
      const current = open;
      if (!box || boxBodies(chart, kind, box, t.chart).length === 0 || (current && current.id === box.id)) {
        setOpen(null);
        return;
      }
      if (!current) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(box);
    };
    svg.addEventListener("pointerdown", onDown);
    svg.addEventListener("click", onClick);
    return () => {
      svg.removeEventListener("pointerdown", onDown);
      svg.removeEventListener("click", onClick);
    };
  }, [svgRef, style, kind, chart, t, router, open]);

  // Place it before it is painted, under (or above) its box, and keep it there while the page scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    const placeIt = () => {
      const svg = svgRef.current;
      const panel = panelRef.current;
      if (!svg || !panel) return;
      const s = svg.getBoundingClientRect();
      const k = s.width / DRAWING;
      const r = boxRect(open);
      const box = { top: s.top + r.y * k, bottom: s.top + (r.y + r.height) * k, left: s.left + r.x * k };
      setPlace(tapPopupPosition(box, { width: document.documentElement.clientWidth, height: window.innerHeight }, panel.offsetHeight));
    };
    placeIt();
    window.addEventListener("scroll", placeIt, { passive: true, capture: true });
    window.addEventListener("resize", placeIt);
    return () => {
      window.removeEventListener("scroll", placeIt, { capture: true });
      window.removeEventListener("resize", placeIt);
    };
  }, [open, svgRef]);

  // Focus moves into the pop-up once it is placed (it is invisible until then).
  const placed = place !== null;
  useEffect(() => {
    if (open && placed) panelRef.current?.focus({ preventScroll: true });
  }, [open, placed]);

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the next pop-up starts unplaced
      setPlace(null);
      return;
    }
    const close = (giveBack: boolean) => {
      setOpen(null);
      if (giveBack) returnFocus.current?.focus({ preventScroll: true });
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || svgRef.current?.contains(target)) return; // the svg decides itself
      close(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, svgRef]);

  if (!open) return null;
  const c = t.chartPage.chartTap;
  const bodies = boxBodies(chart, kind, open, t.chart);
  const sign = t.chart.signs[boxSign(chart, kind, open, t.chart) - 1]!;
  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={fill(c.label, { sign })}
      tabIndex={-1}
      className="tap-popup"
      style={place ?? { visibility: "hidden" }}
      data-box={`${open.style}-${open.id}`}
    >
      <p className="tap-popup-title" aria-hidden="true">
        {fill(c.label, { sign })}
      </p>
      <ul>
        {bodies.map((b) => (
          <li key={b.code}>
            <Link href={planetHref(b.code)} className="tap-row" onClick={() => setOpen(null)}>
              {fill(b.retrograde ? c.rowRetrograde : c.row, { planet: t.chart.bodies[b.code] })}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
