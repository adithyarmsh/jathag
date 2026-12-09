"use client";

// The About page (step 0.9.5, D-221 to D-227, design spec §14; FR-UI-04, FR-SRC-01, NFR-LEG-06). ONE page
// holds, in this order: About Jathag → FAQ → Privacy policy → Terms of use → Disclaimer → Sources and
// credits. Every word of these parts comes from docs/content/about-page.md (approved, copied by
// scripts/about-texts.mjs into messages/en-about.json); the few page words around them are in en.json `about`.
// - About Jathag: eyebrow, h1, two paragraphs, "What you can do today" and "Coming" as two inner cards (side
//   by side from 48rem), "How Jathag works", "Who makes Jathag", then jump chips that scroll to each part
//   (smoothly; at once with reduced motion), moving focus to the part's heading.
// - FAQ: six groups of question rows (§3.9 openers); ONE answer open at a time, opening in place; each
//   question has its own anchor (/about#faq-birth-time opens that answer). Answers stay in the page while
//   closed (`hidden`), so search engines and the "find in page" of a browser still have them.
// - Legal parts: h2, "Last updated", the "In short" box, then "Read the full … ›" (the form's "Advanced
//   settings" link style) opening the full text in the site's card frame (app/card-frame.tsx): it dims the
//   page, has a fixed top row with the title and ✕, scrolls inside, and is only as tall as its text (`fit`,
//   D-227). ✕, Esc, Back and an outside click close it; focus moves in and back to the link. Opening it adds
//   one same-address history entry (as the chart page's cards), so Back closes it and stays here.
// - `start` (the address): /about = the top; /faq = the FAQ; /privacy, /terms, /disclaimer, /sources =
//   that part with its full text open; closing leaves the visitor at that part.

