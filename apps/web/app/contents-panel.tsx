"use client";

// The contents panel of the chart page (step 0.5.1, D-138 Q1–Q3; replaces the SectionNav of spec §3.10).
//
// Desktop (≥ 1024 px): a slim sticky column at the left of the content with one short dash per section,
// the current one longer and in accent, the others muted. Clicking or tapping the column, or hovering it
// with a mouse, opens a card ("CONTENTS" + the seven sections, the current one highlighted). It closes on
// Esc, a click outside, choosing an item, or the mouse leaving (only when the mouse opened it). The column
// is one real button ("Contents", aria-expanded); when it is opened by click or keyboard, focus moves to
// the current item, and Esc gives it back to the button.
//
// Phones (< 640 px, since 0.7.5.1, design spec §6.13, D-244): the SECTION BAR, a sticky row of chips
// under the header (SectionBar below), one per section with its short label (accessible name = the full
// section name of the list); the current chip is filled and kept in view as the row scrolls sideways.
// Choosing one jumps exactly as the panel's items do (goToSection). Since 0.9.7b.2 (D-309, D-310) the chips
// are TABS: only the chosen section is shown (app/chart-page.tsx), the current chip is the shown tab.
//
// Tablets (640–1023 px): a small round floating button in the bottom corner (48 px, icon only, named
// "Contents"; three lines of different lengths, not the header's ≡ menu icon; hidden while the
// footer is on screen, so it never covers it) opens the same list as a bottom panel (spec §3.11 sheet
// pattern): role="dialog", focus trapped inside, Esc or the scrim closes it, focus back to the button.
//
// Items are links to the section anchors (#right-now …), so they work without JavaScript. With it,
// choosing one scrolls smoothly (instantly with reduced motion), moves focus to the section's heading and
// puts the section in the address (replaceState: Back still goes to the page before). The chosen item is
// current at once; otherwise the current item follows the scroll (useActiveSection, lib/contents.ts).

import { isShareHash } from "@/lib/share-link";
import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { Messages } from "@/lib/i18n";
import { activeIndex, coverIndex, headingId, readingLine, SECTIONS, type SectionId } from "@/lib/contents";
import { trapFocusIndex } from "@/lib/shell";
import { CloseIcon } from "@/components/icons";
import { PHONE_QUERY } from "@/components/use-phone";

const FOCUSABLE = 'a[href], button:not([disabled])';
/** Sent when a section is chosen (panel, jump link, #address on load): it is current at once. */
const CHOSEN = "jathag-section-chosen";
/**
 * Sent on phones instead of a jump (0.9.7b.2, D-309, D-310): the chart page (app/chart-page.tsx) shows that
 * section's tab. `detail`: the section and whether the history entry is replaced rather than added.
 */
export const TAB_CHOSEN = "jathag-tab-chosen";
export type TabChoice = { id: SectionId; replace: boolean };
/** No scroll event for this long: a jump's scroll has ended (where the browser has no scrollend). */
const SCROLL_IDLE_MS = 150;

type Text = Messages["chartPage"]["contents"];

/**
 * The current section while scrolling (fix after D-139; on phones since 0.9.7b.1 the section covering
 * most of the screen under the section bar, lib/contents.ts coverIndex, D-309). Measured on scroll and resize (once per frame)
 * and whenever the page changes height (e.g. the edit panel opens), against the line where jumps land
 * (lib/contents.ts readingLine: the page's scroll-padding-top, which includes the fixed details bar on
 * desktop). A chosen section is current at once and stays current until the reader scrolls by hand
 * after the jump's own scroll has ended, so it never flickers through the sections in between and still
 * holds when the page ends before its heading can reach the line.
 * `sections` changes whenever the sections are drawn anew, so the right elements are measured.
 */
