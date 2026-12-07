"use client";

// "Report an issue" (step 0.9.5, D-226, D-227, design spec §3.8 and §4, FR-UI-06): a text button in the
// footer and at the bottom of the phone menu that opens a small floating pop-up with the InfoPopup's
// behaviour and look: opens on hover and on click with a mouse, on tap on phones; floats above the page
// (position: fixed, no layout shift, NO dimming); under its button, or above it when there is no room
// below (the footer is usually at the bottom of the screen). Header band "Report an issue", the approved
// line, the address as a mailto: link and a "Copy email address" pill (copies to the clipboard, "Copied"
// for 2 s; not shown where the browser has no clipboard). Closes with Esc, a click or tap outside, focus
// leaving it, the button again (when opened on purpose), or 0.1 s after the mouse has left both button and
// panel (hover-opened only). Opened on purpose, focus moves into the panel; Esc gives it back to the button.
// The rules are the "i"'s own (lib/info-popup.ts).

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { Messages } from "@/lib/i18n";
import { floatingPosition, hoverCloser, nextPopupState, type PopupEvent, type PopupState } from "@/lib/info-popup";

/** How long "Copied" shows after copying (spec §4). */
export const COPIED_MS = 2000;
/** The panel's widest (spec §3.8: 320–360 px). */
export const REPORT_MAX_WIDTH = 320;

const noSubscribe = () => () => {};
/** True where the browser can copy text (clipboard API, secure page); false on the server. */
function useCanCopy() {
  return useSyncExternalStore(
    noSubscribe,
    () => typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function" && window.isSecureContext,
    () => false,
  );
}

const headerBottom = () => Math.max(0, Math.round(document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0));

export function ReportIssue({ t, className = "" }: { t: Messages["footer"]; className?: string }) {
  const r = t.report;
  const [state, setState] = useState<PopupState>("closed");
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const [copied, setCopied] = useState(false);
  const canCopy = useCanCopy();
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = state !== "closed";

  const send = useCallback((e: PopupEvent) => setState((s) => nextPopupState(s, e)), []);
  const [hover] = useState(() => hoverCloser(() => send("pointer-leave-timeout")));
  const onPointerEnter = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    hover.enter();
    send("pointer-enter");
  };
  const onPointerLeave = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") hover.leave();
  };

  // Placed before it is painted: measured at its width, then under the button or above it (lib/info-popup.ts).
  useLayoutEffect(() => {
    if (!open) return;
    const placeIt = () => {
      const b = buttonRef.current?.getBoundingClientRect();
      const panel = panelRef.current;
      if (!b || !panel) return;
      const viewport = { width: document.documentElement.clientWidth, height: window.innerHeight };
      panel.style.width = `${Math.min(REPORT_MAX_WIDTH, viewport.width - 24)}px`;
      setPlace(floatingPosition(b, viewport, panel.offsetHeight, { maxWidth: REPORT_MAX_WIDTH, minTop: headerBottom() }));
    };
    placeIt();
    window.addEventListener("scroll", placeIt, { passive: true, capture: true });
    window.addEventListener("resize", placeIt);
    return () => {
      window.removeEventListener("scroll", placeIt, { capture: true });
      window.removeEventListener("resize", placeIt);
    };
  }, [open, canCopy]);

  useEffect(() => {
    if (!open) return;
    if (state === "click") panelRef.current?.focus({ preventScroll: true });
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) send("outside");
    };
    // In the capture phase, and marked as handled: Esc closes only this pop-up, not the phone menu under it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      send("escape");
      buttonRef.current?.focus();
    };
    const onFocus = (e: FocusEvent) => {
      if (wrapRef.current && e.target instanceof Node && !wrapRef.current.contains(e.target)) send("outside");
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open, state, send]);

  // "Copied" goes back to "Copy email address" after 2 s.
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => () => hover.cancel(), [hover]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(r.email);
      setCopied(true);
    } catch {
      // Refused by the browser: nothing changes (the address is still there to select or tap).
    }
  };

  return (
    <span ref={wrapRef} className="report-wrap">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-haspopup="dialog"
        onClick={() => send("trigger")}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        className={`footer-link report-button inline-block ${className}`}
      >
        {r.title}
      </button>
      <div
        ref={panelRef}
        id={`${id}-panel`}
        role="dialog"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
        hidden={!open}
        style={open ? (place ?? { visibility: "hidden", top: 0, left: 0 }) : undefined}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        className="info-panel report-panel"
        data-report-panel=""
      >
        <p id={`${id}-title`} className="info-panel-title">
          {r.title}
        </p>
        <div className="info-panel-body report-body">
          <p>{r.text}</p>
          <a href={`mailto:${r.email}`} className="report-mail">
            {r.email}
          </a>
          {canCopy && (
            <button type="button" className="report-copy" onClick={copy} aria-live="polite">
              {copied ? r.copied : r.copy}
            </button>
          )}
        </div>
      </div>
    </span>
  );
}
