"use client";

// The Sade Sati card (step 0.6.3.1, design spec §9.1, D-186 Q1, D-187 D3 A): one Sade Sati period in the
// period card's frosted frame (app/card-frame.tsx: grows from the row or link it was opened from, ✕ / Esc /
// Back / outside click, focus trapped and returned). Opening and stacking are app/card-host.tsx's; the
// content is lib/sade-sati-view.ts's view (only the chart response).
// - A fixed top row (step 0.6.3.3.1, D-197, D-198): h1 "Sade Sati <years>", the status chip (NOW / DONE /
//   NEXT / LATER / RUNNING AT BIRTH) and ✕; no eyebrow.
// - Summary (dates; about <n> years · ages; bar and time left when running).
// - "The three phases": the three-part bar (decoration; its facts are in words for screen readers) with a
//   "Today" marker only when running; one block per phase with its sign and the D1 house it falls in (a
//   link that opens that house card on top).
// - "Saturn's moves": one line per sign, ending with the sign after the setting sign.
// - "Dasha periods during this Sade Sati": the overlapping Mahadashas (links to their cards) with their
//   overlapping Antardashas as small links (each opens its Antardasha card on top).
// - "What this Sade Sati means" (step 0.7.5.3.2, D-253; Sade Sati term "i"): the whole-chart line, then
//   the rising, peak and setting readings; the phase running today marked "Now" when this card's Sade Sati
//   is the one running (app/section-readings.tsx). Then the clock note. No fear-based words (D-031).

import { useId } from "react";
import type { ChartResponse } from "@jathag/api";
import type { Rect } from "@/lib/card-motion";
import { fill } from "@/lib/chart-format";
import type { Messages } from "@/lib/i18n";
import type { PhaseBarView, SadeSatiCardView } from "@/lib/sade-sati-view";
import { CloseIcon } from "@/components/icons";
import { CardFrame } from "./card-frame";
import { PeriodCardHead } from "./period-card";
import { ProgressBar } from "./list-bits";
import { SadeSatiCardReadings } from "./section-readings";

/** The three-part bar with the "Today" marker (decoration only: hidden from screen readers). */
export function PhaseBar({ bar, today }: { bar: PhaseBarView; today: string }) {
  return (
    <span className="ss-bar-wrap block" aria-hidden="true" data-phase-bar="">
      <span className="ss-bar">
        {bar.segments.map((seg) => (
          <span key={seg.phase} className={seg.current ? "ss-seg ss-seg-current" : "ss-seg"} style={{ flexGrow: seg.share }} />
        ))}
      </span>
      {bar.today !== null && (
        <span className="ss-today" style={{ left: `${bar.today * 100}%` }}>
          <span className="ss-today-label">{today}</span>
        </span>
      )}
    </span>
  );
}

