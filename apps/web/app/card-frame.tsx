"use client";

// The frosted detail card's frame (design spec §2 motion 6, §7.3, §7.4; D-154, D-158): ONE dialog shell
// for the house card (step 0.5.4) and the "How to read your chart" guide card (step 0.5.5), so both grow
// and close the same way.
// - It grows out of the element it was opened from (a transform from that element's rectangle to the
//   card's, about 300 ms, ease-out; the content fades in as it grows) and shrinks back into it on close;
//   with reduced motion it fades in and out in 150 ms.
// - role="dialog", aria-modal, labelled by the card's title; focus moves into it, Tab stays inside, Esc
//   asks to close. A click or tap outside (on the invisible backdrop) asks to close too.
// Opening, closing, the history entry and where focus goes back are app/card-host.tsx's.

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { FADE_MS, GROW_MS, growTransform, type Rect } from "@/lib/card-motion";
import { trapFocusIndex } from "@/lib/shell";

const FOCUSABLE = 'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function CardFrame({
  className,
  labelledBy,
  top,
  closing,
  source,
  onRequestClose,
  onClosed,
  data,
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
  onRequestClose: () => void;
  onClosed: () => void;
  /** data-* attributes for tests and styling. */
  data?: Record<`data-${string}`, string | number>;
  children: ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  // Opening: laid out at its open size, then moved onto the source and animated back to no transform.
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

  // Closing: back into the source (or a fade), then the card is removed.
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
      <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} className={className} style={{ top }} {...data}>
        <div ref={innerRef} className="house-card-inner">
          {children}
        </div>
      </div>
    </>
  );
}

/**
 * Scrolls `el` into view inside the card's scrolling part, without touching the page behind (whose
 * scrolling is locked) and without being misled by the card's grow transform (offsets, not rectangles).
 */
export function scrollIntoCard(el: HTMLElement, gap = 12) {
  const scroller = el.closest<HTMLElement>(".house-card-scroll");
  if (!scroller) return;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== scroller) {
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  if (n === scroller) scroller.scrollTop = Math.max(0, y - gap);
}
