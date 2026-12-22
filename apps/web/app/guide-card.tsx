"use client";

// The "How to read your chart" guide card (step 0.5.5, design spec §7.3, D-158, D-161, FR-CH-10): the same
// frosted dialog as the house card (app/card-frame.tsx: grows from the "How to read your chart ›" link,
// ✕ / Esc / Back / outside click, focus trapped and returned to the link, reduced motion = a fade).
// Phones: full width minus 8 px each side, top corners 20 px; desktop: centred, at most 640 px wide.
// Content (step 0.5.5.1, D-164 item 6, D-165): eyebrow "GUIDE", h1, then the index FIRST (Signs, then
// Planets; app/chart-index.tsx), a hairline, then the five short sections. All seven headings are ONE
// element with ONE style (the §3.12 small heading with its gold line). "Going deeper" says "Tap …" on touch
// screens and "Click …" with a mouse; "The switches" has a wide-screen wording (both charts shown side by
// side, ≥ 1088 px) and today's wording below (both are in the page; CSS shows the right one).
// All words from en.json (guide, chart.index).

import { useId, type ReactNode } from "react";
import type { Rect } from "@/lib/card-motion";
import type { Messages } from "@/lib/i18n";
import { CloseIcon } from "@/components/icons";
import { CardFrame } from "./card-frame";
import { indexEntries, IndexList } from "./chart-index";

export function GuideCard({
  t,
  top,
  closing,
  source,
  layer,
  active,
  onRequestClose,
  onClosed,
}: {
  t: Messages;
  top: number;
  closing: boolean;
  source: () => Rect | null;
  /** Its place in the stack of open cards, and whether it is the top one (app/card-frame.tsx). */
  layer?: number;
  active?: boolean;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  return (
    <CardFrame className="house-card guide-card" labelledBy={titleId} top={top} closing={closing} source={source} layer={layer} active={active} onRequestClose={onRequestClose} onClosed={onClosed}>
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
      {/* Nothing in here takes focus, so the scrolling part itself does: the arrow keys scroll it (1.0.1.a) */}
      <div className="house-card-scroll relative" tabIndex={0} role="region" aria-labelledby={titleId}>
        <GuideBody t={t} titleId={titleId} />
      </div>
    </CardFrame>
  );
}

interface GuidePart {
  key: string;
  heading: string;
  body: ReactNode;
}

/** The guide's index and sections (exported for the render tests). */
export function GuideBody({ t, titleId }: { t: Messages; titleId: string }) {
  const s = t.guide.sections;
  const { signs, planets } = indexEntries(t.chart);
  const index: GuidePart[] = [
    { key: "signs", heading: t.chart.index.signs, body: <IndexList items={signs} /> },
    { key: "planets", heading: t.chart.index.planets, body: <IndexList items={planets} /> },
  ];
  const text = (tap: string, other?: string, otherClass?: [string, string]) =>
    other && otherClass ? (
      <p className="guide-text">
        <span className={otherClass[0]}>{tap}</span>
        <span className={otherClass[1]}>{other}</span>
      </p>
    ) : (
      <p className="guide-text">{tap}</p>
    );
  const parts: GuidePart[] = [
    { key: "boxes", heading: s.boxes.heading, body: text(s.boxes.text) },
    { key: "letters", heading: s.letters.heading, body: text(s.letters.text) },
    { key: "start", heading: s.start.heading, body: text(s.start.text) },
    { key: "deeper", heading: s.deeper.heading, body: text(s.deeper.text, s.deeper.textClick, ["chart-hint-tap", "chart-hint-click"]) },
    { key: "switches", heading: s.switches.heading, body: text(s.switches.text, s.switches.textWide, ["single-only", "pair-only"]) },
  ];
  const part = (p: GuidePart) => (
    <section key={p.key} className="guide-part" aria-labelledby={`${titleId}-${p.key}`} data-guide={p.key}>
      <h2 id={`${titleId}-${p.key}`} className="sub-heading guide-sub">
        {p.heading}
      </h2>
      {p.body}
    </section>
  );
  return (
    <>
      <div className="guide-index">{index.map(part)}</div>
      {parts.map(part)}
    </>
  );
}
