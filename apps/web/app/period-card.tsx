"use client";

// The period cards (step 0.6.2, design spec §9, D-159, D-161, D-179; FR-TM-02): the Mahadasha card and the
// Antardasha card, in the house card's frosted frame (app/card-frame.tsx: grows from the row or tier it was
// opened from, ✕ / Esc / Back / outside click, focus trapped and returned). Opening, stacking and the
// history entries are app/card-host.tsx's; the content is lib/period-view.ts's view (only the chart
// response: the API's dasha dates, the engine's houses and life-area links).
// - Both cards (step 0.6.3.3.1, D-197, D-198): a fixed top row with the title, the status chip (NOW / DONE /
//   NEXT / LATER / BEFORE BIRTH) and ✕ (PeriodCardHead); no eyebrow, no long-/medium-/short-term words.
// - Mahadasha card: the summary (dates · length ·
//   ages; the current one with its bar and time left), "<Planet> in your chart" (nature, "Sits in your …"
//   and "Rules your …", each opening that house card on top), "Areas of life this period touches" (D-104:
//   one chip per linked house, "1st · Self", each opening that house card on top, step 0.6.3.3, D-194;
//   the reason; Health's wellness line), its nine Antardashas as buttons (each opens an Antardasha
//   card on top), "What this period means" (step 0.7.5.3.2, D-253: the whole-chart line, the Mahadasha
//   reading and its planet's house reading, app/section-readings.tsx), the clock note.
// - Antardasha card: the same for the Antardasha lord, "in the <Planet> Mahadasha", and its nine
//   Pratyantardashas as a plain list (not tappable, D-179 Q4), the current one marked with the days left.
// The Antardasha card's "What this period means" holds the Antardasha one-liner (no whole-chart line). The
// reading texts are @jathag/content's; all other words from en.json periodCard.

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import type { ChartResponse } from "@jathag/api";
import type { Rect } from "@/lib/card-motion";
import { fill } from "@/lib/chart-format";
import type { Messages } from "@/lib/i18n";
import type { GrahaCode } from "@/lib/list-context";
import type { HouseLinkView, PeriodCardView } from "@/lib/period-view";
import { CloseIcon } from "@/components/icons";
import { CardFrame, scrollIntoCard } from "./card-frame";
import { ProgressBar } from "./list-bits";
import { PeriodCardReadings } from "./section-readings";

/**
 * Puts nodes into a template's {placeholders}: "Rules your {first} and {second}". The words between them
 * are spans too: on phones the first ("Rules your") is a line of its own, each link a row of its own and
 * the joining "and" is hidden, so a link's 44 px target never pushes the lines apart (D-181).
 */
function withNodes(template: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return template.split(/(\{\w+\})/).map((part, i) => {
    const m = /^\{(\w+)\}$/.exec(part);
    if (m && m[1]! in nodes) return <span key={i}>{nodes[m[1]!]}</span>;
    if (!part) return null;
    return (
      <span key={i} className={i === 0 ? "period-rules-lead" : "period-rules-join"}>
        {part}
      </span>
    );
  });
}

export function PeriodCard({
  view,
  result,
  t,
  top,
  closing,
  layer,
  active,
  source,
  focus,
  onPeriod,
  onHouse,
  onMaha,
  onSadeSati,
  onRequestClose,
  onClosed,
}: {
  view: PeriodCardView;
  /** The chart response (the readings are chosen from it); without it the card shows the facts only. */
  result?: ChartResponse;
  t: Messages;
  top: number;
  closing: boolean;
  layer: number;
  active: boolean;
  source: () => Rect | null;
  /** A Pratyantardasha to scroll into view when the card opens. */
  focus: readonly number[] | null;
  /** An Antardasha row was chosen (Mahadasha card). */
  onPeriod: (path: number[], el: HTMLElement) => void;
  /** "Sits in your …" (with the planet's opener open there) or "Rules your …" (no opener). */
  onHouse: (house: number, planet: GrahaCode | null, el: HTMLElement) => void;
  /** An Antardasha card opened on its own (a Right now tier): "in the … Mahadasha" opens that card on top. */
  onMaha?: (el: HTMLElement) => void;
  /** "Open the Sade Sati of …": that Sade Sati card on top. */
  onSadeSati?: (index: number, el: HTMLElement) => void;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  const c = t.periodCard;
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
      data={{ "data-period-card": view.path.join("-"), "data-level": view.level }}
      head={
        <>
          <PeriodCardHead view={view} titleId={titleId} />
          <button type="button" className="icon-button house-card-close" aria-label={c.close} onClick={onRequestClose}>
            <CloseIcon />
          </button>
        </>
      }
    >
      <PeriodCardBody view={view} result={result} t={t} titleId={titleId} focus={focus} onPeriod={onPeriod} onHouse={onHouse} onMaha={onMaha} onSadeSati={onSadeSati} />
    </CardFrame>
  );
}