import { takeQuietArrival } from "@/lib/about-arrival";
import { Fragment, useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/icons";
import { getMessages } from "@/lib/i18n";
import {
  inlineParts,
  JUMPS,
  legalPart,
  LEGAL_IDS,
  opensPopup,
  PART_ANCHOR,
  questionFromHash,
  toggleQuestion,
  withDate,
  type AboutStart,
  type LegalId,
  type LegalPart,
  type TextBlock,
} from "@/lib/about";
import texts from "../../messages/en-about.json";
import { CardFrame } from "../card-frame";
import { rectOf } from "../card-host";

/** The flag in the full-text pop-up's history entry: which part is open. */
export const ABOUT_STATE = "jathagAboutText";

const headerBottom = () => Math.max(0, Math.round(document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A line of approved text: **bold**, *italic*, web addresses (new tab) and the e-mail address (mailto:) drawn. */
export function Rich({ text, newTab }: { text: string; newTab: string }) {
  return (
    <>
      {inlineParts(text).map((p, i) => {
        let node: ReactNode = p.text;
        if (p.href) {
          const external = p.href.startsWith("https:");
          node = (
            <a href={p.href} className="about-link" {...(external && { target: "_blank", rel: "noopener noreferrer" })}>
              {p.text}
              {external && <span className="sr-only"> {newTab}</span>}
            </a>
          );
        }
        if (p.em) node = <em>{node}</em>;
        if (p.strong) node = <strong className="font-semibold">{node}</strong>;
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

/** Paragraphs, lists and tables of the approved text. A table is a real table from 48rem, label/value rows below. */
export function Blocks({ blocks, newTab }: { blocks: TextBlock[]; newTab: string }) {
  return (
    <>
      {blocks.map((b, i) => {
        if ("p" in b)
          return (
            <p key={i} className="about-p">
              <Rich text={b.p} newTab={newTab} />
            </p>
          );
        if ("ul" in b)
          return (
            <ul key={i} className="about-list">
              {b.ul.map((item, j) => (
                <li key={j}>
                  <Rich text={item} newTab={newTab} />
                </li>
              ))}
            </ul>
          );
        return (
          <table key={i} className="about-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                {b.table.head.map((h, j) => (
                  <th key={j} scope="col" role="columnheader">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {b.table.rows.map((row, j) => (
                <tr key={j} role="row">
                  {row.map((cell, k) => (
                    <td key={k} data-label={b.table.head[k]} role="cell">
                      <Rich text={cell} newTab={newTab} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </>
  );
}

/** The full text of a legal part (inside its pop-up): "Last updated", then every section. */
export function LegalFullText({ part, newTab }: { part: LegalPart; newTab: string }) {
  return (
    <div className="about-full">
      <p className="about-updated">{withDate(part.lastUpdated)}</p>
      {part.sections.map((s) => (
        <section key={s.heading} className="about-full-section">
          <h3 className="sub-heading about-sub">{s.heading}</h3>
          <Blocks blocks={s.blocks as TextBlock[]} newTab={newTab} />
        </section>
      ))}
    </div>
  );
}

type Popup = { id: LegalId; top: number; closing: boolean };

export function AboutPage({ start = "about" }: { start?: AboutStart }) {
  const t = getMessages().about;
  const [openQ, setOpenQ] = useState<string | null>(null);
  const [popup, setPopup] = useState<Popup | null>(null);
  /** True while the open pop-up has its own history entry (Back closes it). */
  const pushed = useRef(false);
  const links = useRef<Partial<Record<LegalId, HTMLButtonElement | null>>>({});

  /** `entry: false` (arriving from a reading's link): no history entry of its own, so one Back leaves. */
  const openPopup = useCallback((id: LegalId, entry = true) => {
    setPopup({ id, top: headerBottom(), closing: false });
    if (!entry) return;
    window.history.pushState({ ...window.history.state, [ABOUT_STATE]: id }, "");
    pushed.current = true;
  }, []);
  const startClosing = useCallback(() => setPopup((p) => (p && !p.closing ? { ...p, closing: true } : p)), []);
  /** ✕, Esc, an outside click: back out of the pop-up's history entry (its popstate closes it). */
  const requestClose = useCallback(() => {
    if (pushed.current) window.history.back();
    else startClosing();
  }, [startClosing]);

  // Back (or Forward) moving off / onto a pop-up's entry.
  useEffect(() => {
    const onPop = () => {
      const id = (window.history.state as Record<string, unknown> | null)?.[ABOUT_STATE];
      if (typeof id === "string" && (LEGAL_IDS as readonly string[]).includes(id)) {
        pushed.current = true;
        setPopup((p) => p ?? { id: id as LegalId, top: headerBottom(), closing: false });
      } else {
        pushed.current = false;
        startClosing();
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [startClosing]);

  // Arriving: an entry left over from a reload is dropped; the address's part is scrolled to (and its full
  // text opened); a question's #anchor opens that answer.
  useEffect(() => {
    const s = window.history.state as Record<string, unknown> | null;
    if (s && ABOUT_STATE in s) {
      const rest = { ...s };
      delete rest[ABOUT_STATE];
      window.history.replaceState(rest, "");
    }
    // Just after this first paint (a timer, cleared if the effect is undone, so the pop-up and its history
    // entry are never opened twice).
    const timer = window.setTimeout(() => {
      // From a reading's "Sources and credits" (lib/about-arrival.ts): the pop-up opens without its own
      // history entry, so one Back returns to the chart.
      const quiet = takeQuietArrival();
      const q = questionFromHash(window.location.hash);
      if (q) {
        setOpenQ(q);
        document.getElementById(q)?.scrollIntoView({ block: "start" });
        return;
      }
      if (start !== "about" && !window.location.hash) document.getElementById(PART_ANCHOR[start])?.scrollIntoView({ block: "start" });
      if (opensPopup(start)) openPopup(start, !quiet);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  // A question's anchor followed later on this page (a link to #faq-…) opens it.
  useEffect(() => {
    const onHash = () => {
      const q = questionFromHash(window.location.hash);
      if (q) setOpenQ(q);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // The page behind does not scroll while a pop-up is open.
  const isOpen = popup !== null;
  useEffect(() => {
    if (!isOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [isOpen]);

  const jump = (e: MouseEvent<HTMLAnchorElement>, anchor: string) => {
    const target = document.getElementById(anchor);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    window.history.replaceState(window.history.state, "", `#${anchor}`);
    target.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  };

  return (
    <main className="about-page mx-auto w-full flex-1 px-4 sm:px-6">
      <AboutIntro t={t} onJump={jump} />
      <FaqSection t={t} open={openQ} onToggle={(id) => setOpenQ((o) => toggleQuestion(o, id))} />
      {LEGAL_IDS.map((id) => (
        <LegalSection key={id} part={legalPart(id)} link={t.readFull[id]} newTab={t.newTab} buttonRef={(el) => void (links.current[id] = el)} onOpen={() => openPopup(id)} />
      ))}
      {popup && (
        <LegalPopup
          part={legalPart(popup.id)}
          popup={popup}
          closeLabel={t.close}
          newTab={t.newTab}
          source={() => rectOf(links.current[popup.id])}
          onRequestClose={requestClose}
          onClosed={() => {
            const link = links.current[popup.id];
            setPopup(null);
            requestAnimationFrame(() => link?.focus({ preventScroll: true }));
          }}
        />
      )}
    </main>
  );
}

type AboutWords = ReturnType<typeof getMessages>["about"];

function AboutIntro({ t, onJump }: { t: AboutWords; onJump: (e: MouseEvent<HTMLAnchorElement>, anchor: string) => void }) {
  const a = texts.intro;
  return (
    <section id={PART_ANCHOR.about} aria-labelledby="about-title" className="about-part about-intro">
      <p className="type-label">{a.label}</p>
      <h1 id="about-title" className="about-h1" tabIndex={-1}>
        {a.heading}
      </h1>
      {a.paragraphs.map((p, i) => (
        <p key={i} className={i === 0 ? "about-lead" : "about-lead text-muted"}>
          <Rich text={p} newTab={t.newTab} />
        </p>
      ))}
      <div className="about-cards">
        {[a.today, a.coming].map((c, i) => (
          <div key={c.heading} className="card-inner about-card">
            <h2 className="sub-heading about-sub">{c.heading}</h2>
            <ul className={i === 1 ? "about-list text-muted" : "about-list"}>
              {c.items.map((item) => (
                <li key={item}>
                  <Rich text={item} newTab={t.newTab} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {[a.how, a.who].map((s) => (
        <div key={s.heading} className="about-block">
          <h2 className="sub-heading about-sub">{s.heading}</h2>
          {s.paragraphs.map((p, i) => (
            <p key={i} className="about-p">
              <Rich text={p} newTab={t.newTab} />
            </p>
          ))}
        </div>
      ))}
      <nav aria-label={t.jumpsLabel}>
        <ul className="about-jumps">
          {JUMPS.map((j) => (
            <li key={j}>
              <a href={`#${PART_ANCHOR[j]}`} className="chip about-jump" onClick={(e) => onJump(e, PART_ANCHOR[j])}>
                {t.jumps[j]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}

function FaqSection({ t, open, onToggle }: { t: AboutWords; open: string | null; onToggle: (id: string) => void }) {
  return (
    <section id={PART_ANCHOR.faq} aria-labelledby="faq-title" className="about-part">
      <p className="type-label">{t.faqEyebrow}</p>
      <h2 id="faq-title" className="about-h2" tabIndex={-1}>
        {t.faqHeading}
      </h2>
      {texts.faq.groups.map((g) => (
        <div key={g.heading} className="faq-group">
          <h3 className="sub-heading about-sub">{g.heading}</h3>
          <div className="faq-box">
            {g.questions.map((q) => (
              <FaqItem key={q.id} q={q} open={open === q.id} onToggle={() => onToggle(q.id)} newTab={t.newTab} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function FaqItem({ q, open, onToggle, newTab }: { q: (typeof texts.faq.groups)[number]["questions"][number]; open: boolean; onToggle: () => void; newTab: string }) {
  const answerId = `${q.id}-answer`;
  return (
    <div id={q.id} className="faq-item" data-open={open || undefined}>
      <h4 className="faq-q">
        <button type="button" aria-expanded={open} aria-controls={answerId} onClick={onToggle} className="faq-button">
          <span>{q.question}</span>
          <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" className="faq-chevron">
            <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h4>
      <div id={answerId} className="faq-answer" hidden={!open}>
        <Blocks blocks={q.blocks as TextBlock[]} newTab={newTab} />
      </div>
    </div>
  );
}

function LegalSection({
  part,
  link,
  newTab,
  buttonRef,
  onOpen,
}: {
  part: LegalPart;
  link: string;
  newTab: string;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onOpen: () => void;
}) {
  const titleId = `${part.id}-title`;
  return (
    <section id={PART_ANCHOR[part.id as LegalId]} aria-labelledby={titleId} className="about-part about-legal">
      <h2 id={titleId} className="about-h2" tabIndex={-1}>
        {part.heading}
      </h2>
      <p className="about-updated">{withDate(part.lastUpdated)}</p>
      <div className="about-short">
        <p className="about-short-label">{part.inShortLabel}</p>
        <ul className="about-list">
          {part.inShort.map((item) => (
            <li key={item}>
              <Rich text={item} newTab={newTab} />
            </li>
          ))}
        </ul>
      </div>
      <button ref={buttonRef} type="button" aria-haspopup="dialog" className="advanced-toggle about-read" onClick={onOpen}>
        {link}
      </button>
    </section>
  );
}

function LegalPopup({
  part,
  popup,
  closeLabel,
  newTab,
  source,
  onRequestClose,
  onClosed,
}: {
  part: LegalPart;
  popup: Popup;
  closeLabel: string;
  newTab: string;
  source: () => ReturnType<typeof rectOf>;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  const frame = (
    <CardFrame
      className="house-card legal-card"
      labelledBy={titleId}
      top={popup.top}
      closing={popup.closing}
      source={source}
      onRequestClose={onRequestClose}
      onClosed={onClosed}
      fit
      data={{ "data-legal-card": part.id }}
      head={
        <>
          <h2 id={titleId} className="card-head-title">
            {part.heading}
          </h2>
          <button type="button" className="icon-button house-card-close" aria-label={closeLabel} onClick={onRequestClose}>
            <CloseIcon />
          </button>
        </>
      }
    >
      <LegalFullText part={part} newTab={newTab} />
    </CardFrame>
  );
  return createPortal(frame, document.body);
}
