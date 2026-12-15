"use client";

// Swiping between the phone tabs (step 0.9.7b.3, D-309, D-311, design spec §6.14): the browser side of
// lib/tab-swipe.ts. Touch only (pointer events of type "touch"); keyboards and screen readers keep the pills
// and "Next". Hooked up in ONE place: app/chart-page.tsx gives the chart column `ref={useTabSwipe(tab)}`.
// Removing the swipe = deleting this file, lib/tab-swipe.ts (+ its test), that ref and the
// `[data-tab-swipe]` rules in globals.css; the tabs keep working as before.
//
// The column has `touch-action: pan-y pinch-zoom` on phones, so vertical scrolling and zoom stay the
// browser's own and a vertical start ends in pointercancel; only a clearly sideways move is taken over.
// A finished swipe calls goToSection, exactly like a pill tap (no history entry, D-312; same landing, the pill
// bar follows).

import { useCallback, useEffect, useRef } from "react";
import { goToSection } from "@/app/contents-panel";
import type { SectionId } from "@/lib/contents";
import { dragOffset, gestureKind, SIDEWAYS_SELECTOR, swipeMayStart, swipeResult } from "@/lib/tab-swipe";
import { PHONE_QUERY } from "./use-phone";

const OUT_MS = 160;
const IN_MS = 220;
const BACK_MS = 180;
const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";

/** Something between the touched element and the column that scrolls sideways (a table, the sign strip). */
function onSidewaysScroller(target: Element, area: Element): boolean {
  if (target.closest(SIDEWAYS_SELECTOR)) return true;
  for (let el: Element | null = target; el && el !== area; el = el.parentElement) {
    const o = getComputedStyle(el).overflowX;
    if ((o === "auto" || o === "scroll") && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

/** A card, pop-up or menu is open: page scroll locked, or a dialog drawn on screen. */
function overlayOpen(): boolean {
  if (document.body.style.overflow === "hidden") return true;
  for (const d of document.querySelectorAll<HTMLElement>('[role="dialog"]')) {
    if (!d.hidden && d.getClientRects().length > 0) return true;
  }
  return false;
}

/** Swallow the click a touch may still fire after a swipe, so a swipe never opens what it started on. */
function swallowNextClick() {
  const stop = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener("click", stop, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 400);
}

/** The ref for the chart column: swipe left / right there moves to the next / previous tab on phones. */
export function useTabSwipe(tab: SectionId) {
  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);
  return useCallback((area: HTMLElement | null) => {
    if (!area) return;
    let id: number | null = null;
    let x0 = 0;
    let y0 = 0;
    let t0 = 0;
    let dx = 0;
    let mode: "wait" | "drag" = "wait";
    let busy = false;
    const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (x: number) => {
      area.style.transform = x ? `translateX(${x}px)` : "";
    };
    const setSwiping = (on: boolean) => {
      if (on) area.dataset.swiping = "";
      else delete area.dataset.swiping;
    };
    const end = () => {
      id = null;
      mode = "wait";
    };
    const snapBack = () => {
      const from = area.style.transform;
      draw(0);
      if (!from || reduce()) return setSwiping(false);
      area.animate([{ transform: from }, { transform: "translateX(0)" }], { duration: BACK_MS, easing: EASE }).finished.then(
        () => setSwiping(false),
        () => setSwiping(false),
      );
    };
    const commit = (to: SectionId, dir: -1 | 1) => {
      if (reduce()) {
        draw(0);
        setSwiping(false);
        goToSection(to);
        return;
      }
      busy = true;
      const width = area.getBoundingClientRect().width;
      const from = area.style.transform || "translateX(0)";
      draw(dir * width);
      const out = area.animate([{ transform: from }, { transform: `translateX(${dir * width}px)` }], { duration: OUT_MS, easing: "ease-in" });
      const enter = () => {
        goToSection(to);
        // The new tab is drawn on the next frames (React); it slides in from the other side.
        requestAnimationFrame(() => {
          draw(0);
          area
            .animate([{ transform: `translateX(${-dir * width}px)` }, { transform: "translateX(0)" }], { duration: IN_MS, easing: EASE })
            .finished.finally(() => {
              setSwiping(false);
              busy = false;
            });
        });
      };
      out.finished.then(enter, enter);
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !e.isPrimary || busy) return;
      if (!window.matchMedia(PHONE_QUERY).matches) return;
      const ok = swipeMayStart({
        x: e.clientX,
        width: window.innerWidth,
        onSideways: e.target instanceof Element && onSidewaysScroller(e.target, area),
        overlayOpen: overlayOpen(),
      });
      if (!ok) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      t0 = e.timeStamp;
      dx = 0;
      mode = "wait";
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      dx = e.clientX - x0;
      if (mode === "wait") {
        const kind = gestureKind(dx, e.clientY - y0);
        if (kind === "wait") return;
        if (kind === "other") return end();
        mode = "drag";
        setSwiping(true);
      }
      if (!reduce()) draw(dragOffset(tabRef.current, dx));
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dragged = mode === "drag";
      end();
      if (!dragged) return;
      swallowNextClick();
      const to = swipeResult(tabRef.current, dx, e.timeStamp - t0, window.innerWidth);
      if (to) commit(to, dx < 0 ? -1 : 1);
      else snapBack();
    };
    const onCancel = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dragged = mode === "drag";
      end();
      if (dragged) snapBack();
    };

    area.addEventListener("pointerdown", onDown);
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerup", onUp);
    area.addEventListener("pointercancel", onCancel);
    return () => {
      area.removeEventListener("pointerdown", onDown);
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerup", onUp);
      area.removeEventListener("pointercancel", onCancel);
      draw(0);
      setSwiping(false);
    };
  }, []);
}