export function SadeSatiCard({
  view,
  result,
  t,
  top,
  closing,
  layer,
  active,
  source,
  onHouse,
  onPeriod,
  onRequestClose,
  onClosed,
}: {
  view: SadeSatiCardView;
  /** The chart response (the readings); without it the card shows the facts only. */
  result?: ChartResponse;
  t: Messages;
  top: number;
  closing: boolean;
  layer: number;
  active: boolean;
  source: () => Rect | null;
  onHouse: (house: number, el: HTMLElement) => void;
  onPeriod: (path: number[], el: HTMLElement) => void;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  return (
    <CardFrame
      className="house-card period-card"
      labelledBy={titleId}
      label={view.dialogLabel}
      top={top}
      closing={closing}
      source={source}
      layer={layer}
      active={active}
      onRequestClose={onRequestClose}
      onClosed={onClosed}
      data={{ "data-sade-sati-card": view.index }}
      head={
        <>
          <PeriodCardHead view={view} titleId={titleId} />
          <button type="button" className="icon-button house-card-close" aria-label={t.sadeSatiCard.close} onClick={onRequestClose}>
            <CloseIcon />
          </button>
        </>
      }
    >
      <SadeSatiCardBody view={view} result={result} t={t} titleId={titleId} onHouse={onHouse} onPeriod={onPeriod} />
    </CardFrame>
  );
}

/** The card's content (exported for the render tests). */
export function SadeSatiCardBody({
  view,
  result,
  t,
  titleId,
  onHouse,
  onPeriod,
}: {
  view: SadeSatiCardView;
  result?: ChartResponse;
  t: Messages;
  titleId: string;
  onHouse?: (house: number, el: HTMLElement) => void;
  onPeriod?: (path: number[], el: HTMLElement) => void;
}) {
  const c = t.sadeSatiCard;
  return (
    <>
      <div className={view.progress ? "period-summary period-summary-current" : "period-summary"} data-summary="">
        <p className="period-summary-text tabular-nums">
          <span className="period-summary-dates">{view.summaryDates}</span>
          <span className="period-summary-sep"> · </span>
          <span className="period-summary-rest">{view.summaryRest}</span>
        </p>
        {view.progress && (
          <div className="tier tier-1 mt-2">
            <ProgressBar fraction={view.progress.fraction} level={1} label={view.title} valueText={view.progress.text} />
            <p className="mt-1.5 text-[13px] leading-5 text-muted tabular-nums">{view.progress.text}</p>
          </div>
        )}
      </div>

      <section className="card-inner house-card-box mt-4" aria-labelledby={`${titleId}-phases`} data-phases="">
        <h2 id={`${titleId}-phases`} className="sub-heading house-card-sub">
          {c.phasesHeading}
        </h2>
        <div className="mt-3">
          <PhaseBar bar={view.bar} today={c.today} />
          <p className="sr-only">{view.barText}</p>
        </div>
        <ol className="ss-phase-blocks mt-3">
          {view.phases.map((ph) => (
            <li key={ph.phase} className="ss-phase-block" data-phase={ph.phase}>
              <p className="text-[15px] leading-6">
                <span className="font-semibold">{ph.name}</span>
                <span className="text-[13px] text-muted tabular-nums"> · {fill(c.from, { date: ph.from })}</span>
                {ph.current && <span className="text-[13px] font-semibold text-accent-text">{t.periodCard.nowSuffix}</span>}
              </p>
              <p className="text-[14px] leading-[22px] text-muted">{ph.text}</p>
              {onHouse ? (
                <button type="button" className="house-card-link period-house-link text-left text-[14px]" data-house={ph.house} onClick={(e) => onHouse(ph.house, e.currentTarget)}>
                  {ph.houseText} <span aria-hidden="true">→</span>
                </button>
              ) : (
                <p className="text-[14px]">{ph.houseText}</p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="card-inner house-card-box mt-4" aria-labelledby={`${titleId}-moves`} data-moves="">
        <h2 id={`${titleId}-moves`} className="sub-heading house-card-sub">
          {c.movesHeading}
        </h2>
        <ol className="airy-list sign-lines mt-3 text-[14px]">
          {view.moves.map((m) => (
            <li key={m.key}>{m.text}</li>
          ))}
        </ol>
        {view.endLine && <p className="mt-2 text-[13px] leading-5 text-muted">{view.endLine}</p>}
      </section>

      {view.dashas.length > 0 && (
        <section className="card-inner house-card-box mt-4" aria-labelledby={`${titleId}-dashas`} data-dashas="">
          <h2 id={`${titleId}-dashas`} className="sub-heading house-card-sub">
            {c.dashasHeading}
          </h2>
          <ul className="ss-dashas mt-3">
            {view.dashas.map((m) => (
              <li key={m.path.join("-")} data-maha={m.path[0]}>
                <button
                  type="button"
                  className={`period-row period-row-button${m.current ? " period-row-current tier-1" : ""}`}
                  aria-label={m.label}
                  onClick={(e) => onPeriod?.(m.path, e.currentTarget)}
                >
                  <span className="period-row-lord">{m.name}</span>
                  <span className="period-row-dates tabular-nums">
                    {m.when} <span aria-hidden="true">→</span>
                  </span>
                </button>
                {m.antars.length > 0 && (
                  <p className="ss-antars mt-1 text-[13px] leading-5 text-muted">
                    {m.antarLabel}{" "}
                    {m.antars.map((a, i) => (
                      <span key={a.path.join("-")}>
                        {i > 0 && <span aria-hidden="true"> · </span>}
                        <button
                          type="button"
                          className={a.current ? "ss-antar-link ss-antar-now" : "ss-antar-link"}
                          aria-label={a.label}
                          data-antar={a.path.join("-")}
                          onClick={(e) => onPeriod?.(a.path, e.currentTarget)}
                        >
                          {a.name}
                          {a.current && c.nowMark}
                        </button>
                      </span>
                    ))}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {result && <SadeSatiCardReadings result={result} index={view.index} t={t} titleId={titleId} />}

      <p className="mt-4 text-[13px] leading-5 text-muted">{view.clock}</p>
    </>
  );
}
