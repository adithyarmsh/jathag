"use client";

// The transit card (step 0.6.3.1, design spec §9.2, D-186 Q2, L7 A): one planet in today's sky, in the
// period card's frosted frame. Opened from a "Planets today" row (app/transit-list.tsx) or an "In today's
// sky" row of a house card; opening and stacking are app/card-host.tsx's; the content is
// lib/transit-card.ts's view (only the chart response).
// - A fixed top row (step 0.6.3.3.1, D-197, D-198): h1 "<Planet> in <Sign>" and ✕, no chip, no eyebrow;
//   the first line under it "On <date>" (the calculation moment, birth clock), then "(R) …" when
//   retrograde (never Rahu/Ketu).
// - Saturn, Jupiter, Rahu, Ketu: "In <Sign> since <date>" / "Moves into <Sign> on <date>", their next sign
//   changes, and (Saturn with a running Sade Sati) a link to that Sade Sati card.
// - "Where it passes for you": its house from the Lagna (opens that house card on top), its sign from the
//   Moon sign, and the other planets in the same sign today (each opens its transit card on top).
// - "<Planet> in your birth chart": where it sits at birth (opens that house card with its opener open).
// - Sun, Moon, Mars, Mercury, Venus: no dates (no data for them), a plain line saying why.
// - "What this transit means" (step 0.7.5.3.2, D-253): the planet's one-liner counted from the Moon sign
//   (the same number as "The <nth> sign from your Moon sign"), no whole-chart line, no term "i"
//   (app/section-readings.tsx); the clock note only when the card shows a date besides today.

import { useId } from "react";
import type { ChartResponse } from "@jathag/api";
import type { Rect } from "@/lib/card-motion";
import type { Messages } from "@/lib/i18n";
import type { GrahaCode } from "@/lib/list-context";
import type { TransitCardView } from "@/lib/transit-card";
import { CloseIcon } from "@/components/icons";
import { CardFrame } from "./card-frame";
import { TransitCardReading } from "./section-readings";

export interface TransitCardActions {
  /** A house link: the house card on top (with that planet's opener open for its birth house). */
  onHouse?: (house: number, planet: GrahaCode | null, el: HTMLElement) => void;
  /** "Also in <Sign> today": that planet's transit card on top. */
  onTransit?: (planet: GrahaCode, el: HTMLElement) => void;
  /** "Part of your Sade Sati": that Sade Sati card on top. */
  onSadeSati?: (index: number, el: HTMLElement) => void;
}

export function TransitCard({
  view,
  result,
  t,
  top,
  closing,
  layer,
  active,
  source,
  onRequestClose,
  onClosed,
  ...actions
}: {
  view: TransitCardView;
  /** The chart response (the reading); without it the card shows the facts only. */
  result?: ChartResponse;
  t: Messages;
  top: number;
  closing: boolean;
  layer: number;
  active: boolean;
  source: () => Rect | null;
  onRequestClose: () => void;
  onClosed: () => void;
} & TransitCardActions) {
  const titleId = useId();
  return (
    <CardFrame
      className="house-card period-card"
      labelledBy={titleId}
      top={top}
      closing={closing}
      source={source}
      layer={layer}
      active={active}
      onRequestClose={onRequestClose}
      onClosed={onClosed}
      data={{ "data-transit-card": view.code }}
      head={
        <>
          <TransitCardHead view={view} titleId={titleId} />
          <button type="button" className="icon-button house-card-close" aria-label={t.transitCard.close} onClick={onRequestClose}>
            <CloseIcon />
          </button>
        </>
      }
    >
      <TransitCardBody view={view} result={result} t={t} titleId={titleId} {...actions} />
    </CardFrame>
  );
}

/** The fixed row's title (exported for the render tests; the ✕ follows it). Transit cards have no chip. */
export function TransitCardHead({ view, titleId }: { view: TransitCardView; titleId: string }) {
  return (
    <h1 id={titleId} className="card-head-title">
      {view.title}
    </h1>
  );
}

