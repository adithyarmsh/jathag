// Small shared pieces of the chart page's sections (step 0.3.7, D-113; chart page 0.5.1, D-138): the
// section frame (eyebrow, heading, one-liner; an anchor the contents panel scrolls to), the text markers,
// the opener arrow and the progress bar. Still Water look; markers are words, never colour alone (NFR-ACC-01).

import type { ReactNode } from "react";
import { headingId, type SectionId } from "@/lib/contents";
import { InfoPopup } from "@/components/info-popup";
import { Reveal } from "@/components/reveal";

/**
 * One section of the chart page: an anchored <section> (works without JavaScript), the eyebrow, the
 * heading (focusable, so the contents panel can move focus to it) and the one-liner. Fades up once when it
 * scrolls into view (components/reveal.tsx).
 * Phones (< 640 px, step 0.7.5.1, spec §6.13; since 0.9.7b.1, D-309, §6.14: the eyebrow is for screen
 * readers only, since it names the section, e.g. "Dasha periods", where the heading may not): heading only; with `infoLabel` the one-liner
 * moves into an "i" beside the heading (same words, the eyebrow as its title, the button named
 * `infoLabel`, "About this section"); without it the one-liner is simply hidden there (Life areas and
 * Panchanga, whose one-liners were already hidden on phones, D-194, D-205). From 640 px nothing changes.
 * `afterHeading` sits right under the heading (the chart section's phone title block). A very long name
 * wraps inside the heading (overflow-wrap: anywhere) instead of pushing the "i" off a phone screen.
 */
export function ChartSection({
  id,
  eyebrow,
  heading,
  intro,
  infoLabel,
  afterHeading,
  level = 2,
  children,
  className = "",
}: {
  id: SectionId;
  eyebrow: string;
  heading: string;
  intro?: ReactNode;
  infoLabel?: string;
  afterHeading?: ReactNode;
  level?: 1 | 2;
  children: ReactNode;
  className?: string;
}) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <Reveal as="section" id={id} labelledBy={headingId(id)} className={`chart-section ${className}`.trim()}>
      <p className="type-label section-eyebrow max-sm:sr-only">{eyebrow}</p>
      <div className="section-title-row mt-2 max-sm:mt-0">
        <H id={headingId(id)} tabIndex={-1} className={`${level === 1 ? "type-h1" : "type-h2"} section-heading min-w-0 [overflow-wrap:anywhere]`}>
          {heading}
        </H>
        {intro && infoLabel && (
          <span className="section-info sm:hidden" data-section-info={id}>
            <InfoPopup label={infoLabel} title={eyebrow} body={intro} align="end" />
          </span>
        )}
      </div>
      {afterHeading}
      {intro && <p className="section-intro max-sm:hidden">{intro}</p>}
      {children}
    </Reveal>
  );
}

/** "You are here", "Began before birth", "Now": a small pill with words in it. */
export function Marker({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <span className={strong ? "list-marker list-marker-strong" : "list-marker"}>{children}</span>;
}

/** A separator only screen readers hear (", "), where the visible gap is CSS spacing. */
export function Sep() {
  return <span className="sr-only">, </span>;
}

/** The arrow on an opener: points down when closed and turns 180° when open (decoration only, spec §3.9). */
export function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={`list-chevron ${open ? "list-chevron-open" : ""}`}>
      <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Progress (spec §3.7): track `line`, fill in the level colour, pill ends; the level also shows in the
 * height (`bar-1/2/3`) and in the text that always goes with it. Fills from 0 when its section comes into
 * view (motion 5, only with motion allowed).
 */
export function ProgressBar({ fraction, level, label, valueText }: { fraction: number; level: 1 | 2 | 3; label: string; valueText: string }) {
  const percent = Math.round(fraction * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={valueText}
      className={`bar bar-${level}`}
    >
      <div className="bar-fill" style={{ width: `${fraction * 100}%` }} />
    </div>
  );
}
