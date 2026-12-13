"use client";

// The reading block (step 0.7.5.3.1, design spec §6.13 "Reading block", D-244 Q2 A, D-250 item 2; the
// same on every screen size): a card (radius 16, 1 px line, padding 14) with the reading's title as a
// small gold-underlined heading (§3.12), the "In a nutshell" line (Fraunces 18/25), and the full reading (15/24) only after
// "Read more" (a real button, aria-expanded, 44 px tall; "Show less" when open). Closed by default, never
// remembered; opening one does not close another. A one-liner (no nutshell) shows its whole line and has
// no button. Each block has an "i" (FR-UI-05): "Why am I seeing this?" → "Why this reading" and the one
// factor line from the chart, nothing else (no Sources link since the 0.7.5.3.1 fix round, D-251, D-252). While its category is still loading the
// block holds its place (an empty card about as tall as a folded one). The whole-chart line is NOT here:
// since 0.9.7a (D-299, spec §6.13) it is shown once on the chart page, under "Your chart in words"
// (ReadingGroupLine); every other reading group carries it as the last paragraph of its heading's term "i"
// (ReadingGroupHeading's `reminder`), or leaves it out where there is no "i".
// The texts are @jathag/content's (lib/readings.ts); the words around them are en.json's `readings`.

import { useId, useState } from "react";
import type { Messages } from "@/lib/i18n";
import type { ReadingBlockView } from "@/lib/readings";
import { InfoPopup } from "./info-popup";

export function ReadingBlock({
  view,
  t,
  level = 3,
  info = true,
  tone = null,
  mark = null,
}: {
  view: ReadingBlockView;
  t: Messages;
  level?: 3 | 4;
  /** The "Why am I seeing this?" pop-up; off in "Your chart in words", whose tiles already say it (D-251). */
  info?: boolean;
  /** A reading that belongs to a dasha level: its heading's underline in that level's colour (§6.13;
   *  the Antardasha's since 0.7.5.3.2, the existing tier-2 token). */
  tone?: "mahadasha" | "antardasha" | null;
  /** A small status mark beside the title in the status-chip look: the Sade Sati card's running phase, "Now". */
  mark?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const r = t.readings;
  const Heading = level === 3 ? "h3" : "h4";
  if (view.pending) return <div className="reading-block reading-block-wait" aria-hidden="true" data-reading-slot={view.key} />;
  return (
    <article className={tone ? `reading-block reading-block-${tone}` : "reading-block"} data-reading={view.id} data-reading-slot={view.key}>
      <div className="reading-head">
        <Heading className="sub-heading reading-title">
          {view.title}
          {mark && (
            <>
              {" "}
              <span className="status-chip reading-mark" data-reading-mark="">
                {mark}
              </span>
            </>
          )}
        </Heading>
        {info && (
          <span className="reading-info">
            <InfoPopup label={r.whyLabel} title={r.whyTitle} body={view.why} align="end" />
          </span>
        )}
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

/** The whole-chart line (13/20 muted, D-243): since 0.9.7a (D-299) only under "Your chart in words". */
export function ReadingGroupLine({ text, pending = false }: { text: string | null; pending?: boolean }) {
  if (pending) return <p className="reading-reminder reading-reminder-wait" aria-hidden="true" />;
  if (!text) return null;
  return <p className="reading-reminder">{text}</p>;
}

/** A term pop-up's texts (@jathag/content's term(id): label, title, body, more). */
export type TermPopup = { label: string; title: string; body: string; more?: string } | null;

/**
 * A heading of a group of readings with its term "i" beside it (step 0.7.5.3.2, D-253: "Mahadasha",
 * "Antardasha", "Sade Sati"), the same InfoPopup as the Rahu and Ketu pop-ups. Without a term (still
 * loading, or a group that has none) the heading stands alone.
 */
export function ReadingGroupHeading({
  as: Tag,
  id,
  className,
  text,
  term,
  reminder = null,
}: {
  as: "h2" | "h3" | "h4";
  id?: string;
  className: string;
  text: string;
  term?: TermPopup;
  /** The whole-chart line as the term pop-up's last paragraph (0.9.7a, D-299); never shown without the "i". */
  reminder?: string | null;
}) {
  return (
    <div className="reading-group-head">
      <Tag id={id} className={className}>
        {text}
      </Tag>
      {term && (
        <span className="reading-group-term">
          <InfoPopup label={term.label} title={term.title} body={term.body} more={term.more} last={reminder} />
        </span>
      )}
    </div>
  );
}