export function useActiveSection(sections: unknown): SectionId {
  const [active, setActive] = useState<SectionId>("chart");
  useEffect(() => {
    if (!sections) return;
    const els = SECTIONS.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => e !== null);
    if (els.length === 0) return;
    let frame = 0;
    let pinned: SectionId | null = null;
    let jumping = false;
    let idle: number | undefined;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (pinned) return setActive(pinned);
        const root = document.documentElement;
        const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
        const rects = els.map((e) => e.getBoundingClientRect());
        const atEnd = window.innerHeight + window.scrollY >= root.scrollHeight - 4;
        // Phones (the section bar is shown): the section covering most of the screen under the bar
        // (D-309). Tablets and desktop keep the heading line (D-139).
        const bar = document.querySelector<HTMLElement>(".section-bar");
        if (bar && bar.offsetParent !== null) {
          setActive(SECTIONS[coverIndex(rects, bar.getBoundingClientRect().bottom, window.innerHeight, atEnd)]!);
        } else {
          setActive(SECTIONS[activeIndex(rects.map((r) => r.top), readingLine(pad), atEnd)]!);
        }
      });
    };
    const jumpEnded = () => {
      jumping = false;
    };
    const waitForEnd = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(jumpEnded, SCROLL_IDLE_MS);
    };
    const onScroll = () => {
      if (jumping) waitForEnd();
      else pinned = null; // the reader scrolls: back to measuring
      measure();
    };
    const onChosen = (e: Event) => {
      pinned = (e as CustomEvent<SectionId>).detail;
      jumping = true;
      waitForEnd();
      setActive(pinned);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", jumpEnded);
    window.addEventListener("resize", measure);
    window.addEventListener(CHOSEN, onChosen);
    // A section fading up (components/reveal.tsx) moves while no scroll happens: measure again when it lands.
    document.addEventListener("transitionend", measure);
    document.addEventListener("animationend", measure);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(document.body);
    measure();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", jumpEnded);
      window.removeEventListener("resize", measure);
      window.removeEventListener(CHOSEN, onChosen);
      document.removeEventListener("transitionend", measure);
      document.removeEventListener("animationend", measure);
      ro?.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(idle);
    };
  }, [sections]);
  return active;
}

/**
 * Go to a section: it becomes current at once; the page scrolls (smoothly unless reduced motion, or
 * instantly for an address on load), focus moves to its heading and the section goes in the address
 * (without a history entry).
 * Phones (< 640 px, since 0.9.7b.2): the sections are tabs, so this opens that section's tab instead
 * (the chart page adds a history entry, or replaces it with `replace`, and never changes the address).
 */
export function goToSection(
  id: SectionId,
  { instant = false, focus = true, replace = false }: { instant?: boolean; focus?: boolean; replace?: boolean } = {},
) {
  if (window.matchMedia(PHONE_QUERY).matches) {
    window.dispatchEvent(new CustomEvent<TabChoice>(TAB_CHOSEN, { detail: { id, replace } }));
    return;
  }
  const section = document.getElementById(id);
  if (!section) return;
  window.dispatchEvent(new CustomEvent(CHOSEN, { detail: id }));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: instant || reduce ? "auto" : "smooth", block: "start" });
  if (focus) document.getElementById(headingId(id))?.focus({ preventScroll: true });
  // A received chart keeps its "#v1.…" link in the address (so a reload shows it again, 0.8.7a).
  if (!isShareHash(window.location.hash)) window.history.replaceState(window.history.state, "", `#${id}`);
}

