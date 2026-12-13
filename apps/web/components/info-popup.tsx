"use client";

// InfoPopup, the "i" (design spec §3.8, the InfoPopup board; step 0.5.1 builds the "term" kind, D-139
// item 2). A 44 × 44 button with a 20 px circled "i" (outlined accent-text; filled accent while open),
// named by the question it answers ("What is the Lagna?") and carrying aria-expanded. The panel: card,
// 1 px line, radius 12, shadow-pop, an accent-soft header band with the title in Fraunces, the body, an
// optional muted line.
//
// It floats above the page (position: fixed, placed under its "i" by lib/info-popup.ts, kept inside the
// screen edges, following the "i" when the page scrolls): nothing moves when it opens, and no card or
// scroll box can clip it. It stays in the DOM right after its button, so keyboard order is unchanged.
//
// Opening: hovering the "i" with a mouse, or click / tap / Enter / Space. Closing: Esc, a click, tap or
// focus outside, the trigger again (when opened on purpose), or the mouse being off both the "i" and the
// panel for 100 ms, just enough to cross the gap between them (only when the mouse opened it, D-148 item 4). Opened on purpose, focus moves into the panel, and Esc
// gives it back to the "i". Not the old-clock "i" next to the date (that one stays).
//
// Inside a frosted card (step 0.7.5.3.1: the readings' "Why am I seeing this?" in the house card) the card
// is the panel's frame (its backdrop blur makes it the box that position: fixed is measured from), so the
// panel's place is worked out on the screen as usual, kept below the card's fixed top row and above the
// screen's bottom (it opens above its "i" when there is no room below), then moved into the card's frame.
// Esc is caught before the card's own Esc, so it closes only the pop-up. An optional small link
// (`link`, e.g. "Sources and credits") ends the panel; no pop-up uses it since the 0.7.5.3.1 fix round.

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { floatingPosition, hoverCloser, nextPopupState, popupPosition, type PopupEvent, type PopupState } from "@/lib/info-popup";

export function InfoPopup({
  label,
  title,
  body,
  more,
  last,
  link,
  align = "start",
}: {
  /** The button's name: the question, e.g. "What is the Lagna?" */
  label: string;
  title: string;
  /** Text (a section's one-liner may switch "Tap" / "Click" with spans, step 0.7.5.1). */
  body: ReactNode;
  more?: string;
  /** A last paragraph (muted like `more`): the whole-chart reminder line where a reading group's "i" carries
   *  it (0.9.7a, D-299, spec §6.13). */
  last?: string | null;
  /** A small link at the end of the panel (13 px 600 accent-text, spec §3.8). */
  link?: { href: string; label: string; onClick?: () => void };
  /** Line the panel up with the left ("start") or right ("end") edge of its "i". */
  align?: "start" | "end";
}) {
  const [state, setState] = useState<PopupState>("closed");
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = state !== "closed";

  const send = useCallback((e: PopupEvent) => setState((s) => nextPopupState(s, e)), []);
  // Hover is tracked on the "i" and the panel themselves (lib/info-popup.ts).
  const [hover] = useState(() => hoverCloser(() => send("pointer-leave-timeout")));
  const onPointerEnter = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    hover.enter();
    send("pointer-enter");
  };
  const onPointerLeave = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") hover.leave();
  };

  // Place the panel under its "i" before it is painted, and keep it there while the page scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    const placeIt = () => {
      const b = buttonRef.current?.getBoundingClientRect();
      if (!b) return;
      const vw = document.documentElement.clientWidth;
      const card = wrapRef.current?.closest<HTMLElement>(".house-card");
      if (!card) return setPlace(popupPosition(b, vw, align));
      // In a card: measured at its width first, then placed on the screen and moved into the card's frame.
      const panel = panelRef.current;
      const width = popupPosition(b, vw, align).width;
      if (panel) panel.style.width = `${width}px`;
      const head = card.querySelector<HTMLElement>(".card-head")?.getBoundingClientRect();
      const at = floatingPosition(b, { width: vw, height: window.innerHeight }, panel?.offsetHeight ?? 0, { align, minTop: head ? head.bottom + 4 : 0 });
      const frame = card.getBoundingClientRect();
      setPlace({ top: at.top - frame.top - card.clientTop, left: at.left - frame.left - card.clientLeft, width: at.width });
    };
    placeIt();
    window.addEventListener("scroll", placeIt, { passive: true, capture: true });
    window.addEventListener("resize", placeIt);
    return () => {
      window.removeEventListener("scroll", placeIt, { capture: true });
      window.removeEventListener("resize", placeIt);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    if (state === "click") panelRef.current?.focus({ preventScroll: true });
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) send("outside");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        send("escape");
        buttonRef.current?.focus();
      }
    };
    // Focus leaving the panel and the button (Tab past it) closes it too.
    const onFocus = (e: FocusEvent) => {
      if (wrapRef.current && e.target instanceof Node && !wrapRef.current.contains(e.target)) send("outside");
    };
    document.addEventListener("pointerdown", onPointer);
    // Capture: before a card's own Esc (app/card-frame.tsx), which then sees it handled.
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open, state, send]);

  useEffect(() => () => hover.cancel(), [hover]);

  return (
    <span ref={wrapRef} className="info-wrap">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => send("trigger")}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        className="info-button"
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" className="info-icon">
          <circle cx="10" cy="10" r="9" className="info-icon-ring" />
          <circle cx="10" cy="6.2" r="1.15" className="info-icon-dot" />
          <path d="M10 9.2v5.4" className="info-icon-stem" />
        </svg>
      </button>
      <div
        ref={panelRef}
        id={`${id}-panel`}
        role="dialog"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
        hidden={!open}
        style={open && place ? place : undefined}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        className="info-panel"
      >
        <p id={`${id}-title`} className="info-panel-title">
          {title}
        </p>
        <div className="info-panel-body">
          <p>{body}</p>
          {more && <p className="info-panel-more">{more}</p>}
          {last && (
            <p className="info-panel-more" data-reminder="">
              {last}
            </p>
          )}
          {link && (
            <p className="info-panel-link">
              <Link href={link.href} className="house-card-link" onClick={link.onClick}>
                {link.label}
              </Link>
            </p>
          )}
        </div>
      </div>
    </span>
  );
}
