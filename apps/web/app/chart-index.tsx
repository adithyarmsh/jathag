"use client";

// The chart index (design spec §7.3, D-130) behind a small "Index" button near the chart (step 0.5.2.1,
// D-146 item 2; replaces the always-open desktop index and the phone opener of 0.5.2). Closed by default.
// Content: eyebrow "INDEX", the twelve short sign names with their full names, then (with clear space
// between the two parts) the planet abbreviations with their names, all from en.json (translatable,
// D-063). ONE component for South and North, D1 and D9.
//
// - Desktop (≥ 1024 px): a floating card, like the "i" pop-up (D-139): it opens when the mouse rests on
//   the button and on click / Enter / Space; Esc, a click or focus outside, or the button again closes
//   it (a hover-opened card also closes 100 ms after the mouse is off the button and the card, D-148). Opened on purpose, focus
//   moves into the card and Esc gives it back to the button. It floats (position: fixed) under the
//   button, or above it when there is no room below, never under the fixed header and details bar.
// - Phones and tablets: a tap opens the index as a bottom panel (the contents panel's sheet, spec §3.11):
//   role="dialog", focus trapped inside, Esc, a tap on the scrim or the close button closes it, focus
//   back to the button.

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Messages } from "@/lib/i18n";
import { TABLE_BODIES } from "@/lib/chart-format";
import { floatingPosition, hoverCloser, INDEX_CARD_MAX_WIDTH, nextPopupState, type PopupEvent } from "@/lib/info-popup";
import { trapFocusIndex } from "@/lib/shell";
import { CloseIcon } from "@/components/icons";

/** Where the desktop card takes over from the phone panel (as the contents panel, spec §1.5). */
export const WIDE_QUERY = "(min-width: 64rem)";
const wide = () => typeof window !== "undefined" && window.matchMedia(WIDE_QUERY).matches;
const FOCUSABLE = "button:not([disabled]), a[href]";

/** closed · desktop card opened by the mouse ("hover") or on purpose ("click") · phone bottom panel ("sheet") */
export type IndexMode = "closed" | "hover" | "click" | "sheet";

export function indexEntries(t: Messages["chart"]) {
  const signs = t.signsShort.map((a, i) => ({ a, n: t.signs[i]! }));
  const planets = [
    ...TABLE_BODIES.map((code) => ({ a: t.abbreviations[code], n: code === "La" ? t.index.lagna : t.bodies[code] })),
    { a: t.southChart.retrogradeMark, n: t.index.retrograde },
  ];
  return { signs, planets };
}

