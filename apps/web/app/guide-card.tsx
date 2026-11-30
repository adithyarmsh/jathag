"use client";

// The "How to read your chart" guide card (step 0.5.5, design spec §7.3, D-158, D-161, FR-CH-10): the same
// frosted dialog as the house card (app/card-frame.tsx: grows from the "How to read your chart ›" link,
// ✕ / Esc / Back / outside click, focus trapped and returned to the link, reduced motion = a fade).
// Phones: full width minus 8 px each side, top corners 20 px; desktop: centred, at most 640 px wide.
// Content: eyebrow "GUIDE", h1, five short sections, each under a §3.12 heading, then a hairline and the
// full index (app/chart-index.tsx, the 0.5.2.1 layout). "Going deeper" says "Tap …" on touch screens and
// "Click …" with a mouse (both are in the page; CSS shows the right one, as the hint under the chart).
// All words from en.json (guide, chart.index).

import { useId } from "react";
import type { Rect } from "@/lib/card-motion";
import type { Messages } from "@/lib/i18n";
import { CloseIcon } from "@/components/icons";
import { CardFrame } from "./card-frame";
import { IndexContent } from "./chart-index";

export function GuideCard({
  t,
  top,
  closing,
  source,
  onRequestClose,
  onClosed,
}: {
  t: Messages;
  top: number;
  closing: boolean;
  source: () => Rect | null;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  return (
    <CardFrame className="house-card guide-card" labelledBy={titleId} top={top} closing={closing} source={source} onRequestClose={onRequestClose} onClosed={onClosed}>
      <div className="house-card-top guide-card-top">
        <div className="min-w-0 flex-1">
          <p className="house-card-eyebrow type-label">{t.guide.eyebrow}</p>
          <h1 id={titleId} className="type-h1 guide-card-title">
            {t.guide.heading}
          </h1>
        </div>
        <button type="button" className="icon-button house-card-close" aria-label={t.houseCard.close} onClick={onRequestClose}>
          <CloseIcon />
        </button>
      </div>
      <div className="house-card-scroll relative">
        <GuideBody t={t} titleId={titleId} />
      </div>
    </CardFrame>
  );
}

/** The guide's sections and the index (exported for the render tests). */
export function GuideBody({ t, titleId }: { t: Messages; titleId: string }) {
  const s = t.guide.sections;
  const parts = [
    { key: "boxes", heading: s.boxes.heading, text: s.boxes.text },
    { key: "letters", heading: s.letters.heading, text: s.letters.text },
    { key: "start", heading: s.start.heading, text: s.start.text },
    { key: "deeper", heading: s.deeper.heading, text: s.deeper.text, click: s.deeper.textClick },
    { key: "switches", heading: s.switches.heading, text: s.switches.text },
  ];
  return (
    <>
      {parts.map((p) => (
        <section key={p.key} className="guide-part" aria-labelledby={`${titleId}-${p.key}`} data-guide={p.key}>
          <h2 id={`${titleId}-${p.key}`} className="sub-heading guide-sub">
            {p.heading}
          </h2>
          {p.click ? (
            <p className="guide-text">
              <span className="chart-hint-tap">{p.text}</span>
              <span className="chart-hint-click">{p.click}</span>
            </p>
          ) : (
            <p className="guide-text">{p.text}</p>
          )}
        </section>
      ))}
      <section className="guide-index" aria-labelledby={`${titleId}-index`}>
        <IndexContent t={t.chart} titleId={`${titleId}-index`} title="h2" />
      </section>
    </>
  );
}
