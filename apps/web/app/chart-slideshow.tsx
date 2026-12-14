"use client";

// The sample chart slideshow in "An accurate chart" (step 0.9.8, D-292, design spec §5.5). The four frames
// are drawn by the site's OWN chart code (SouthChart / NorthChart, the same as the chart page) from the
// sample chart's data, never a hand-made copy. Rules and timer in lib/slideshow.ts. Each frame is one image
// for screen readers, named by its caption; the frames not shown are hidden from them. The controls: three
// dots ("Show the …") and the current one as the timer bar, which stops and starts the slideshow. Since
// 0.9.7b.1 (D-309, spec §5.6): a sideways swipe on the chart (any touch screen) and, below 640 px, the
// ‹ › buttons either side of it ("Previous chart" / "Next chart") show the frame before / after.

import { useEffect, useRef, useState } from "react";
import type { ChartResponse } from "@jathag/api";
import { fill } from "@/lib/chart-format";
import { chartCentreName, type ChartStyleName } from "@/lib/drawn-chart";
import type { Messages } from "@/lib/i18n";
import { FRAME_COUNT, initialSlide, Slideshow, swipeStep, type SlideState } from "@/lib/slideshow";
import { ArrowIcon } from "@/components/icons";
import { NorthChart } from "./north-chart";
import { SouthChart } from "./south-chart";

/** Rasi South, Rasi North, Navamsa South, Navamsa North (spec §5.5). */
export const FRAMES: readonly { kind: "d1" | "d9"; style: ChartStyleName }[] = [
  { kind: "d1", style: "south" },
  { kind: "d1", style: "north" },
  { kind: "d9", style: "south" },
  { kind: "d9", style: "north" },
];

export function frameCaption(i: number, t: Messages): { chart: string; style: string; label: string } {
  const f = FRAMES[i]!;
  const w = t.home.features;
  const chart = w.charts[f.kind];
  const style = w.styles[f.style];
  return { chart, style, label: fill(w.frameLabel, { chart, style }) };
}

export function ChartSlideshow({ chart, t }: { chart: ChartResponse["chart"]; t: Messages }) {
  const w = t.home.features;
  const [s, setS] = useState<SlideState>(() => initialSlide(false));
  const show = useRef<Slideshow | null>(null);
  /** Where a finger came down on the chart, and whether its move was a swipe (then no click follows). */
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slides = new Slideshow(reduced, setS);
    show.current = slides;
    slides.sync();
    return () => slides.dispose();
  }, []);

  const cap = frameCaption(s.index, t);
  return (
    <div className="slideshow">
      <div className="slideshow-row">
        <button type="button" className="slideshow-arrow" aria-label={w.previous} onClick={() => show.current?.prev()}>
          <ArrowIcon back />
        </button>
        {/* A click or tap on the chart shows the next frame, a sideways swipe the next or previous one
            (keyboard: the dots and, on phones, ‹ ›). */}
        <div
          className="slideshow-stage"
          onClick={() => {
            if (swiped.current) swiped.current = false;
            else show.current?.next();
          }}
          onTouchStart={(e) => {
            const p = e.touches[0];
            touch.current = e.touches.length === 1 && p ? { x: p.clientX, y: p.clientY } : null;
            swiped.current = false;
          }}
          onTouchEnd={(e) => {
            const from = touch.current;
            const p = e.changedTouches[0];
            touch.current = null;
            if (!from || !p) return;
            const step = swipeStep(p.clientX - from.x, p.clientY - from.y);
            if (step === 0) return;
            swiped.current = true;
            if (step > 0) show.current?.next();
            else show.current?.prev();
          }}
          onTouchCancel={() => {
            touch.current = null;
          }}
          data-running={s.running || undefined}
        >
          {FRAMES.map((f, i) => {
            const label = frameCaption(i, t).label;
            const on = i === s.index;
            return (
              <div key={i} className="slideshow-frame" data-on={on || undefined} aria-hidden={on ? undefined : true}>
                {f.style === "south" ? (
                  <SouthChart chart={chart} kind={f.kind} centre={chartCentreName(f.kind, t.chart)} label={label} t={t.chart} />
                ) : (
                  <NorthChart chart={chart} kind={f.kind} label={label} t={t.chart} />
                )}
              </div>
            );
          })}
        </div>
        <button type="button" className="slideshow-arrow" aria-label={w.next} onClick={() => show.current?.next()}>
          <ArrowIcon />
        </button>
      </div>
      <div className="slideshow-side">
        <p className="slideshow-caption">
          <span className="slideshow-caption-chart">{cap.chart}</span>
          <span className="slideshow-caption-style">{cap.style}</span>
        </p>
        <div className="slideshow-dots" role="group" aria-label={w.controls}>
          {Array.from({ length: FRAME_COUNT }, (_, i) => {
            const on = i === s.index;
            return (
              <button
                key={i}
                type="button"
                className="slideshow-dot"
                data-on={on || undefined}
                aria-label={on ? (s.running ? w.stop : w.start) : fill(w.show, { frame: frameCaption(i, t).label })}
                onClick={() => (on ? show.current?.toggle() : show.current?.go(i))}
              >
                <span className="slideshow-track">
                  {on && <span key={s.run} className="slideshow-fill" data-running={s.running || undefined} />}
                </span>
              </button>
            );
          })}
        </div>
        <p className="slideshow-note">{w.sampleNote}</p>
      </div>
    </div>
  );
}