/** The index itself (both places): Signs, then Planets after a clear gap. `action` sits beside the title. */
export function IndexContent({ t, titleId, title, action }: { t: Messages["chart"]; titleId: string; title?: "h2" | "p"; action?: ReactNode }) {
  const { signs, planets } = indexEntries(t);
  const Title = title ?? "p";
  const list = (items: { a: string; n: string }[]) => (
    <ul className="chart-index-grid">
      {items.map((g) => (
        <li key={g.a}>
          <span className="font-semibold text-ink">{g.a}</span> <span className="text-muted">{g.n}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <div className="index-title-row">
        <Title id={titleId} className="index-eyebrow">
          {t.index.eyebrow}
        </Title>
        {action}
      </div>
      <div className="chart-index-part">
        <p className="chart-index-heading sub-heading">{t.index.signs}</p>
        {list(signs)}
      </div>
      <div className="chart-index-part chart-index-planets">
        <p className="chart-index-heading sub-heading">{t.index.planets}</p>
        {list(planets)}
      </div>
    </>
  );
}

/** A small key: two rows of a dot and a line (not the contents panel's three lines, nor the ≡ menu). */
function IndexIcon() {
  return (
    <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M5 8h.01M9 8h10M5 16h.01M9 16h7" />
    </svg>
  );
}

export function ChartIndex({ t, initialMode = "closed" }: { t: Messages["chart"]; initialMode?: IndexMode }) {
  const [mode, setMode] = useState<IndexMode>(initialMode);
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const cardOpen = mode === "hover" || mode === "click";

  /** The desktop card follows the "i" pop-up's rules; the phone panel has its own. */
  const sendCard = useCallback((e: PopupEvent) => {
    setMode((m) => (m === "sheet" ? m : nextPopupState(m, e)));
  }, []);

  // Hover is tracked on the button and the card themselves, not the full-width row around them, so the
  // card closes 100 ms after the mouse is off both (D-148 item 4).
  const [hover] = useState(() => hoverCloser(() => sendCard("pointer-leave-timeout")));
  const onPointerEnter = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse" || !wide()) return;
    hover.enter();
    sendCard("pointer-enter");
  };
  const onPointerLeave = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") hover.leave();
  };

  const close = useCallback((focusBack: boolean) => {
    setMode("closed");
    if (focusBack) buttonRef.current?.focus();
  }, []);

  // Desktop card: placed before it is painted, and kept there while the page scrolls.
  useLayoutEffect(() => {
    if (!cardOpen) return;
    const placeIt = () => {
      const b = buttonRef.current?.getBoundingClientRect();
      const card = cardRef.current;
      if (!b || !card) return;
      const vw = document.documentElement.clientWidth;
      const width = Math.min(INDEX_CARD_MAX_WIDTH, vw - 24);
      card.style.width = `${width}px`;
      const fixedTop = document.querySelector(".details-sticky")?.getBoundingClientRect().bottom ?? document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      setPlace(
        floatingPosition(b, { width: vw, height: window.innerHeight }, card.offsetHeight, {
          maxWidth: INDEX_CARD_MAX_WIDTH,
          align: "end",
          minTop: Math.max(0, fixedTop) + 8,
        }),
      );
    };
    placeIt();
    window.addEventListener("scroll", placeIt, { passive: true, capture: true });
    window.addEventListener("resize", placeIt);
    return () => {
      window.removeEventListener("scroll", placeIt, { capture: true });
      window.removeEventListener("resize", placeIt);
    };
  }, [cardOpen]);

  // Desktop card: Esc, outside click or focus; focus in when opened on purpose.
  useEffect(() => {
    if (!cardOpen) return;
    if (mode === "click") cardRef.current?.focus({ preventScroll: true });
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) sendCard("outside");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    };
    const onFocus = (e: FocusEvent) => {
      if (wrapRef.current && e.target instanceof Node && !wrapRef.current.contains(e.target)) sendCard("outside");
    };
    // Narrower than a desktop: the card closes (the button then opens the phone panel).
    const mq = window.matchMedia(WIDE_QUERY);
    const onNarrow = () => !mq.matches && close(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    mq.addEventListener("change", onNarrow);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
      mq.removeEventListener("change", onNarrow);
    };
  }, [cardOpen, mode, sendCard, close]);

  // Phone panel: focus trapped, Esc, scroll locked, closes when the screen becomes a desktop one.
  useEffect(() => {
    if (mode !== "sheet") return;
    const sheet = sheetRef.current;
    sheet?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
        return;
      }
      if (e.key !== "Tab" || !sheet) return;
      const items = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const to = trapFocusIndex(items.indexOf(document.activeElement as HTMLElement), items.length, e.shiftKey);
      if (to !== null) {
        e.preventDefault();
        items[to]?.focus();
      }
    };
    const mq = window.matchMedia(WIDE_QUERY);
    const onWide = () => mq.matches && close(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onWide);
    };
  }, [mode, close]);

  useEffect(() => () => hover.cancel(), [hover]);

  return (
    <div ref={wrapRef} className="index-wrap">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={mode !== "closed"}
        aria-controls={mode === "sheet" ? `${id}-sheet` : `${id}-card`}
        aria-haspopup="dialog"
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        className="index-button"
        onClick={() => {
          if (wide()) sendCard("trigger");
          else setMode((m) => (m === "sheet" ? "closed" : "sheet"));
        }}
      >
        <IndexIcon />
        {t.index.button}
      </button>
      <div
        ref={cardRef}
        id={`${id}-card`}
        role="dialog"
        aria-labelledby={`${id}-card-title`}
        tabIndex={-1}
        hidden={!cardOpen}
        style={cardOpen && place ? place : undefined}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        className="index-card"
      >
        <IndexContent t={t} titleId={`${id}-card-title`} />
      </div>
      {mode === "sheet" && (
        <div className="contents-scrim" onClick={() => close(true)}>
          <div
            ref={sheetRef}
            id={`${id}-sheet`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-sheet-title`}
            className="contents-sheet index-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <IndexContent
              t={t}
              titleId={`${id}-sheet-title`}
              title="h2"
              action={
                <button type="button" aria-label={t.index.close} className="icon-button" onClick={() => close(true)}>
                  <CloseIcon />
                </button>
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
