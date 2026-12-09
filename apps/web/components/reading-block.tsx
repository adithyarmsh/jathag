"use client";

// The reading block (step 0.7.5.3.1, design spec §6.13 "Reading block", D-244 Q2 A, D-250 item 2; the
// same on every screen size): a card (radius 16, 1 px line, padding 14) with the reading's title as a
// small gold-underlined heading (§3.12), the "In a nutshell" line (Fraunces 18/25), and the full reading (15/24) only after
// "Read more" (a real button, aria-expanded, 44 px tall; "Show less" when open). Closed by default, never
// remembered; opening one does not close another. A one-liner (no nutshell) shows its whole line and has
// no button. Each block has an "i" (FR-UI-05): "Why am I seeing this?" → "Why this reading", the one factor
// line from the chart, then a small "Sources and credits" link. While its category is still loading the
// block holds its place (an empty card about as tall as a folded one). The whole-chart line is NOT here:
// it is shown once above a group (ReadingGroupLine).
// The texts are @jathag/content's (lib/readings.ts); the words around them are en.json's `readings`.

import { useId, useState } from "react";
import type { Messages } from "@/lib/i18n";
import type { ReadingBlockView } from "@/lib/readings";
import { InfoPopup } from "./info-popup";

export function ReadingBlock({ view, t, level = 3 }: { view: ReadingBlockView; t: Messages; level?: 3 | 4 }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const r = t.readings;
  const Heading = level === 3 ? "h3" : "h4";
  if (view.pending) return <div className="reading-block reading-block-wait" aria-hidden="true" data-reading-slot={view.key} />;
  return (
    <article className="reading-block" data-reading={view.id} data-reading-slot={view.key}>
      <div className="reading-head">
        <Heading className="sub-heading reading-title">{view.title}</Heading>
        <span className="reading-info">
          <InfoPopup label={r.whyLabel} title={r.whyTitle} body={view.why} link={{ href: "/sources", label: r.sources }} align="end" />
        </span>
      </div>
      {view.nutshell ? (
        <>
          <p className="reading-nutshell">{view.nutshell}</p>
          <p id={id} className="reading-body" hidden={!open}>
            {view.body}
          </p>
          <button type="button" className="reading-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
            {open ? r.showLess : r.readMore}
          </button>
        </>
      ) : (
        <p className="reading-body reading-one-liner">{view.body}</p>
      )}
    </article>
  );
}

/** The whole-chart line (13/20 muted), once at the top of a group of readings (D-243, §6.13). */
export function ReadingGroupLine({ text, pending = false }: { text: string | null; pending?: boolean }) {
  if (pending) return <p className="reading-reminder reading-reminder-wait" aria-hidden="true" />;
  if (!text) return null;
  return <p className="reading-reminder">{text}</p>;
}
