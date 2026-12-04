"use client";

// The house card (step 0.5.4, design spec §7.4, D-154, D-155, FR-CH-09; planets inside from 0.5.5, D-158):
// a frosted dialog over the chart page that explains one house. Its frame, growth from the tapped box (or
// the planet table's name) and closing are app/card-frame.tsx's; opening, the history entry and switching
// houses are app/card-host.tsx's. This file draws the card's content.
// - Top row, fixed while the card scrolls (step 0.6.3.3.1, D-197 Q3 A, D-198): a native house dropdown
//   (spec §3.4; switching changes the content in place, no new animation; named "House" / "Navamsa house"
//   for screen readers, no eyebrow) and the 44 px ✕. The D1 title is the house's life area; the dialog is
//   named "<nth> house, <Sign>: <area>". Navamsa and the vargas keep "Navamsa 5th house · Sagittarius".
// - D2 … D12 cards (step 0.6.1.1, spec §7.5): facts only like the D9, with the chart's gold note under the title.
// - Every planet of a D1 card has a "More about <Planet>" opener (spec §3.9, closed by default) with its
//   own facts (lib/planet-opener.ts). The lord link in "The sign here" switches the card in place to the
//   lord's house with the lord's opener open and scrolled into view. D9 cards are facts only.
// - D1 cards since 0.6.3.1 (spec §7.4): "In today's sky", one row per planet passing through the house
//   today, each opening its transit card on top; Saturn's Sade Sati line opens the Sade Sati card on top.
// All words come from en.json (houseCard); the content is lib/house-card.ts's view.

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Rect } from "@/lib/card-motion";
import type { HouseCardView } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import type { GrahaCode } from "@/lib/list-context";
import type { OpenerView } from "@/lib/planet-opener";
import { CloseIcon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { Tag } from "@/components/tag";
import { richText } from "@/lib/i18n";
import { CardFrame, scrollIntoCard } from "./card-frame";
import { Chevron } from "./list-bits";

export function HouseCard({
  view,
  t,
  top,
  closing,
  source,
  layer,
  active,
  focusPlanet,
  focusSky = false,
  nonce,
  onSelect,
  onLord,
  onSadeSati,
  onTransit,
  onRequestClose,
  onClosed,
}: {
  view: HouseCardView;
  t: Messages;
  /** Where the card starts: just under the header (px from the top of the screen). */
  top: number;
  /** True once a close was asked for: the card shrinks back, then calls onClosed. */
  closing: boolean;
  /** Where it was opened from, on the screen right now (it grows from it and shrinks back into it). */
  source: () => Rect | null;
  /** Its place in the stack of open cards, and whether it is the top one (app/card-frame.tsx). */
  layer?: number;
  active?: boolean;
  /** The planet whose opener is open when this content appears. */
  focusPlanet: GrahaCode | null;
  /** "In today's sky" scrolled into view when this content appears (the transit chart's boxes, D-208). */
  focusSky?: boolean;
  /** A new number = new content (dropdown or lord link): the openers start again. */
  nonce: number;
  onSelect: (house: number) => void;
  onLord: (house: number, planet: GrahaCode) => void;
  /** Saturn's Sade Sati line: the Sade Sati card on top. */
  onSadeSati: (el: HTMLElement) => void;
  /** An "In today's sky" row: that planet's transit card on top. */
  onTransit: (planet: GrahaCode, el: HTMLElement) => void;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  const selectId = useId();
  const c = t.houseCard;
  return (
    <CardFrame
      className="house-card"
      labelledBy={titleId}
      label={view.dialogLabel}
      top={top}
      closing={closing}
      source={source}
      layer={layer}
      active={active}
      onRequestClose={onRequestClose}
      onClosed={onClosed}
      data={{ "data-kind": view.kind, "data-house": view.house }}
      head={
        <>
          <span className="select-wrap house-select-wrap min-w-0 flex-1">
            <select
              id={selectId}
              aria-label={view.selectLabel}
              value={view.house}
              onChange={(e) => onSelect(Number(e.target.value))}
              className="form-input form-select house-select"
            >
              {view.options.map((o) => (
                <option key={o.house} value={o.house}>
                  {o.label}
                </option>
              ))}
            </select>
          </span>
          <button type="button" className="icon-button house-card-close" aria-label={c.close} onClick={onRequestClose}>
            <CloseIcon />
          </button>
        </>
      }
    >
      <HouseCardBody key={`${view.kind}-${view.house}-${nonce}`} view={view} t={t} titleId={titleId} initialOpen={focusPlanet} initialSky={focusSky} onLord={onLord} onSadeSati={onSadeSati} onTransit={onTransit} />
    </CardFrame>
  );
}

/** The card's content (exported for the render tests). */
export function HouseCardBody({
  view,
  t,
  titleId,
  initialOpen = null,
  initialSky = false,
  onLord,
  onSadeSati,
  onTransit,
}: {
  view: HouseCardView;
  t: Messages;
  titleId: string;
  /** The planet whose opener is open (and scrolled into view) when this content appears. */
  initialOpen?: GrahaCode | null;
  /** "In today's sky" is scrolled into view when this content appears (the transit chart, D-208). */
  initialSky?: boolean;
  onLord?: (house: number, planet: GrahaCode) => void;
  onSadeSati?: (el: HTMLElement) => void;
  onTransit?: (planet: GrahaCode, el: HTMLElement) => void;
}) {
  const c = t.houseCard;
  const [open, setOpen] = useState<ReadonlySet<GrahaCode>>(() => new Set(initialOpen ? [initialOpen] : []));
  const listRef = useRef<HTMLUListElement>(null);
  const skyRef = useRef<HTMLElement>(null);

  // Opened for one planet (the planet table, the lord link): its row is scrolled into view in the card.
  useLayoutEffect(() => {
    if (!initialOpen) return;
    const li = listRef.current?.querySelector<HTMLElement>(`[data-planet="${initialOpen}"]`);
    if (li) scrollIntoCard(li);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when this content appears
  }, []);

  // Opened from the transit chart: its "In today's sky" block is scrolled into view (step 0.6.3.3.2).
  useLayoutEffect(() => {
    if (initialSky && skyRef.current) scrollIntoCard(skyRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when this content appears
  }, []);

  const toggle = (code: GrahaCode) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  return (
    <>
      <h1 id={titleId} className={view.kind === "d1" ? "type-h2 house-card-title" : "type-h1 house-card-title"}>
        {view.title}
      </h1>
      {view.chartNote && (
        <Notice className="house-card-note mt-3">
          {richText(view.chartNote, (part, key) => (
            <strong key={key} className="font-semibold">
              {part}
            </strong>
          ))}
        </Notice>
      )}
      {view.meaning && <p className="type-body-lg mt-3">{view.meaning}</p>}
      {view.description && <p className="mt-2 text-[15px] leading-6 text-muted">{view.description}</p>}
      {view.healthNote && (
        <p className="mt-2 text-[13px] leading-5 text-muted" data-health-note="">
          {view.healthNote}
        </p>
      )}

      <div className={view.kind === "d1" ? "house-card-grid mt-6" : "house-card-grid house-card-grid-d9 mt-6"}>
        <section className="card-inner house-card-box" aria-labelledby={`${titleId}-sign`}>
          <h2 id={`${titleId}-sign`} className="sub-heading house-card-sub">
            {c.sign.heading}
          </h2>
          <p className="mt-3 font-display text-[22px] leading-7">{view.signName}</p>
          <p className="mt-1 text-[15px] leading-6 text-muted">{view.signLine}</p>
          <p className="mt-3 text-[15px] leading-6" data-lord={view.lord}>
            {view.lordHouse !== null && onLord ? (
              <button type="button" className="house-card-link text-left" onClick={() => onLord(view.lordHouse!, view.lord)}>
                {view.lordText} <span aria-hidden="true">→</span>
              </button>
            ) : (
              view.lordText
            )}
          </p>
          {view.lagnaLine && (
            <p className="mt-2 text-[15px] leading-6" data-lagna="">
              {view.lagnaLine}
            </p>
          )}
        </section>

        <section className="card-inner house-card-box" aria-labelledby={`${titleId}-planets`}>
          <h2 id={`${titleId}-planets`} className="sub-heading house-card-sub">
            {c.planets.heading}
          </h2>
          {view.planets.length ? (
            <ul ref={listRef} className="house-card-planets mt-3">
              {view.planets.map((p) => (
                <li key={p.code} data-planet={p.code}>
                  <p className="font-display text-[20px] leading-7">{p.name}</p>
                  {p.nature && <p className="text-[14px] leading-[22px] text-muted">{p.nature}</p>}
                  {p.facts && <p className="mt-0.5 text-[14px] leading-[22px]">{p.facts}</p>}
                  {p.combust && <p className="text-[14px] leading-[22px] text-muted">{p.combust}</p>}
                  {p.opener && (
                    <PlanetOpener opener={p.opener} t={t} id={`${titleId}-${p.code}`} open={open.has(p.code)} onToggle={() => toggle(p.code)} onSadeSati={onSadeSati} />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[15px] leading-6 text-muted">{c.planets.none}</p>
          )}
        </section>

        {view.looking && (
          <section className="card-inner house-card-box" aria-labelledby={`${titleId}-looking`}>
            <h2 id={`${titleId}-looking`} className="sub-heading house-card-sub">
              {c.looking.heading}
            </h2>
            {view.looking.lines.map((l) => (
              <p key={l} className="mt-3 text-[15px] leading-6" data-looking="">
                {l}
              </p>
            ))}
            {view.looking.none && <p className="mt-3 text-[15px] leading-6">{view.looking.none}</p>}
            <p className="mt-2 text-[13px] leading-5 text-muted">{c.looking.explainer}</p>
          </section>
        )}

      </div>

      {view.active && (
        <section className="card-inner house-card-active mt-4" aria-labelledby={`${titleId}-active`}>
          <h2 id={`${titleId}-active`} className="type-h3">
            {c.active.heading}
          </h2>
          <p className="mt-1 text-[15px] leading-6 text-muted">{view.active.explainer}</p>
          <div className="house-card-when mt-4">
            <div data-when="now">
              <h3 className="sub-heading house-card-sub">{c.active.now}</h3>
              {view.active.now.map((r) => (
                <div key={r.level} className={`tier ${r.level === "mahadasha" ? "tier-1" : "tier-2"} house-card-tier`}>
                  <p className="tier-label">{r.label}</p>
                  <p className="mt-0.5 text-[15px] leading-6 font-semibold tabular-nums">{r.text}</p>
                </div>
              ))}
              {view.active.notActive && <p className="mt-3 text-[15px] leading-6">{view.active.notActive}</p>}
            </div>
            <div data-when="next">
              <h3 className="sub-heading house-card-sub">{c.active.next}</h3>
              {view.active.next && (
                <div className={`tier ${view.active.next.level === "mahadasha" ? "tier-1" : "tier-2"} house-card-tier`}>
                  <p className="tier-label">{view.active.next.label}</p>
                  <p className="mt-0.5 text-[15px] leading-6 font-semibold tabular-nums">{view.active.next.text}</p>
                </div>
              )}
              {view.active.nextNone && <p className="mt-3 text-[15px] leading-6">{view.active.nextNone}</p>}
            </div>
          </div>
          <p className="mt-3 text-[13px] leading-5 text-muted">{view.active.clock}</p>
        </section>
      )}

      {view.sky && (
        <section ref={skyRef} className="card-inner house-card-box house-card-sky mt-4" aria-labelledby={`${titleId}-sky`} data-sky="">
          <h2 id={`${titleId}-sky`} className="sub-heading house-card-sub">
            {c.sky.heading}
          </h2>
          {view.sky.none ? (
            <p className="mt-3 text-[15px] leading-6">{view.sky.none}</p>
          ) : (
            <>
              <p className="mt-3 text-[14px] leading-[22px] text-muted">{view.sky.intro}</p>
              <ul className="period-rows mt-2">
                {view.sky.rows.map((r) => (
                  <li key={r.code}>
                    <button
                      type="button"
                      className="period-row period-row-button"
                      aria-label={r.label}
                      data-sky-planet={r.code}
                      onClick={(e) => onTransit?.(r.code, e.currentTarget)}
                    >
                      <span className="period-row-lord">{r.name}</span>
                      <span className="period-row-dates tabular-nums">
                        {r.note} <span aria-hidden="true">→</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {view.comingSoon && (
        <section className="house-card-soon mt-4" aria-labelledby={`${titleId}-meaning`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id={`${titleId}-meaning`} className="type-h3">
              {c.meaning.heading}
            </h2>
            <Tag kind="soon">{t.pages.placeholder.comingSoon}</Tag>
          </div>
          <p className="mt-2 text-[15px] leading-6">{view.comingSoon}</p>
        </section>
      )}

      {view.navamsaNote && <p className="house-card-soon mt-4 text-[15px] leading-6">{view.navamsaNote}</p>}
    </>
  );
}

/**
 * "More about <Planet>" (spec §3.9, §7.4): a full-width row button (aria-expanded, closed by default) and,
 * when open, the planet's facts, each a small uppercase label over one line, indented with a 2 px guide.
 */
export function PlanetOpener({
  opener,
  t,
  id,
  open,
  onToggle,
  onSadeSati,
}: {
  opener: OpenerView;
  t: Messages;
  id: string;
  open: boolean;
  onToggle: () => void;
  onSadeSati?: (el: HTMLElement) => void;
}) {
  const l = t.houseCard.opener.labels;
  const fact = (key: string, label: string, value: ReactNode) => (
    <div key={key} data-fact={key}>
      <dt className="opener-fact-label">{label}</dt>
      <dd className="opener-fact-value">{value}</dd>
    </div>
  );
  return (
    <div className="opener planet-opener mt-3">
      <button type="button" className="opener-button planet-opener-button" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="planet-opener-label sub-heading">{opener.label}</span>
        <Chevron open={open} />
      </button>
      {open && (
        <dl id={id} className="opener-body planet-opener-body">
          {fact("navamsa", l.navamsa, opener.navamsa)}
          {opener.rules && fact("rules", l.rules, opener.rules)}
          {opener.looksAt && fact("looks-at", l.looksAt, opener.looksAt)}
          {fact("looked-at-by", l.lookedAtBy, opener.lookedAtBy)}
          {fact(
            "periods",
            l.periods,
            opener.periods.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            )),
          )}
          {fact("sky", l.sky, opener.sky)}
          {opener.sadeSati &&
            fact(
              "sade-sati",
              l.sadeSati,
              <button type="button" className="house-card-link text-left" onClick={(e) => onSadeSati?.(e.currentTarget)}>
                {opener.sadeSati} <span aria-hidden="true">→</span>
              </button>,
            )}
        </dl>
      )}
    </div>
  );
}