/** The fixed row's title and status chip (exported for the render tests; the ✕ follows it). */
export function PeriodCardHead({ view, titleId }: { view: { title: string; chip: string }; titleId: string }) {
  return (
    <>
      <h1 id={titleId} className="card-head-title">
        {view.title}
      </h1>
      <span className="status-chip" data-status-chip="">
        {view.chip}
      </span>
    </>
  );
}

/** The card's content (exported for the render tests). */
export function PeriodCardBody({
  view,
  result,
  t,
  titleId,
  focus = null,
  onPeriod,
  onHouse,
  onMaha,
  onSadeSati,
}: {
  view: PeriodCardView;
  result?: ChartResponse;
  t: Messages;
  titleId: string;
  focus?: readonly number[] | null;
  onPeriod?: (path: number[], el: HTMLElement) => void;
  onHouse?: (house: number, planet: GrahaCode | null, el: HTMLElement) => void;
  onMaha?: (el: HTMLElement) => void;
  onSadeSati?: (index: number, el: HTMLElement) => void;
}) {
  const c = t.periodCard;
  const listRef = useRef<HTMLOListElement>(null);
  const isMaha = view.level === "mahadasha";
  const p = view.planet;

  // Opened from the Right now short-term tier: the current Pratyantardasha is scrolled into view.
  useLayoutEffect(() => {
    if (!focus) return;
    const li = listRef.current?.querySelector<HTMLElement>(`[data-period="${focus.join("-")}"]`);
    if (li) scrollIntoCard(li);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the card appears
  }, []);

  // The "Rules your …" links show "5th (Sagittarius)", so they are named "5th house (Sagittarius)"; the
  // "Sits in your …" link reads its own sentence.
  // "{house} · {name}": the ordinal gets its own accent span (spec §9, 0.6.3.3).
  const [chipBefore = "", chipAfter = ""] = t.periodCard.areaChip.split("{house}");
  const houseLink = (h: HouseLinkView, planet: GrahaCode | null, text: ReactNode, key: string, named = true) =>
    onHouse ? (
      <button
        key={key}
        type="button"
        className="house-card-link period-house-link text-left"
        aria-label={named ? h.label : undefined}
        data-house={h.house}
        onClick={(e) => onHouse(h.house, planet, e.currentTarget)}
      >
        {text}
      </button>
    ) : (
      <span key={key}>{text}</span>
    );

  // On phones each "Rules your" link is a row of its own with its own arrow.
  const ruleText = (text: string) => (
    <>
      {text}
      <span aria-hidden="true" className="period-rule-arrow">
        {" "}→
      </span>
    </>
  );

  return (
    <>
      {view.inMaha && (
        <p className="text-[15px] leading-6 text-muted" data-in-maha="">
          {onMaha ? (
            <button type="button" className="house-card-link period-up-link text-left" onClick={(e) => onMaha(e.currentTarget)}>
              {view.inMaha} <span aria-hidden="true">→</span>
            </button>
          ) : (
            view.inMaha
          )}
        </p>
      )}

      <div className={`period-summary${view.progress ? " period-summary-current" : ""}${view.inMaha ? " mt-4" : ""}`} data-summary="">
        <p className="period-summary-text tabular-nums">
          <span className="period-summary-dates">{view.summaryDates}</span>
          <span className="period-summary-sep"> · </span>
          <span className="period-summary-rest">{view.summaryRest}</span>
        </p>
        {view.progress && (
          <div className={`tier ${isMaha ? "tier-1" : "tier-2"} mt-2`}>
            <ProgressBar
              fraction={view.progress.fraction}
              level={isMaha ? 1 : 2}
              label={fill(t.lists.progressLabel, { level: t.lists.levels[view.level] })}
              valueText={view.progress.text}
            />
            <p className="mt-1.5 text-[13px] leading-5 text-muted tabular-nums">{view.progress.text}</p>
          </div>
        )}
      </div>

      <div className="house-card-grid mt-4">
        <section className="card-inner house-card-box" aria-labelledby={`${titleId}-planet`} data-planet-box={p.code}>
          <h2 id={`${titleId}-planet`} className="sub-heading house-card-sub">
            {p.heading}
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-muted">{p.nature}</p>
          <p className="mt-3 text-[15px] leading-6" data-sits="">
            {houseLink(
              p.sits,
              p.code,
              <>
                {p.sitsText} <span aria-hidden="true">→</span>
              </>,
              "sits",
              false,
            )}
          </p>
          {p.rules.length > 0 && (
            <p className="period-rules mt-2 text-[15px] leading-6" data-rules="">
              {withNodes(p.rules.length === 1 ? c.rulesOne : c.rulesTwo, {
                first: houseLink(p.rules[0]!, null, ruleText(p.rules[0]!.text), "r1"),
                second: p.rules[1] ? houseLink(p.rules[1], null, ruleText(p.rules[1].text), "r2") : null,
              })}
              <span aria-hidden="true" className="period-rules-arrow text-accent-text">
                {" "}→
              </span>
            </p>
          )}
        </section>

        <section className="card-inner house-card-box" aria-labelledby={`${titleId}-areas`} data-areas="">
          <h2 id={`${titleId}-areas`} className="sub-heading house-card-sub">
            {c.areasHeading}
          </h2>
          {view.areas.none ? (
            <p className="mt-3 text-[15px] leading-6">{view.areas.none}</p>
          ) : (
            <>
              <ul className="area-chips mt-3" data-area-chips="">
                {view.areas.chips.map((ch) => (
                  <li key={ch.area}>
                    <button
                      type="button"
                      className="area-chip"
                      data-area-chip={ch.house}
                      onClick={(e) => onHouse?.(ch.house, null, e.currentTarget)}
                    >
                      <span>
                        {chipBefore}
                        <span className="area-chip-house">{ch.ordinal}</span>
                        {fill(chipAfter, { name: ch.name })}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[14px] leading-[22px] text-muted">{view.areas.reason}</p>
              {view.areas.healthNote && <p className="mt-2 text-[13px] leading-5 text-muted italic">{view.areas.healthNote}</p>}
            </>
          )}
        </section>
      </div>

      {view.sadeSati.length > 0 && (
        <section className="card-inner house-card-box house-card-sky mt-4" aria-labelledby={`${titleId}-ss`} data-period-sade-sati="">
          <h2 id={`${titleId}-ss`} className="sub-heading house-card-sub">
            {c.sadeSati.heading}
          </h2>
          {view.sadeSati.map((ss) => (
            <div key={ss.index} className="mt-3">
              <p className="text-[15px] leading-6 tabular-nums">{ss.text}</p>
              <button type="button" className="house-card-link period-house-link text-left" data-sade-sati={ss.index} onClick={(e) => onSadeSati?.(ss.index, e.currentTarget)}>
                {ss.link} <span aria-hidden="true">→</span>
              </button>
            </div>
          ))}
        </section>
      )}

      {view.toCome.length > 0 && (
        <section className="card-inner house-card-box house-card-sky mt-4" aria-labelledby={`${titleId}-come`} data-to-come="">
          <h2 id={`${titleId}-come`} className="sub-heading house-card-sub">
            {c.toCome.heading}
          </h2>
          <ul className="mt-3 space-y-2 text-[15px] leading-6">
            {view.toCome.map((r) => (
              <li key={r.key} className="to-come-row">
                <span className="to-come-date tabular-nums">{r.date}</span>
                <span className="sr-only">, </span>
                <span>{r.text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] leading-5 text-muted">{view.toComeNote}</p>
        </section>
      )}

      <section className="card-inner house-card-box mt-4" aria-labelledby={`${titleId}-list`}>
        <h2 id={`${titleId}-list`} className="sub-heading house-card-sub">
          {view.listHeading}
        </h2>
        {isMaha ? (
          <>
            <ul className="period-rows mt-3">
              {view.rows.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    className={`period-row period-row-button${r.current ? " period-row-current tier-2" : ""}${r.done ? " period-row-done" : ""}`}
                    aria-label={r.label}
                    data-period={r.key}
                    onClick={(e) => onPeriod?.(r.path, e.currentTarget)}
                  >
                    <span className="period-row-lord">
                      {r.lordName}
                      {r.current && <span className="period-row-now">{c.nowSuffix}</span>}
                      {r.endedBeforeBirth && <span className="period-row-before">{c.beforeBirthSuffix}</span>}
                    </span>
                    {/* Dates and "›" wrap as one (0.9.7a, D-199): the "›" never drops onto a line of its own. */}
                    <span className="period-row-end">
                      <span className="period-row-dates tabular-nums">{r.range}</span>
                      <span aria-hidden="true" className="period-row-arrow">
                        ›
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] leading-5 text-muted">
              <span className="chart-hint-tap">{c.antarHintTap}</span>
              <span className="chart-hint-click">{c.antarHintClick}</span>
            </p>
          </>
        ) : (
          <ol ref={listRef} className="period-rows mt-3">
            {view.rows.map((r) => (
              <li
                key={r.key}
                className={`period-row${r.current ? " period-row-current tier-3" : ""}${r.done ? " period-row-done" : ""}`}
                data-period={r.key}
              >
                <span className="period-row-lord">
                  {r.lordName}
                  {r.current && <span className="period-row-now">{c.nowSuffix}</span>}
                  {r.endedBeforeBirth ? (
                    <span className="period-row-before">{c.beforeBirthSuffix}</span>
                  ) : (
                    r.done && <span className="sr-only">, {c.statusWords.done}</span>
                  )}
                </span>
                <span className="period-row-dates tabular-nums">
                  {r.range}
                  {r.left && <span className="period-row-left"> · {r.left}</span>}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {result && <PeriodCardReadings result={result} path={view.path} t={t} titleId={titleId} />}

      <p className="mt-4 text-[13px] leading-5 text-muted">{view.clock}</p>
    </>
  );
}
