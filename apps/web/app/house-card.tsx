"use client";

// The house card (step 0.5.4, design spec §7.4, D-154, D-155, FR-CH-09): a frosted dialog over the chart
// page that explains one house. It grows out of the tapped box (motion 6: a transform from the box's
// rectangle to the card's, about 300 ms, ease-out; the content fades in as it grows) and shrinks back
// into it on close; with reduced motion it fades in and out in 150 ms. Opening, closing and the history
// entry are app/chart-boxes.tsx's; this file draws the card and runs its two animations.
// - role="dialog", aria-modal, labelled by its h1; focus moves into it, Tab stays inside, Esc closes.
// - Top row: the eyebrow ("HOUSE" / "NAVAMSA HOUSE") as the label of a native house dropdown (spec §3.4;
//   switching changes the content in place, no new animation) and the 44 px ✕.
// - The content scrolls inside the card; the page behind does not scroll (chart-boxes.tsx).
// All words come from en.json (houseCard, planetPage); the content is lib/house-card.ts's view.

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";
import { FADE_MS, GROW_MS, growTransform, type Rect } from "@/lib/card-motion";
import type { BodyCode } from "@/lib/drawn-chart";
import type { HouseCardView } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import { trapFocusIndex } from "@/lib/shell";
import { CloseIcon } from "@/components/icons";
import { Tag } from "@/components/tag";

