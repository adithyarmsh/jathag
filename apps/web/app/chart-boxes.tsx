"use client";

// Every box of the drawn chart opens its house card (step 0.5.4, D-154 item 2, spec §7.4, FR-CH-04),
// South and North, D1 and D9. Replaces the 0.5.3 planet-letter links and phone box pop-up.
// - Pointer: the listeners sit on the <svg> itself (no wrapper, so the chart block keeps its size, D-148).
//   A mouse over a box lifts it with a gold outline (the drawing draws it, `onActive`); a click or tap on
//   a box opens the card for that house (the South centre is no box).
// - Keyboard and screen readers: the drawing stays ONE image (role="img", its full sentence). After it come
//   twelve real buttons, one per house, in house order (the Lagna's house first, then 2nd … 12th), named
//   "1st house, Leo: Lagna, Jupiter and Venus". They are visually hidden; the focused one is shown on the
//   drawing itself (its box lifted with the focus ring), and Enter / Space opens its card.
// - The card is a dialog (app/house-card.tsx), drawn into <body> so no moving section can shift it. Opening
//   adds a history entry (same address, nothing in it but a flag), so the browser's Back closes it; ✕, Esc
//   and a click outside go back that one step. The page behind does not scroll while it is open, so it is
//   at the same place when the card shrinks back; focus returns to the box's button.
// - A planet link inside the card first takes that step back (the card's entry), then opens the planet
//   page, so Back from the planet page returns to the chart at the same place (as the 0.5.3 links did).

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { ChartResponse } from "@jathag/api";
import { boxOnScreen, type Rect } from "@/lib/card-motion";
import { boxOfHouse, boxRect, DRAWING, houseAt } from "@/lib/chart-taps";
import type { BodyCode, ChartKind, ChartStyleName } from "@/lib/drawn-chart";
import { boxBodiesText, houseCardView } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import { listContext } from "@/lib/list-context";
import { HouseCard } from "./house-card";
import type { ActiveBox } from "./south-chart";

/** The flag in the card's history entry. */
export const CARD_STATE = "jathagHouseCard";

const HOUSES = Array.from({ length: 12 }, (_, i) => i + 1);

export function ChartBoxes({
  svgRef,
  result,
  kind,
  style,
  planetHref,
  t,
  onActive,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  result: ChartResponse;
  kind: ChartKind;
  style: ChartStyleName;
  planetHref: (code: BodyCode) => string;
  t: Messages;
  onActive: (active: ActiveBox | null) => void;
}) {
  const router = useRouter();
  const chart = result.chart;
  const ctx = useMemo(() => listContext(result, t), [result, t]);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [open, setOpen] = useState<{ house: number; kind: ChartKind; top: number } | null>(null);
  const [closing, setClosing] = useState(false);
  const keysRef = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const leaving = useRef<string | null>(null);

  // What the drawing lifts: the open card's box, else the focused one, else the one under the mouse.
  useEffect(() => {
    const house = open?.house ?? focused ?? hover;
    onActive(house === null ? null : { house, focus: !open && focused === house });
  }, [open, focused, hover, onActive]);

  // A switch of chart or style: nothing is hovered any more.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the drawing under the mouse changed
    setHover(null);
  }, [kind, style]);

  // A card's history entry left over from a reload is dropped (the card itself is not restored).
  useEffect(() => {
    const s = window.history.state as Record<string, unknown> | null;
    if (s && CARD_STATE in s) {
      const rest = { ...s };
      delete rest[CARD_STATE];
      window.history.replaceState(rest, "");
    }
  }, []);

  const openCard = useCallback((house: number) => {
    if (open) return;
    const header = document.querySelector(".site-header");
    const top = Math.max(0, Math.round(header?.getBoundingClientRect().bottom ?? 0));
    setOpen({ house, kind, top });
    setClosing(false);
    window.history.pushState({ ...window.history.state, [CARD_STATE]: true }, "");
    pushed.current = true;
  }, [open, kind]);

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

  // While open: the page behind does not scroll; Back (or our own step back) closes the card.
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onPop = () => {
      const s = window.history.state as Record<string, unknown> | null;
      if (s && CARD_STATE in s) return;
      pushed.current = false;
      const href = leaving.current;
      if (href) {
        // On to a planet page: no closing animation; the chart page keeps its place for the way back.
        leaving.current = null;
        window.history.replaceState({ ...window.history.state, jathagChartY: Math.round(window.scrollY) }, "");
        setOpen(null);
        router.push(href);
        return;
      }
      setClosing(true);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("popstate", onPop);
    };
  }, [open, router]);

  const requestClose = useCallback(() => {
    if (closing) return;
    if (pushed.current) window.history.back();
    else setClosing(true);
  }, [closing]);

  const closed = useCallback(() => {
    const house = open?.house;
    setOpen(null);
    setClosing(false);
    if (house) keysRef.current?.querySelector<HTMLButtonElement>(`[data-house="${house}"]`)?.focus({ preventScroll: true });
  }, [open]);

  const onPlanetLink = useCallback((e: ReactMouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (pushed.current) {
      leaving.current = href;
      window.history.back();
    } else {
      setOpen(null);
      router.push(href);
    }
  }, [router]);

  const source = useCallback((): Rect | null => {
    const svg = svgRef.current;
    if (!svg || !open) return null;
    const r = svg.getBoundingClientRect();
    if (r.width === 0) return null;
    return boxOnScreen(boxRect(boxOfHouse(chart, open.kind, style, open.house)), { left: r.left, top: r.top, width: r.width, height: r.height }, DRAWING);
  }, [svgRef, open, chart, style]);

  const view = open ? houseCardView(open.kind, open.house, ctx) : null;

  return (
    <>
      <div ref={keysRef} className="chart-box-keys" role="group" aria-label={t.chartPage.chart.boxesLabel}>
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
      {open &&
        view &&
        createPortal(
          <HouseCard
            view={view}
            t={t}
            top={open.top}
            closing={closing}
            source={source}
            planetHref={planetHref}
            onSelect={(house) => setOpen((o) => (o ? { ...o, house } : o))}
            onRequestClose={requestClose}
            onClosed={closed}
            onPlanetLink={onPlanetLink}
          />,
          document.body,
        )}
    </>
  );
}
