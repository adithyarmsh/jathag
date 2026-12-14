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
// - D1 cards since 0.7.5.3.1 (D-250, spec §6.13 "Readings on all screen sizes", board DeclutterHouse): ONE
//   centred column (at most 720 px) in this order on every screen: Summary (title, meaning, description,
//   the 6th's wellness line, SIGN · LORD · PLANETS tiles, the sign line, the 1st house's Lagna line; no
//   whole-chart line since 0.9.7a, D-299: the card has no "i" of its own to carry it) → "Planets in this house" (each planet's facts, then its readings: in the house, in
//   the sign, strong or weak; then its "More about" opener; Rahu and Ketu with their term "i") and
//   "Together here" (one reading per pair) → "Its lord, <planet>" (the lord link, then the house-lord
//   reading) → "Looking at this house" → "Right now" ("Periods that touch this area", the Mahadasha-by-house
//   reading when the running Mahadasha planet sits in or rules this house, with "Open this Mahadasha →"
//   opening that Mahadasha card on top since 0.7.5.3.2, D-253; "In today's sky"). Phones add
//   a row of jump chips under the fixed top row (Summary · Planets here · Its lord · Right now; the
//   current one filled, the same rules as the page's section bar). The readings load when the first D1
//   card opens (lib/readings-loader.ts); without them (loading failed) the facts show as before.
// All words come from en.json (houseCard, readings); the content is lib/house-card.ts's and
// lib/readings.ts's views; the reading texts are @jathag/content's.

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { longestWordEm, tileRowStackAt } from "@/lib/south-chart";
import type { ChartResponse } from "@jathag/api";
import type { Rect } from "@/lib/card-motion";
import { AREA_PERIODS_FOLDED, areaPeriodsFoldLabel, type AreaPeriodsView, type HouseCardView } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import type { GrahaCode } from "@/lib/list-context";
import type { OpenerView } from "@/lib/planet-opener";
import { CloseIcon } from "@/components/icons";
import { InfoPopup } from "@/components/info-popup";
import { ReadingBlock, ReadingGroupHeading } from "@/components/reading-block";
import { usePhone } from "@/components/use-phone";
import { activeIndex, LINE_TOLERANCE } from "@/lib/contents";
import { houseReadingsView, type HouseReadingsView } from "@/lib/readings";
import { HOUSE_CARD, useReadings, type ReadingsState } from "@/lib/readings-loader";
import { Notice } from "@/components/notice";
import { richText } from "@/lib/i18n";
import { CardFrame, scrollIntoCard } from "./card-frame";
import { Chevron } from "./list-bits";

export function HouseCard({
  view,
  result,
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
  onMahadasha,
  onPeriod,
  onRequestClose,
  onClosed,
}: {
  view: HouseCardView;
  /** The chart response (the D1 readings are chosen from it); without it the card shows the facts only. */
  result?: ChartResponse;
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
  /** "Open this Mahadasha" under the Mahadasha-by-house reading: the running Mahadasha's card on top (0.7.5.3.2). */
  onMahadasha?: (el: HTMLElement) => void;
  /** A "Periods that touch this area" row: that Mahadasha ([m]) or Antardasha ([m, a]) card on top (0.7.5.4). */
  onPeriod?: (path: number[], el: HTMLElement) => void;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  const selectId = useId();
  const c = t.houseCard;
  const d1 = view.kind === "d1";
  const readings = useReadings(HOUSE_CARD, d1);
  const phone = usePhone();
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
          {d1 && phone && <JumpChips key={`${view.house}-${nonce}`} t={t} />}
        </>
      }
    >
      <HouseCardBody
        key={`${view.kind}-${view.house}-${nonce}`}
        view={view}
        result={result}
        readings={readings}
        t={t}
        titleId={titleId}
        initialOpen={focusPlanet}
        initialSky={focusSky}
        onLord={onLord}
        onSadeSati={onSadeSati}
        onTransit={onTransit}
        onMahadasha={onMahadasha}
        onPeriod={onPeriod}
      />
    </CardFrame>
  );
}

/** The card's content: the D1 column, or the facts only for the Navamsa and the vargas (exported for the render tests). */
export function HouseCardBody(props: Parameters<typeof HouseCardD1>[0]) {
  return props.view.kind === "d1" ? <HouseCardD1 {...props} /> : <HouseCardFacts view={props.view} t={props.t} titleId={props.titleId} />;
}

