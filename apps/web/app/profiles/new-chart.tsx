"use client";

// "New chart" on the Saved profiles page (step 0.6.2.A, D-181 Q6, design spec §11; FR-PROF-02): opens the
// birth form in a pop-up, the house card's frame (app/card-frame.tsx: grows from the button, phones as the
// house card, desktop centred and at most 640 px like the guide card, content scrolling inside). The SAME
// form as the home page (BirthFormCard); "See my chart" saves the profile and opens the chart exactly as
// from the home page. ✕, Esc and (since 0.6.3.3.1, D-197 Q1 A) a click outside close it; what was typed
// is kept while the visitor stays on this page (reopening shows it, Advanced settings included), held only
// in this button's memory (lib/form-draft.ts, one keeper per mounted button: never the browser's storage,
// cookies, the address or the server), so it is gone after leaving or reloading the page, and cleared by a successful
// submit. The header's "New chart" still goes to the home page. Focus returns to the button on close.
// Since step 0.6.3.3 (D-188, spec §6.1) the sample chart's "Make your own chart" is this same button with
// its own label (`label`), opening the same pop-up on /chart?sample.

// Since step 0.6.3.4 (D-213, spec §6.1, §11, FR-UI-17) the chart page's "Edit details" opens this same
// pop-up (`EditDetailsButton`: title "Edit details", the form filled with the profile, "Update chart"
// updating the same profile), and all three birth-form pop-ups dim the page behind them (a scrim over
// everything, the header and the stars included, and a visible shadow above and below). Since 0.6.3.4.A
// (D-216) every card dims the page the same way (app/card-frame.tsx); only these pop-ups float in the
// middle of the window from 1024 px (`card-float`, D-214). Saved profiles' "Edit" is this same
// `EditDetailsButton` too (label "Edit"): the pop-up opens on that page, nothing is calculated behind it,
// and "Update chart" saves the same profile, then opens its chart.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/icons";
import { buttonClass } from "@/components/button";
import { draftKeeper, type DraftKeeper } from "@/lib/form-draft";
import type { Messages } from "@/lib/i18n";
import { BirthFormCard, NEW_FORM_START, useOpenChart, type FormDone, type FormDraft, type FormStart } from "../birth-form";
import { CardFrame } from "../card-frame";
import { rectOf } from "../card-host";

const headerBottom = () =>
  typeof document === "undefined" ? 0 : Math.max(0, Math.round(document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0));

type PopupState = { top: number; closing: boolean } | null;

/** Open / close state of one pop-up; the page behind does not scroll while it is open. */
export function usePopup(startOpen = false) {
  const [state, setState] = useState<PopupState>(() => (startOpen ? { top: headerBottom(), closing: false } : null));
  /** What to do once the pop-up has finished closing (opening the chart after a successful submit). */
  const after = useRef<(() => void) | null>(null);
  const isOpen = state !== null;
  useEffect(() => {
    if (!isOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [isOpen]);
  return {
    state,
    open: () => setState({ top: headerBottom(), closing: false }),
    close: () => setState((s) => (s && !s.closing ? { ...s, closing: true } : s)),
    /**
     * Closes, then runs `then` (0.6.3.4.A fix): the chart opens only once the pop-up is gone. Opening it
     * at once left the pop-up on screen: it is drawn into <body>, and the app keeps the page it came from
     * alive (hidden) after moving on, so its closing never finished.
     */
    closeThen: (then: () => void) => {
      after.current = then;
      setState((s) => (s && !s.closing ? { ...s, closing: true } : s));
    },
    closed: () => {
      setState(null);
      const then = after.current;
      after.current = null;
      then?.();
    },
  };
}

/** The pop-up itself: the house card's frame, dimming the page, a title row with ✕, the form under it. */
function BirthFormPopup({
  state,
  buttonRef,
  eyebrow,
  heading,
  text,
  closeLabel,
  onClose,
  onClosed,
  data,
  children,
}: {
  state: NonNullable<PopupState>;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  eyebrow?: string;
  heading: string;
  text?: string;
  closeLabel: string;
  onClose: () => void;
  onClosed: () => void;
  data: Record<`data-${string}`, string>;
  children: ReactNode;
}) {
  const titleId = useId();
  // Drawn at the top of <body> (as the detail cards, app/card-host.tsx): the "Edit details" and "Make your
  // own chart" buttons sit in the sticky details bar, whose own layer (z-index 30) would otherwise keep the
  // scrim and the pop-up under the sticky header (z-index 40) (0.6.3.4 fix round, D-214).
  const frame = (
    <CardFrame
      className="house-card guide-card new-chart-card card-float"
      labelledBy={titleId}
      top={state.top}
      closing={state.closing}
      source={() => rectOf(buttonRef.current)}
      onRequestClose={onClose}
      onClosed={() => {
        onClosed();
        requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));
      }}
      data={data}
    >
      <div className="house-card-top guide-card-top">
        <div className="min-w-0 flex-1">
          {eyebrow && <p className="house-card-eyebrow type-label">{eyebrow}</p>}
          <h1 id={titleId} className="type-h1 guide-card-title">
            {heading}
          </h1>
          {text && <p className="mt-1 text-[14px] leading-[22px] text-muted">{text}</p>}
        </div>
        <button type="button" className="icon-button house-card-close" aria-label={closeLabel} onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <div className="house-card-scroll relative">{children}</div>
    </CardFrame>
  );
  return typeof document === "undefined" ? frame : createPortal(frame, document.body);
}

