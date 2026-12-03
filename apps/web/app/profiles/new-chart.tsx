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

import { useEffect, useId, useRef, useState } from "react";
import { CloseIcon } from "@/components/icons";
import { buttonClass } from "@/components/button";
import { draftKeeper } from "@/lib/form-draft";
import type { Messages } from "@/lib/i18n";
import { BirthFormCard, NEW_FORM_START, useOpenChart, type FormDone, type FormDraft } from "../birth-form";
import { CardFrame } from "../card-frame";
import { rectOf } from "../card-host";

const headerBottom = () => Math.max(0, Math.round(document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0));

/**
 * `onDone` (the sample chart, already on /chart): what to do with the saved profile and its result instead
 * of the home page's hand-off and move to /chart (which would stay on the same page there).
 */
export function NewChartButton({ t, id, label, onDone }: { t: Messages; id?: string; label?: string; onDone?: (done: FormDone) => void }) {
  const [state, setState] = useState<{ top: number; closing: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const n = t.profiles.newChartDialog;
  // What was typed, kept only while this page is open (D-197 Q1 A; lib/form-draft.ts).
  const [draft] = useState(() => draftKeeper<FormDraft>());

  // While open, the page behind does not scroll.
  const isOpen = state !== null;
  useEffect(() => {
    if (!isOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [isOpen]);

  const close = () => setState((s) => (s && !s.closing ? { ...s, closing: true } : s));

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        className={buttonClass("primary", false)}
        onClick={() => setState({ top: headerBottom(), closing: false })}
      >
        {label ?? t.profiles.newChart}
      </button>
      {state && (
        <CardFrame
          className="house-card guide-card new-chart-card"
          labelledBy={titleId}
          top={state.top}
          closing={state.closing}
          source={() => rectOf(buttonRef.current)}
          onRequestClose={close}
          onClosed={() => {
            setState(null);
            requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));
          }}
          data={{ "data-new-chart": "" }}
        >
          <div className="house-card-top guide-card-top">
            <div className="min-w-0 flex-1">
              <p className="house-card-eyebrow type-label">{n.eyebrow}</p>
              <h1 id={titleId} className="type-h1 guide-card-title">
                {n.heading}
              </h1>
            </div>
            <button type="button" className="icon-button house-card-close" aria-label={n.close} onClick={close}>
              <CloseIcon />
            </button>
          </div>
          <div className="house-card-scroll relative">
            <NewChartForm
              t={t}
              draft={draft.get()}
              onDraft={draft.set}
              onSaved={draft.clear}
              onDone={onDone}
            />
          </div>
        </CardFrame>
      )}
    </>
  );
}

/** The home page's form inside the pop-up (the router is needed only once it is open). */
function NewChartForm({
  t,
  draft,
  onDraft,
  onSaved,
  onDone,
}: {
  t: Messages;
  draft: FormDraft | null;
  onDraft: (draft: FormDraft) => void;
  /** A successful submit: the kept details are cleared. */
  onSaved: () => void;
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
      onDone={(done) => {
        onSaved();
        (onDone ?? openChart)(done);
      }}
    />
  );
}