/**
 * The card's content for the Navamsa and the other divisional charts (spec §7.4 D9, §7.5): facts only, as
 * before 0.7.5.3.1: the title, the chart's gold note (vargas), the sign and where its lord sits in that
 * chart, the planets in it, and the "house meanings come later" note.
 */
export function HouseCardFacts({ view, t, titleId }: { view: HouseCardView; t: Messages; titleId: string }) {
  const c = t.houseCard;
  const titleRef = useRef<HTMLHeadingElement>(null);
  // A house chosen in the dropdown starts at the top (fix round).
  useLayoutEffect(() => scrollCardToTop(titleRef.current), []);
  return (
    <>
      <h1 ref={titleRef} id={titleId} className="type-h1 house-card-title">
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

      <div className="house-card-grid house-card-grid-d9 mt-6">
        <section className="card-inner house-card-box" aria-labelledby={`${titleId}-sign`}>
          <h2 id={`${titleId}-sign`} className="sub-heading house-card-sub">
            {c.sign.heading}
          </h2>
          <p className="mt-3 font-display text-[22px] leading-7">{view.signName}</p>
          <p className="mt-1 text-[15px] leading-6 text-muted">{view.signLine}</p>
          <p className="mt-3 text-[15px] leading-6" data-lord={view.lord}>
            {view.lordText}
          </p>
        </section>

        <section className="card-inner house-card-box" aria-labelledby={`${titleId}-planets`}>
          <h2 id={`${titleId}-planets`} className="sub-heading house-card-sub">
            {c.planets.heading}
          </h2>
          {view.planets.length ? (
            <ul className="house-card-planets mt-3">
              {view.planets.map((p) => (
                <li key={p.code} data-planet={p.code}>
                  <p className="font-display text-[20px] leading-7">{p.name}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[15px] leading-6 text-muted">{c.planets.none}</p>
          )}
        </section>
      </div>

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

// ---------------------------------------------------------------- the D1 card (step 0.7.5.3.1)

/** The four parts of a D1 card, in order; the phone jump chips name them. */
export const CARD_PARTS = ["summary", "planets", "lord", "now"] as const;
type CardPart = (typeof CARD_PARTS)[number];

/** The D1 card's content: one centred column (exported for the render tests). */
export function HouseCardD1({
  view,
  result,
  readings,
  t,
  titleId,
  initialOpen = null,
  initialSky = false,
  onLord,
  onSadeSati,
  onTransit,
  onMahadasha,
  onPeriod,
}: {
  view: HouseCardView;
  /** With both, the readings (placeholders while loading); without, the facts only (as when loading failed). */
  result?: ChartResponse;
  readings?: ReadingsState;
  t: Messages;
  titleId: string;
  initialOpen?: GrahaCode | null;
  initialSky?: boolean;
  onLord?: (house: number, planet: GrahaCode) => void;
  onSadeSati?: (el: HTMLElement) => void;
  onTransit?: (planet: GrahaCode, el: HTMLElement) => void;
  onMahadasha?: (el: HTMLElement) => void;
  onPeriod?: (path: number[], el: HTMLElement) => void;
}) {
  const c = t.houseCard;
  const [open, setOpen] = useState<ReadonlySet<GrahaCode>>(() => new Set(initialOpen ? [initialOpen] : []));
  const listRef = useRef<HTMLUListElement>(null);
  const skyRef = useRef<HTMLElement>(null);
  // The readings: placeholders while loading, nothing when loading failed (the facts still show).
  const rv: HouseReadingsView | null = useMemo(
    () => (!result || !readings || readings.status === "failed" ? null : houseReadingsView(view.house, result, readings.src, t)),
    [readings, view.house, result, t],
  );

  const colRef = useRef<HTMLDivElement>(null);
  // New content: scrolled to its planet (the planet table, the lord link), to "In today's sky" (the
  // transit chart), or else back to the top, at Summary (the dropdown, fix round).
  useLayoutEffect(() => {
    if (!initialOpen) {
      if (!initialSky) scrollCardToTop(colRef.current);
      return;
    }
    const li = listRef.current?.querySelector<HTMLElement>(`[data-planet="${initialOpen}"]`);
    if (li) scrollIntoCard(li);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when this content appears
  }, []);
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
  const blocksOf = (code: GrahaCode) => rv?.planets.find((p) => p.code === code)?.blocks ?? [];
  const term = (code: GrahaCode) => (code === "Ra" || code === "Ke" ? (readings?.src?.term?.(code === "Ra" ? "rahu" : "ketu") ?? null) : null);
  const partTitle = (part: CardPart, text: string) => (
    <h2 id={`${titleId}-${part}`} className="house-part-title" tabIndex={-1} data-part-heading="">
      {text}
    </h2>
  );

  return (
    <div ref={colRef} className="house-col">
      <section className="house-part" data-card-part="summary" aria-labelledby={titleId}>
        <h1 id={titleId} className="type-h2 house-card-title" tabIndex={-1} data-part-heading="">
          {view.title}
        </h1>
        {view.meaning && <p className="type-body-lg mt-3">{view.meaning}</p>}
        {view.description && <p className="mt-2 text-[15px] leading-6 text-muted">{view.description}</p>}
        {view.healthNote && (
          <p className="mt-2 text-[13px] leading-5 text-muted" data-health-note="">
            {view.healthNote}
          </p>
        )}
        {view.tiles && (
          // Stacked only where a long name would need less than 12 px (D-309); a tile = 20 px padding + 2 px border.
          <dl className="house-tiles mt-4" style={{ "--stack-at": `${tileRowStackAt([view.tiles.sign, view.tiles.lord, view.tiles.planets], 22)}px` } as CSSProperties}>
            {(
              [
                ["sign", c.tiles.sign, view.tiles.sign],
                ["lord", c.tiles.lord, view.tiles.lord],
                ["planets", c.tiles.planets, view.tiles.planets],
              ] as const
            ).map(([key, label, value]) => (
              <div key={key} className="house-tile" data-tile={key}>
                <dt className="house-tile-label">{label}</dt>
                {/* Sized to fit its widest word (0.9.7a, D-251): "Sagittarius" never breaks inside the word. */}
                <dd className="house-tile-value" style={{ "--word-em": longestWordEm(value).toFixed(3) } as CSSProperties}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-3 text-[15px] leading-6 text-muted">{view.signLine}</p>
        {view.lagnaLine && (
          <p className="mt-2 text-[15px] leading-6" data-lagna="">
            {view.lagnaLine}
          </p>
        )}
      </section>

      <section className="house-part" data-card-part="planets" aria-labelledby={`${titleId}-planets`}>
        {partTitle("planets", c.planets.heading)}
        {view.planets.length ? (
          <ul ref={listRef} className="house-card-planets house-planet-list">
            {view.planets.map((p) => {
              const info = term(p.code);
              return (
                <li key={p.code} data-planet={p.code}>
                  <div className="house-planet-name">
                    <h3 className="font-display text-[20px] leading-7 font-normal">{p.name}</h3>
                    {info && <InfoPopup label={info.label} title={info.title} body={info.body} more={info.more} />}
                  </div>
                  {p.nature && <p className="text-[14px] leading-[22px] text-muted">{p.nature}</p>}
                  {p.facts && <p className="mt-0.5 text-[14px] leading-[22px]">{p.facts}</p>}
                  {p.combust && <p className="text-[14px] leading-[22px] text-muted">{p.combust}</p>}
                  {blocksOf(p.code).length > 0 && (
                    <div className="reading-list mt-3">
                      {blocksOf(p.code).map((b) => (
                        <ReadingBlock key={b.key} view={b} t={t} level={4} />
                      ))}
                    </div>
                  )}
                  {p.opener && (
                    <PlanetOpener opener={p.opener} t={t} id={`${titleId}-${p.code}`} open={open.has(p.code)} onToggle={() => toggle(p.code)} onSadeSati={onSadeSati} />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-[15px] leading-6 text-muted">{c.planets.none}</p>
        )}
        {rv && rv.together.length > 0 && (
          <div className="house-together" data-together="">
            <h3 className="sub-heading house-card-sub">{c.together}</h3>
            <div className="reading-list mt-3">
              {rv.together.map((b) => (
                <ReadingBlock key={b.key} view={b} t={t} level={4} />
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="house-part" data-card-part="lord" aria-labelledby={`${titleId}-lord`}>
        {partTitle("lord", view.lordHeading ?? "")}
        <p className="mt-2 text-[15px] leading-6" data-lord={view.lord}>
          {view.lordHouse !== null && onLord ? (
            <button type="button" className="house-card-link text-left" onClick={() => onLord(view.lordHouse!, view.lord)}>
              {view.lordText} <span aria-hidden="true">→</span>
            </button>
          ) : (
            view.lordText
          )}
        </p>
        {rv?.lord && (
          <div className="reading-list mt-3">
            <ReadingBlock view={rv.lord} t={t} />
          </div>
        )}
      </section>

      {view.looking && (
        <section className="card-inner house-card-box house-part-box" aria-labelledby={`${titleId}-looking`}>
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

      <section className="house-part" data-card-part="now" aria-labelledby={`${titleId}-now`}>
        {partTitle("now", c.rightNow)}
        {view.periods && <AreaPeriods view={view.periods} t={t} titleId={titleId} onPeriod={onPeriod} />}
        {rv?.mahadasha && (
          <div className="reading-list mt-4">
            <ReadingBlock view={rv.mahadasha} t={t} tone="mahadasha" />
            {onMahadasha && !rv.mahadasha.pending && (
              <p className="text-[15px] leading-6" data-open-mahadasha="">
                <button type="button" className="house-card-link text-left" onClick={(e) => onMahadasha(e.currentTarget)}>
                  {t.readings.openMahadasha} <span aria-hidden="true">→</span>
                </button>
              </p>
            )}
          </div>
        )}
        {view.sky && (
          <section ref={skyRef} className="card-inner house-card-box house-card-sky mt-4" aria-labelledby={`${titleId}-sky`} data-sky="">
            <h3 id={`${titleId}-sky`} className="sub-heading house-card-sub">
              {c.sky.heading}
            </h3>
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
      </section>
    </div>
  );
}

/** No scroll event for this long: a jump's own scroll has ended (where there is no scrollend). */
const SCROLL_IDLE_MS = 150;

/**
 * The phone jump chips (spec §6.13, board DeclutterHouse): under the fixed top row and part of it, one
 * small chip per part of the card; the current part's chip is filled. The same rules as the page's section
 * bar (app/contents-panel.tsx, lib/contents.ts): the current part is the last one whose top has reached the
 * line where jumps land (just under the fixed rows), the last one at the end of the card; a chosen chip is
 * current at once and stays so until the reader scrolls by hand; the jump is smooth (instant with reduced
 * motion) and moves focus to the part's heading, which lands just under the fixed rows.
 */
export function JumpChips({ t }: { t: Messages }) {
  const c = t.houseCard;
  const navRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState<CardPart>("summary");
  const chosen = useRef<{ pin: (p: CardPart) => void } | null>(null);

  useEffect(() => {
    const scroller = navRef.current?.closest<HTMLElement>(".house-card-scroll");
    if (!scroller) return;
    let frame = 0;
    let pinned: CardPart | null = null;
    let jumping = false;
    let idle: number | undefined;
    const parts = () => CARD_PARTS.map((p) => scroller.querySelector<HTMLElement>(`[data-card-part="${p}"]`));
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (pinned) return setActive(pinned);
        const head = scroller.querySelector<HTMLElement>(":scope > .card-head");
        const line = scroller.getBoundingClientRect().top + (head?.offsetHeight ?? 0) + 12 + LINE_TOLERANCE;
        const tops = parts().map((e) => (e ? e.getBoundingClientRect().top : Number.POSITIVE_INFINITY));
        const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
        setActive(CARD_PARTS[activeIndex(tops, line, atEnd)]!);
      });
    };
    const jumpEnded = () => {
      jumping = false;
    };
    const waitForEnd = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(jumpEnded, SCROLL_IDLE_MS);
    };
    const onScroll = () => {
      if (jumping) waitForEnd();
      else pinned = null;
      measure();
    };
    chosen.current = {
      pin: (p) => {
        pinned = p;
        jumping = true;
        waitForEnd();
        setActive(p);
      },
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("scrollend", jumpEnded);
    window.addEventListener("resize", measure);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    const body = scroller.querySelector(".house-card-body");
    if (body) ro?.observe(body);
    measure();
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("scrollend", jumpEnded);
      window.removeEventListener("resize", measure);
      ro?.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(idle);
      chosen.current = null;
    };
  }, []);

  // The current chip stays in view as the row scrolls sideways (as the section bar's).
  useEffect(() => {
    const list = navRef.current?.querySelector<HTMLElement>(".card-jump-list");
    const chip = list?.querySelector<HTMLElement>(`[data-part="${active}"]`);
    if (!list || !chip) return;
    const left = chip.offsetLeft - list.offsetLeft;
    const right = left + chip.offsetWidth;
    let to: number | null = null;
    if (left - 8 < list.scrollLeft) to = left - 8;
    else if (right + 8 > list.scrollLeft + list.clientWidth) to = right + 8 - list.clientWidth;
    if (to === null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ left: Math.max(0, to), behavior: reduce ? "auto" : "smooth" });
  }, [active]);

  const go = (p: CardPart) => {
    const scroller = navRef.current?.closest<HTMLElement>(".house-card-scroll");
    const part = scroller?.querySelector<HTMLElement>(`[data-card-part="${p}"]`);
    if (!scroller || !part) return;
    chosen.current?.pin(p);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollIntoCard(part, 12, reduce ? "auto" : "smooth");
    part.querySelector<HTMLElement>("[data-part-heading]")?.focus({ preventScroll: true });
  };

  return (
    <nav ref={navRef} aria-label={c.chipsLabel} className="card-jump">
      <ul className="card-jump-list">
        {CARD_PARTS.map((p) => (
          <li key={p}>
            <button type="button" className="chip card-jump-chip" data-part={p} aria-current={active === p ? "true" : undefined} onClick={() => go(p)}>
              {c.chips[p]}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The card's scrolling part back to its top (no animation): new content starts at its first line. */
function scrollCardToTop(el: HTMLElement | null) {
  const scroller = el?.closest<HTMLElement>(".house-card-scroll");
  if (scroller) scroller.scrollTop = 0;
}

/**
 * "Periods that touch this area" (step 0.7.5.4, design spec §6.13 last paragraph, D-255, FR-LA-03): an inner
 * card in the D1 card's "Right now" part. The heading with one term-style "i" (the rule, once), the window
 * line, then one row button per period (lib/house-card.ts areaPeriods) in the period-row look: the level
 * label in its tier colour, the period, its dates and the reason; the running ones marked "· now" and
 * highlighted. Each row opens that period card on top (focus comes back to the row). Phones show the first
 * AREA_PERIODS_FOLDED rows and a fold button "Show all <n> periods" (not remembered; the other rows are only
 * hidden below 640 px, so tablets and desktop show all). `defaultOpen` is for the render tests only.
 */
export function AreaPeriods({
  view,
  t,
  titleId,
  onPeriod,
  defaultOpen = false,
}: {
  view: AreaPeriodsView;
  t: Messages;
  titleId: string;
  onPeriod?: (path: number[], el: HTMLElement) => void;
  defaultOpen?: boolean;
}) {
  const w = t.houseCard.periods;
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  const fold = areaPeriodsFoldLabel(view.rows.length, open, t);
  return (
    <section className="card-inner house-card-periods mt-3" aria-labelledby={`${titleId}-periods`} data-area-periods="">
      <ReadingGroupHeading
        as="h3"
        id={`${titleId}-periods`}
        className="type-h3"
        text={w.heading}
        term={{ label: w.infoLabel, title: w.infoTitle, body: w.infoBody }}
      />
      {view.window && <p className="mt-1 text-[14px] leading-[22px] text-muted" data-periods-window="">{view.window}</p>}
      {view.none ? (
        <p className="mt-3 text-[15px] leading-6" data-periods-none="">
          {view.none}
        </p>
      ) : (
        <ol id={listId} className="period-rows area-period-rows mt-3">
          {view.rows.map((r, i) => (
            <li key={r.key} className={open || i < AREA_PERIODS_FOLDED ? undefined : "max-sm:hidden"} data-fold={i < AREA_PERIODS_FOLDED ? "shown" : "hidden"}>
              <button
                type="button"
                className={`period-row period-row-button area-period-row ${r.level === "mahadasha" ? "tier-1" : "tier-2"}${r.current ? " period-row-current" : ""}`}
                aria-label={r.ariaLabel}
                data-period={r.key}
                data-level={r.level}
                data-current={r.current ? "" : undefined}
                onClick={(e) => onPeriod?.(r.path, e.currentTarget)}
              >
                <span className="area-period-main">
                  <span className="tier-label">{r.label}</span>
                  <span className="period-row-lord area-period-title">
                    {r.title}
                    {r.current && <span className="period-row-now">{t.periodCard.nowSuffix}</span>}
                  </span>
                  <span className="area-period-meta">
                    <span className="period-row-dates tabular-nums">{r.range}</span>
                    <span className="area-period-reason">{r.reasonText}</span>
                  </span>
                </span>
                <span aria-hidden="true" className="period-row-arrow">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {fold && (
        <button type="button" className="fold-button sm:hidden" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)} data-fold-button="area-periods">
          {fold}
        </button>
      )}
      <p className="mt-3 text-[13px] leading-5 text-muted">{view.clock}</p>
    </section>
  );
}