/**
 * `onDone` (the sample chart, already on /chart): what to do with the saved profile and its result instead
 * of the home page's hand-off and move to /chart (which would stay on the same page there).
 */
export function NewChartButton({
  t,
  id,
  label,
  className,
  onDone,
}: {
  t: Messages;
  id?: string;
  label?: string;
  className?: string;
  onDone?: (done: FormDone) => void;
}) {
  const popup = usePopup();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const n = t.profiles.newChartDialog;
  // What was typed, kept only while this page is open (D-197 Q1 A; lib/form-draft.ts).
  const [draft] = useState(() => draftKeeper<FormDraft>());

  return (
    <>
      <button ref={buttonRef} id={id} type="button" aria-haspopup="dialog" className={buttonClass("primary", false, className)} onClick={popup.open}>
        {label ?? t.profiles.newChart}
      </button>
      {popup.state && (
        <BirthFormPopup
          state={popup.state}
          buttonRef={buttonRef}
          eyebrow={n.eyebrow}
          heading={n.heading}
          closeLabel={n.close}
          onClose={popup.close}
          onClosed={popup.closed}
          data={{ "data-new-chart": "" }}
        >
          <NewChartForm
            t={t}
            draft={draft.get()}
            onDraft={draft.set}
            onFinish={(done, go) => {
              draft.clear();
              popup.closeThen(() => go(done));
            }}
            onDone={onDone}
          />
        </BirthFormPopup>
      )}
    </>
  );
}

/**
 * "Edit details" on the chart page (step 0.6.3.4, D-213, spec §6.1): the same pop-up, titled "Edit
 * details", the form filled with this profile, "Update chart" saving the same profile. ✕, Esc and a click
 * outside close it; what was typed is kept in `draft` (the page's memory only, one keeper per profile) and
 * shown again on reopening, cleared by a successful update. `startOpen`: arriving from Saved profiles'
 * "Edit" opens it straight away.
 */
export function EditDetailsButton({
  t,
  start,
  editing,
  draft,
  startOpen = false,
  onDone,
  label,
  ariaLabel,
  className,
}: {
  t: Messages;
  start: FormStart;
  editing: { id: string; name: string };
  draft: DraftKeeper<FormDraft>;
  startOpen?: boolean;
  /** After "Update chart" saved the profile; by default its chart opens (Saved profiles, D-216). */
  onDone?: (done: FormDone) => void;
  /** The button's word ("Edit" on Saved profiles; "Edit details" on the chart page). */
  label?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const popup = usePopup(startOpen);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const p = t.chartPage;
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        className={buttonClass("quiet", false, className)}
        onClick={popup.open}
      >
        {label ?? p.details.edit}
      </button>
      {popup.state && (
        <BirthFormPopup
          state={popup.state}
          buttonRef={buttonRef}
          heading={p.edit.heading}
          text={p.edit.text}
          closeLabel={t.profiles.newChartDialog.close}
          onClose={popup.close}
          onClosed={popup.closed}
          data={{ "data-edit-details": "" }}
        >
          <EditForm
            t={t}
            start={start}
            editing={editing}
            draft={draft}
            onFinish={(done, go) => {
              draft.clear();
              popup.closeThen(() => go(done));
            }}
            onDone={onDone}
          />
        </BirthFormPopup>
      )}
    </>
  );
}

/** The edit form inside the pop-up (the router is needed only once it is open). */
function EditForm({
  t,
  start,
  editing,
  draft,
  onFinish,
  onDone,
}: {
  t: Messages;
  start: FormStart;
  editing: { id: string; name: string };
  draft: DraftKeeper<FormDraft>;
  /** "Update chart" succeeded: `go` (opening the chart, by default) runs once the pop-up has closed. */
  onFinish: (done: FormDone, go: (done: FormDone) => void) => void;
  onDone?: (done: FormDone) => void;
}) {
  const openChart = useOpenChart();
  return (
    <BirthFormCard
      t={t}
      start={start}
      editing={editing}
      bare
      draft={draft.get()}
      onDraft={draft.set}
      onDone={(done) => onFinish(done, onDone ?? openChart)}
    />
  );
}

/** The home page's form inside the pop-up (the router is needed only once it is open). */
function NewChartForm({
  t,
  draft,
  onDraft,
  onFinish,
  onDone,
}: {
  t: Messages;
  draft: FormDraft | null;
  onDraft: (draft: FormDraft) => void;
  /** A successful submit: `go` (opening the chart, by default) runs once the pop-up has closed. */
  onFinish: (done: FormDone, go: (done: FormDone) => void) => void;
  onDone?: (done: FormDone) => void;
}) {
  const openChart = useOpenChart();
  return (
    <BirthFormCard
      t={t}
      start={NEW_FORM_START}
      editing={null}
      bare
      draft={draft}
      onDraft={onDraft}
      onDone={(done) => onFinish(done, onDone ?? openChart)}
    />
  );
}