const FOCUSABLE = 'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function HouseCard({
  view,
  t,
  top,
  closing,
  source,
  planetHref,
  onSelect,
  onRequestClose,
  onClosed,
  onPlanetLink,
}: {
  view: HouseCardView;
  t: Messages;
  /** Where the card starts: just under the header (px from the top of the screen). */
  top: number;
  /** True once a close was asked for: the card shrinks back, then calls onClosed. */
  closing: boolean;
  /** The tapped box on the screen right now (the card grows from it and shrinks back into it). */
  source: () => Rect | null;
  planetHref: (code: BodyCode) => string;
  onSelect: (house: number) => void;
  onRequestClose: () => void;
  onClosed: () => void;
  onPlanetLink: (e: ReactMouseEvent<HTMLAnchorElement>, href: string) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const selectId = useId();
  const c = t.houseCard;

  // Opening: laid out at its open size, then moved onto the box and animated back to no transform.
  useLayoutEffect(() => {
    const card = cardRef.current;
    const inner = innerRef.current;
    if (!card || !inner) return;
    const from = source();
    if (reducedMotion() || !from) {
      card.style.opacity = "0";
      void card.offsetWidth;
      card.style.transition = `opacity ${FADE_MS}ms var(--ease)`;
      card.style.opacity = "1";
    } else {
      const r = card.getBoundingClientRect();
      card.style.transformOrigin = "0 0";
      card.style.transform = growTransform(from, { left: r.left, top: r.top, width: r.width, height: r.height });
      inner.style.opacity = "0";
      void card.offsetWidth;
      card.style.transition = `transform ${GROW_MS}ms var(--ease)`;
      card.style.transform = "none";
      inner.style.transition = `opacity ${Math.round(GROW_MS * 0.6)}ms var(--ease) ${Math.round(GROW_MS * 0.3)}ms`;
      inner.style.opacity = "1";
    }
    card.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the card first appears
  }, []);

  // Closing: back into the box (or a fade), then the card is removed.
  useEffect(() => {
    if (!closing) return;
    const card = cardRef.current;
    const inner = innerRef.current;
    if (!card || !inner) return onClosed();
    const from = source();
    let ms: number;
    if (reducedMotion() || !from) {
      ms = FADE_MS;
      card.style.transition = `opacity ${FADE_MS}ms var(--ease)`;
      card.style.opacity = "0";
    } else {
      ms = GROW_MS;
      card.style.transition = "none";
      card.style.transform = "none";
      const r = card.getBoundingClientRect();
      void card.offsetWidth;
      card.style.transformOrigin = "0 0";
      card.style.transition = `transform ${GROW_MS}ms var(--ease), opacity ${GROW_MS}ms var(--ease)`;
      card.style.transform = growTransform(from, { left: r.left, top: r.top, width: r.width, height: r.height });
      inner.style.transition = `opacity ${Math.round(GROW_MS * 0.4)}ms var(--ease)`;
      inner.style.opacity = "0";
    }
    const timer = window.setTimeout(onClosed, ms + 20);
    return () => window.clearTimeout(timer);
  }, [closing, onClosed, source]);

  // Esc closes; Tab stays inside the card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onRequestClose();
        return;
      }
      const card = cardRef.current;
      if (e.key !== "Tab" || !card) return;
      const items = [...card.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
      const at = items.indexOf(document.activeElement as HTMLElement);
      const to = at < 0 ? (e.shiftKey ? items.length - 1 : 0) : trapFocusIndex(at, items.length, e.shiftKey);
      if (to !== null) {
        e.preventDefault();
        items[to]?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onRequestClose]);

  return (
    <>
      <div className="house-card-backdrop" aria-hidden="true" onPointerDown={(e) => (e.preventDefault(), onRequestClose())} />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="house-card"
        style={{ top }}
        data-kind={view.kind}
        data-house={view.house}
      >
        <div ref={innerRef} className="house-card-inner">
          <div className="house-card-top">
            <div className="min-w-0 flex-1">
              <label htmlFor={selectId} className="house-card-eyebrow type-label">
                {view.eyebrow}
              </label>
              <span className="select-wrap mt-1 max-w-[260px]">
                <select id={selectId} value={view.house} onChange={(e) => onSelect(Number(e.target.value))} className="form-input form-select house-select">
                  {view.options.map((o) => (
                    <option key={o.house} value={o.house}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </span>
            </div>
            <button type="button" className="icon-button house-card-close" aria-label={c.close} onClick={onRequestClose}>
              <CloseIcon />
            </button>
          </div>
          <div className="house-card-scroll relative">
            <HouseCardBody view={view} t={t} titleId={titleId} planetHref={planetHref} onPlanetLink={onPlanetLink} />
          </div>
        </div>
      </div>
    </>
  );
}

/** The card's content (exported for the render tests). */
export function HouseCardBody({
  view,
  t,
  titleId,
  planetHref,
  onPlanetLink,
}: {
  view: HouseCardView;
  t: Messages;
  titleId: string;
  planetHref: (code: BodyCode) => string;
  onPlanetLink?: (e: ReactMouseEvent<HTMLAnchorElement>, href: string) => void;
}) {
  const c = t.houseCard;
  const link = (code: BodyCode, text: string, className = "house-card-link") => {
    const href = planetHref(code);
    return (
      <Link href={href} className={className} onClick={onPlanetLink ? (e) => onPlanetLink(e, href) : undefined}>
        {text} <span aria-hidden="true">→</span>
      </Link>
    );
  };
  return (
    <>
      <h1 id={titleId} className="type-h1 house-card-title">
        {view.title}
      </h1>
      {view.meaning && <p className="type-body-lg mt-3">{view.meaning}</p>}
      {view.description && <p className="mt-2 text-[15px] leading-6 text-muted">{view.description}</p>}

      <div className={view.kind === "d1" ? "house-card-grid mt-6" : "house-card-grid house-card-grid-d9 mt-6"}>
        <section className="card-inner house-card-box" aria-labelledby={`${titleId}-sign`}>
          <h2 id={`${titleId}-sign`} className="sub-heading house-card-sub">
            {c.sign.heading}
          </h2>
          <p className="mt-3 font-display text-[22px] leading-7">{view.signName}</p>
          <p className="mt-1 text-[15px] leading-6 text-muted">{view.signLine}</p>
          <p className="mt-3 text-[15px] leading-6">{link(view.lord, view.lordText)}</p>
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
                  {p.nature && <p className="text-[14px] leading-[22px] text-muted">{p.nature}</p>}
                  {p.facts && <p className="mt-0.5 text-[14px] leading-[22px]">{p.facts}</p>}
                  <p className="mt-1 text-[14px] leading-[22px]">{link(p.code, p.link)}</p>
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

        {view.lifeAreas && (
          <section className="card-inner house-card-box" aria-labelledby={`${titleId}-areas`}>
            <h2 id={`${titleId}-areas`} className="sub-heading house-card-sub">
              {c.lifeAreas.heading}
            </h2>
            <ul className="mt-3 space-y-2">
              {view.lifeAreas.map((a) => (
                <li key={a.area} data-area={a.area}>
                  <p className="text-[15px] leading-6 font-semibold">{a.name}</p>
                  {a.note && <p className="text-[13px] leading-5 text-muted italic">{a.note}</p>}
                </li>
              ))}
            </ul>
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
