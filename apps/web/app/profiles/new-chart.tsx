"use client";

// "New chart" on the Saved profiles page (step 0.6.2.A, D-181 Q6, design spec §11; FR-PROF-02): opens the
// birth form in a pop-up, the house card's frame (app/card-frame.tsx: grows from the button, phones as the
// house card, desktop centred and at most 640 px like the guide card, content scrolling inside). The SAME
// form as the home page (BirthFormCard); "See my chart" saves the profile and opens the chart exactly as
// from the home page. ✕ and Esc close it; a click outside does NOT, so typed details are not lost by
// accident. The header's "New chart" still goes to the home page. Focus returns to the button on close.

import { useEffect, useId, useRef, useState } from "react";
import { CloseIcon } from "@/components/icons";
import { buttonClass } from "@/components/button";
import type { Messages } from "@/lib/i18n";
import { BirthFormCard, NEW_FORM_START, useOpenChart } from "../birth-form";
import { CardFrame } from "../card-frame";
import { rectOf } from "../card-host";

const headerBottom = () => Math.max(0, Math.round(document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0));

export function NewChartButton({ t, id }: { t: Messages; id: string }) {
  const [state, setState] = useState<{ top: number; closing: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const n = t.profiles.newChartDialog;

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
        {t.profiles.newChart}
      </button>
      {state && (
        <CardFrame
          className="house-card guide-card new-chart-card"
          labelledBy={titleId}
          top={state.top}
          closing={state.closing}
          source={() => rectOf(buttonRef.current)}
          closeOnOutside={false}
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
            <NewChartForm t={t} />
          </div>
        </CardFrame>
      )}
    </>
  );
}

/** The home page's form inside the pop-up (the router is needed only once it is open). */
function NewChartForm({ t }: { t: Messages }) {
  const openChart = useOpenChart();
  return <BirthFormCard t={t} start={NEW_FORM_START} editing={null} bare onDone={openChart} />;
}
