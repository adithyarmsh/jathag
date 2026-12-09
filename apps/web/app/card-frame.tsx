"use client";

// The frosted detail card's frame (design spec §2 motion 6, §7.3, §7.4; D-154, D-158): ONE dialog shell
// for the house card (step 0.5.4) and the "How to read your chart" guide card (step 0.5.5), so both grow
// and close the same way.
// - It grows out of the element it was opened from (a transform from that element's rectangle to the
//   card's, about 300 ms, ease-out; the content fades in as it grows) and shrinks back into it on close;
//   with reduced motion it fades in and out in 150 ms.
// - role="dialog", aria-modal, labelled by the card's title; focus moves into it, Tab stays inside, Esc
//   asks to close. A click or tap outside (on the invisible backdrop) asks to close too.
// - Cards stack (step 0.6.2: a period card, an Antardasha card on it, a house card on that): each layer
//   sits above the one below (`layer`), and only the top one (`active`) takes keys; the ones under it are
//   inert (no clicks, no focus, hidden from screen readers) until they are on top again.
// - Detail cards (house, period, Sade Sati, transit; step 0.6.3.3.1, D-197, D-198) pass their top row as
//   `head`: it stays fixed at the top of the card's own scrolling part (position: sticky) on a near-solid
//   card-coloured background while the content scrolls under it; a 1 px line appears under it once scrolled.
// - Every card dims the page (step 0.6.3.4, D-213; all cards since 0.6.3.4.A, D-216, FR-UI-17): the
//   backdrop of the BOTTOM card of the stack (layer 0) is a scrim over everything behind (the header and
//   the stars included), fading in and out with that card (at once with reduced motion); cards stacked on
//   top keep an invisible backdrop (still their outside click), so the page is never dimmed twice. Every
//   card carries the pop-up shadow (`.card-dim`, `--popup-scrim` / `--popup-shadow` per theme). Where a
//   card sits is its own: the detail cards on the bottom edge; the birth-form pop-ups float from 1024 px
//   (`.card-float`, app/profiles/new-chart.tsx, D-214).
// - `fit` (step 0.9.5, D-227; the About page's full-text pop-ups): the card is only as tall as its content,
//   still rising from the bottom edge, at most from `top` (just under the header) down; only longer content
//   scrolls inside. No empty space under a short text.
// Opening, closing, the history entries and where focus goes back are app/card-host.tsx's.

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { FADE_MS, GROW_MS, growTransform, type Rect } from "@/lib/card-motion";
import { trapFocusIndex } from "@/lib/shell";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function CardFrame({
  className,
  labelledBy,
  top,
  closing,
  source,
  closeTo = null,
  layer = 0,
  active = true,
  onRequestClose,
  onClosed,
  closeOnOutside = true,
  label,
  head,
  data,
  fit = false,
  children,
}: {
  /** "house-card" or "house-card guide-card" (sizes in globals.css). */
  className: string;
  labelledBy: string;
  /** Where the card starts: just under the header (px from the top of the screen). */
  top: number;
  /** True once a close was asked for: the card shrinks back, then calls onClosed. */
  closing: boolean;
  /** The element it was opened from, on the screen right now (it grows from it and shrinks back into it). */
  source: () => Rect | null;
  /** Where it shrinks back into on close, when that is not where it grew from. */
  closeTo?: (() => Rect | null) | null;
  /** Its place in the stack of open cards (0 = the first). */
  layer?: number;
  /** True for the top card of the stack: it takes keys; the others are inert. */
  active?: boolean;
  onRequestClose: () => void;
  onClosed: () => void;
  /** False: a click outside does nothing (no card uses it since 0.6.3.3.1: the New chart pop-ups keep typed details in memory instead, D-197). */
  closeOnOutside?: boolean;
  /** A full name for the dialog ("Jupiter Mahadasha, now"); without it the dialog is named by `labelledBy`. */
  label?: string;
  /**
   * The card's fixed top row (step 0.6.3.3.1, D-197, D-198): with it the frame draws the scrolling part
   * itself, the row first and sticky at its top (`.card-head`), the content (`children`) under it in
   * `.house-card-body`; a 1 px line appears under the row once the content is scrolled (data-scrolled).
   */
  head?: ReactNode;
  /** data-* attributes for tests and styling. */
  data?: Record<`data-${string}`, string | number>;
  /** As tall as its content, up to the normal maximum (from `top` to the bottom of the screen), D-227. */
  fit?: boolean;
  children: ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // The fixed row's height, so focus and scrollIntoCard never leave an element hidden under it.
  useLayoutEffect(() => {
    const row = headRef.current;
    const scroller = scrollRef.current;
    if (!row || !scroller) return;
    const set = () => scroller.style.setProperty("--card-head-h", `${row.offsetHeight}px`);
    set();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(set);
    ro.observe(row);
    return () => ro.disconnect();
  }, []);

  // The line under the fixed row shows once the content has moved under it (an attribute, no re-render).
  const onScroll = () => {
    const row = headRef.current;
    const scroller = scrollRef.current;
    if (!row || !scroller) return;
    row.toggleAttribute("data-scrolled", scroller.scrollTop > 2);
  };

  // Opening: laid out at its open size, then moved onto the source and animated back to no transform.
  useLayoutEffect(() => {
    const card = cardRef.current;
    const inner = innerRef.current;
    if (!card || !inner) return;
    const from = source();
    const scrim = layer === 0 ? backdropRef.current : null;
    if (scrim && !reducedMotion()) {
      scrim.style.opacity = "0";
      void scrim.offsetWidth;
      scrim.style.transition = `opacity ${from ? GROW_MS : FADE_MS}ms var(--ease)`;
      scrim.style.opacity = "1";
    }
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

  // The latest callbacks, so a re-render while closing does not restart the closing animation.
  const latest = useRef({ source, closeTo, onClosed, layer });
  useEffect(() => {
    latest.current = { source, closeTo, onClosed, layer };
  });

  // Closing: back into the source (or a fade), then the card is removed.
  useEffect(() => {
    if (!closing) return;
    const { source, closeTo, onClosed, layer } = latest.current;
    const card = cardRef.current;
    const inner = innerRef.current;
    if (!card || !inner) return onClosed();
    const from = (closeTo ?? source)();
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
    const scrim = backdropRef.current;
    if (layer === 0 && scrim) {
      scrim.style.transition = reducedMotion() ? "none" : `opacity ${ms}ms var(--ease)`;
      scrim.style.opacity = "0";
    }
    const timer = window.setTimeout(onClosed, ms + 20);
    return () => window.clearTimeout(timer);
  }, [closing]);

  // Esc closes; Tab stays inside the card (the top card only).
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Already handled inside the card (e.g. the place list of the New chart form closing): not a close.
        if (e.defaultPrevented) return;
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
  }, [onRequestClose, active]);

  return (
    <>
      <div
        ref={backdropRef}
        // only the bottom card of a stack shows the scrim: the page is never dimmed twice (D-216)
        className={layer === 0 ? "house-card-backdrop card-scrim" : "house-card-backdrop"}
        aria-hidden="true"
        style={{ zIndex: 60 + layer * 2 }}
        onPointerDown={(e) => (e.preventDefault(), active && closeOnOutside && onRequestClose())}
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={label ? undefined : labelledBy}
        aria-label={label}
        tabIndex={-1}
        className={`${className} card-dim`}
        style={cardPlace(top, layer, fit)}
        inert={!active}
        {...data}
      >
        <div ref={innerRef} className="house-card-inner">
          {head ? (
            <div ref={scrollRef} className="house-card-scroll card-head-scroll relative" onScroll={onScroll}>
              <div ref={headRef} className="house-card-top card-head" data-card-head="">
                {head}
              </div>
              <div className="house-card-body">{children}</div>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </>
  );
}

/**
 * Where the card sits: from `top` (just under the header) to the bottom of the screen, or, with `fit`,
 * on the bottom edge and only as tall as its content, never higher than `top` (D-227).
 */
export function cardPlace(top: number, layer: number, fit: boolean) {
  const zIndex = 61 + layer * 2;
  return fit ? { top: "auto", maxHeight: `calc(100dvh - ${top}px)`, zIndex } : { top, zIndex };
}

/**
 * Scrolls `el` into view inside the card's scrolling part, without touching the page behind (whose
 * scrolling is locked) and without being misled by the card's grow transform (offsets, not rectangles).
 */
export function scrollIntoCard(el: HTMLElement, gap = 12, behavior: ScrollBehavior = "auto") {
  const scroller = el.closest<HTMLElement>(".house-card-scroll");
  if (!scroller) return;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== scroller) {
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  // A card with a fixed top row (step 0.6.3.3.1): the element lands just under the row, not behind it.
  const head = scroller.querySelector<HTMLElement>(":scope > .card-head");
  if (n === scroller) scroller.scrollTo({ top: Math.max(0, y - gap - (head?.offsetHeight ?? 0)), behavior });
}