/** The card's content (exported for the render tests). */
export function TransitCardBody({
  view,
  result,
  t,
  titleId,
  onHouse,
  onTransit,
  onSadeSati,
}: { view: TransitCardView; result?: ChartResponse; t: Messages; titleId: string } & TransitCardActions) {
  const c = t.transitCard;
  return (
    <>
      <p className="text-[14px] leading-[22px] text-muted tabular-nums" data-on-date="">
        {view.onDate}
      </p>
      {view.retrograde && (
        <p className="mt-1 text-[14px] leading-[22px] text-muted" data-retrograde="">
          {view.retrograde}
        </p>
      )}

      {view.summary && (
        <div className="period-summary period-summary-current mt-4" data-summary="">
          {view.summary.since && <p className="text-[15px] leading-6 tabular-nums">{view.summary.since}</p>}
          <p className="text-[14px] leading-[22px] text-muted tabular-nums">{view.summary.moves}</p>
        </div>
      )}

      <section className="card-inner house-card-box mt-4" aria-labelledby={`${titleId}-where`} data-where="">
        <h2 id={`${titleId}-where`} className="sub-heading house-card-sub">
          {c.whereHeading}
        </h2>
        <p className="mt-2 text-[15px] leading-6">
          <button type="button" className="house-card-link period-house-link text-left" data-house={view.house} onClick={(e) => onHouse?.(view.house, null, e.currentTarget)}>
            {view.houseText} <span aria-hidden="true">→</span>
          </button>
        </p>
        <p className="text-[14px] leading-[22px] text-muted">{view.moonText}</p>
        {view.alsoIn.length > 0 && (
          <p className="mt-2 text-[14px] leading-[22px]" data-also="">
            {view.alsoLabel}{" "}
            {view.alsoIn.map((p, i) => (
              <span key={p.code}>
                {i > 0 && <span aria-hidden="true"> · </span>}
                <button
                  type="button"
                  className="ss-antar-link"
                  aria-label={p.label}
                  data-planet={p.code}
                  onClick={(e) => onTransit?.(p.code, e.currentTarget)}
                >
                  {p.name}
                </button>
              </span>
            ))}
          </p>
        )}
      </section>

      {view.sadeSati && (
        <button
          type="button"
          className="ss-card-link mt-4"
          data-sade-sati={view.sadeSati.index}
          onClick={(e) => onSadeSati?.(view.sadeSati!.index, e.currentTarget)}
        >
          <span className="sub-heading house-card-sub block">{c.sadeSatiHeading}</span>
          <span className="mt-2 block font-semibold text-accent-text">
            {view.sadeSati.text} <span aria-hidden="true">→</span>
          </span>
        </button>
      )}

      {view.next && (
        <section className="card-inner house-card-box mt-4" aria-labelledby={`${titleId}-next`} data-next="">
          <h2 id={`${titleId}-next`} className="sub-heading house-card-sub">
            {c.nextHeading}
          </h2>
          <ol className="airy-list sign-lines mt-3 text-[14px]">
            {view.next.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ol>
          <p className="mt-2 text-[13px] leading-5 text-muted">{view.next.note}</p>
        </section>
      )}

      <section className="card-inner house-card-box mt-4" aria-labelledby={`${titleId}-birth`} data-birth="">
        <h2 id={`${titleId}-birth`} className="sub-heading house-card-sub">
          {view.birthHeading}
        </h2>
        <p className="mt-2 text-[15px] leading-6">
          <button
            type="button"
            className="house-card-link period-house-link text-left"
            data-house={view.birthHouse}
            onClick={(e) => onHouse?.(view.birthHouse, view.code, e.currentTarget)}
          >
            {view.birthText} <span aria-hidden="true">→</span>
          </button>
        </p>
      </section>

      {view.fastNote && <p className="mt-4 text-[13px] leading-5 text-muted" data-fast="">{view.fastNote}</p>}

      {result && <TransitCardReading result={result} planet={view.code} t={t} titleId={titleId} />}

      {view.clock && <p className="mt-4 text-[13px] leading-5 text-muted">{view.clock}</p>}
    </>
  );
}