function ContentsList({ t, active, onChoose }: { t: Text; active: SectionId; onChoose: (id: SectionId, e: MouseEvent) => void }) {
  return (
    <ol className="contents-list">
      {SECTIONS.map((id) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={active === id ? "true" : undefined}
            className="contents-item"
            onClick={(e) => onChoose(id, e)}
          >
            <span className="contents-item-text">{t.items[id]}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

export function ContentsPanel({ t, active }: { t: Text; active: SectionId }) {
  return (
    <>
      <DesktopContents t={t} active={active} />
      <PhoneContents t={t} active={active} />
    </>
  );
}

/** Desktop: the dash column and its card. */
export function DesktopContents({ t, active, initiallyOpen = false }: { t: Text; active: SectionId; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState<null | "hover" | "click">(initiallyOpen ? "click" : null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  const close = useCallback((focusBack: boolean) => {
    setOpen(null);
    if (focusBack) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    if (open === "click") wrapRef.current?.querySelector<HTMLElement>('.contents-item[aria-current="true"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) close(false);
    };
    const onFocus = (e: FocusEvent) => {
      if (wrapRef.current && e.target instanceof Node && !wrapRef.current.contains(e.target)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open, close]);

  return (
    <div
      ref={wrapRef}
      className="contents-rail"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && !open) setOpen("hover");
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && open === "hover") setOpen(null);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={t.button}
        aria-expanded={open !== null}
        aria-controls={`${id}-card`}
        className="contents-dashes"
        onClick={() => setOpen((o) => (o === "click" ? null : "click"))}
      >
        {SECTIONS.map((s) => (
          <span key={s} aria-hidden="true" className={s === active ? "contents-dash contents-dash-current" : "contents-dash"} />
        ))}
      </button>
      <nav id={`${id}-card`} aria-label={t.label} hidden={open === null} className="contents-card">
        <p aria-hidden="true" className="contents-eyebrow">
          {t.title}
        </p>
        <ContentsList
          t={t}
          active={active}
          onChoose={(s, e) => {
            e.preventDefault();
            setOpen(null);
            goToSection(s);
          }}
        />
      </nav>
    </div>
  );
}

/** Tablets: the floating button and the bottom panel (hidden on phones, where the section bar is). */
export function PhoneContents({ t, active, initiallyOpen = false }: { t: Text; active: SectionId; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [footerShown, setFooterShown] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const id = useId();

  // Out of the footer's way: the button hides while the footer is on screen.
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => setFooterShown(entries.some((e) => e.isIntersecting)));
    io.observe(footer);
    return () => io.disconnect();
  }, []);

  const close = useCallback((focusBack: boolean) => {
    setOpen(false);
    if (focusBack) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const sheet = sheetRef.current;
    sheet?.querySelector<HTMLElement>('.contents-item[aria-current="true"]')?.focus();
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
    // Wider than a tablet: the desktop column takes over.
    const mq = window.matchMedia("(min-width: 64rem)");
    const onWide = () => mq.matches && close(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onWide);
    };
  }, [open, close]);

  return (
    <div className="contents-phone">
      <button
        ref={buttonRef}
        type="button"
        aria-label={t.button}
        aria-expanded={open}
        aria-controls={`${id}-sheet`}
        className="contents-fab max-sm:hidden"
        data-hidden={footerShown && !open ? "true" : undefined}
        onClick={() => setOpen(true)}
      >
        {/* Three short lines of different lengths, like the desktop dashes (not the header's ≡ menu icon, D-139 3a) */}
        <svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 7h8M6 12h13M6 17h5" />
        </svg>
      </button>
      {open && (
        <div className="contents-scrim" onClick={() => close(true)}>
          <div
            ref={sheetRef}
            id={`${id}-sheet`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            className="contents-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id={`${id}-title`} className="contents-eyebrow">
                {t.title}
              </h2>
              <button type="button" aria-label={t.close} className="icon-button" onClick={() => close(true)}>
                <CloseIcon />
              </button>
            </div>
            <nav aria-label={t.label}>
              <ContentsList
                t={t}
                active={active}
                onChoose={(s, e) => {
                  e.preventDefault();
                  setOpen(false);
                  // After the panel has closed and the page scrolls again
                  requestAnimationFrame(() => goToSection(s));
                }}
              />
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Phones: the section bar (spec §6.13). A `nav` named "Sections of this chart"; one link-chip per section
 * in page order, its visible label short ("Now"), its accessible name the full section name ("Right now",
 * which contains the label). The current chip (aria-current) is filled and scrolled into view inside the
 * row (sideways only, never moving the page). Hidden from 640 px (tablets keep the round button).
 */
export function SectionBar({ t, active }: { t: Text; active: SectionId }) {
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const chip = nav?.querySelector<HTMLElement>(`[data-section="${active}"]`);
    if (!nav || !chip) return;
    const left = chip.offsetLeft;
    const right = left + chip.offsetWidth;
    const margin = 16;
    let to: number | null = null;
    if (left - margin < nav.scrollLeft) to = left - margin;
    else if (right + margin > nav.scrollLeft + nav.clientWidth) to = right + margin - nav.clientWidth;
    if (to === null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    nav.scrollTo({ left: Math.max(0, to), behavior: reduce ? "auto" : "smooth" });
  }, [active]);
  return (
    <nav ref={navRef} aria-label={t.barLabel} className="section-bar sm:hidden">
      <ol className="section-bar-list">
        {SECTIONS.map((id) => (
          <li key={id}>
            <a
              href={`#${id}`}
              data-section={id}
              aria-label={t.items[id]}
              aria-current={active === id ? "true" : undefined}
              className="chip section-chip"
              onClick={(e) => {
                e.preventDefault();
                goToSection(id);
              }}
            >
              {t.chips[id]}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** A link to another section of the page (e.g. Right now → Sade Sati): the same smooth jump and focus move. */
export function JumpLink({ to, className, children }: { to: SectionId; className?: string; children: ReactNode }) {
  return (
    <a
      href={`#${to}`}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        goToSection(to);
      }}
    >
      {children}
    </a>
  );
}
