// The home page's feature section (step 0.9.8, D-292, FR-HOME-07, design spec §5.5): heading, the one-line
// intro (one line from 1024 px) and six cards in a bento grid (6 columns from 1024 px, 2 at 640–1023 px, 1 on
// phones; CSS `.feature-grid`). Cards are NOT links or buttons: on pointer devices only the border turns
// accent on hover (no lift or grow, D-140). Each card has a symbol tile in its tier colour (inline SVG, no
// icon package). The sample pieces (slideshow, Mahadasha bar with the Now marker, the Leo Lagna nutshell)
// come from the sample chart (lib/home-sample.ts); without them (calculation failed) the cards keep their
// words. Under the grid: "Why we built Jathag ›" to /about.

import Link from "next/link";
import type { ReactNode } from "react";
import type { HomeSample, TimelineView } from "@/lib/home-sample";
import type { Messages } from "@/lib/i18n";
import { fill } from "@/lib/chart-format";
import { ChartSlideshow } from "./chart-slideshow";

type CardId = keyof Messages["home"]["features"]["cards"];

/** The cards in grid order, with their tier colour and their place in the grid (spec §5.5). */
export const FEATURE_CARDS: readonly { id: CardId; tier: 1 | 2 | 3; size: "big" | "wide" | "small" }[] = [
  { id: "chart", tier: 1, size: "big" },
  { id: "timeline", tier: 2, size: "wide" },
  { id: "readings", tier: 3, size: "wide" },
  { id: "sky", tier: 1, size: "small" },
  { id: "panchanga", tier: 2, size: "small" },
  { id: "private", tier: 3, size: "small" },
];

/** 20 px stroke drawings (1.6): a 4 × 4 grid, a line with two dots, an open book, a planet with an orbit, a crescent, a padlock. */
const SYMBOLS: Record<CardId, ReactNode> = {
  chart: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </>
  ),
  timeline: (
    <>
      <path d="M3 12h18" />
      <circle cx="7" cy="12" r="2.2" />
      <circle cx="14" cy="12" r="2.2" fill="currentColor" />
      <path d="M20 9v6" />
    </>
  ),
  readings: (
    <>
      <path d="M4 5.5C7 4.5 10 4.8 12 6.5c2-1.7 5-2 8-1v13c-3-1-6-.7-8 1-2-1.7-5-2-8-1z" />
      <path d="M12 6.5v13" />
    </>
  ),
  // Saturn (0.9.7a.1.B, D-303, spec §5.5): turned −20°, the back half of the ring, the body filled with the
  // tile's own background (.tile-hide = --tile-bg, so light, dark and Match device) hiding the ring behind
  // it, then the front half of the ring.
  sky: (
    <g transform="rotate(-20 12 12)">
      <path d="M1.8 12A10.2 3.6 0 0 1 22.2 12" />
      <circle cx="12" cy="12" r="5.6" className="tile-hide" />
      <path d="M1.8 12A10.2 3.6 0 0 0 22.2 12" />
    </g>
  ),
  panchanga: <path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.5A7 7 0 0 1 15.5 3.5z" />,
  private: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
    </>
  ),
};

function Timeline({ v }: { v: TimelineView }) {
  const pos = `${(v.now * 100).toFixed(2)}%`;
  return (
    <div className="timeline" aria-hidden="true">
      <div className="timeline-now" style={{ left: pos }}>
        <span className="timeline-now-label">{v.label}</span>
        <span className="timeline-now-tick" />
      </div>
      <div className="timeline-bar">
        {v.segments.map((s, i) => (
          <span key={i} className="timeline-seg" data-state={s.state} style={{ flexGrow: s.years }} />
        ))}
      </div>
      <div className="timeline-names">
        {v.segments.map((s, i) => (
          <span key={i} className="timeline-name" data-state={s.state} style={{ flexGrow: s.years }}>
            {s.short}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HomeFeatures({ sample, t }: { sample: HomeSample | null; t: Messages }) {
  const w = t.home.features;
  const extra: Partial<Record<CardId, ReactNode>> = sample
    ? {
        chart: <ChartSlideshow chart={sample.chart} t={t} />,
        timeline: <Timeline v={sample.timeline} />,
        readings: sample.nutshell && (
          <figure className="nutshell">
            <figcaption className="nutshell-label">{fill(w.nutshell, { sign: sample.nutshell.sign })}</figcaption>
            <blockquote className="nutshell-text">{sample.nutshell.text}</blockquote>
          </figure>
        ),
      }
    : {};
  return (
    <section aria-labelledby="features-heading" className="home-features">
      <div className="home-features-head">
        <h2 id="features-heading" className="home-section-title">
          {w.heading}
        </h2>
        <p className="home-features-intro">{w.intro}</p>
      </div>
      <div className="feature-grid">
        {FEATURE_CARDS.map((c) => (
          <article key={c.id} className="feature-card" data-size={c.size} aria-labelledby={`feature-${c.id}`}>
            <div className="feature-card-top">
              <span className={`feature-tile tile-${c.tier}`} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" focusable="false">
                  {SYMBOLS[c.id]}
                </svg>
              </span>
              <h3 id={`feature-${c.id}`} className="feature-card-title">
                {w.cards[c.id].title}
              </h3>
            </div>
            <p className="feature-card-text">{w.cards[c.id].text}</p>
            {extra[c.id]}
          </article>
        ))}
      </div>
      <Link href="/about" className="home-why">
        {w.why}
      </Link>
    </section>
  );
}
