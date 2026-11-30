"use client";

// The chart page's detail cards (step 0.5.5; the house card of 0.5.4 moved here so more than the chart
// boxes can open it): ONE place that opens and closes the frosted cards, shared by
// - the boxes of the drawn chart (app/chart-boxes.tsx) and the planet table's names (app/planet-table.tsx,
//   spec §6.9): the HOUSE CARD (spec §7.4), from the table with that planet's "More about" opener open;
// - the "How to read your chart ›" link (app/birth-chart-section.tsx): the GUIDE CARD (spec §7.3).
// Opening adds a history entry (same address, nothing in it but a flag), so the browser's Back closes the
// card; ✕, Esc and a click outside go back that one step. The page behind does not scroll while a card
// is open, so it is at the same place when the card shrinks back; focus returns to where it was opened
// (the box's button, the table name, the link). Switching the house in place (the dropdown, the lord
// link) changes only the card's content: no new animation, no new history entry.
// The Sade Sati link inside Saturn's opener closes the card first, then scrolls to that section.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ChartResponse } from "@jathag/api";
import type { Rect } from "@/lib/card-motion";
import type { ChartKind } from "@/lib/drawn-chart";
import { houseCardView } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import { listContext, type GrahaCode } from "@/lib/list-context";
import { goToSection } from "./contents-panel";
import { GuideCard } from "./guide-card";
import { HouseCard } from "./house-card";

/** The flag in a card's history entry. */
export const CARD_STATE = "jathagHouseCard";

/** Where a house card was opened from: a box of the drawing or a name in the planet table. */
export type CardOrigin = "box" | "table";

export interface OpenHouse {
  kind: ChartKind;
  house: number;
  /** The planet whose "More about" opener is open (and scrolled into view) when the card opens. */
  planet?: GrahaCode | null;
  origin: CardOrigin;
  /** The element it grows from and shrinks back into, for the house shown at that moment. */
  source: (house: number) => Rect | null;
  /** Where focus goes back on close, for the house shown at that moment. */
  focusBack: (house: number) => HTMLElement | null;
}

export interface OpenGuide {
  source: () => Rect | null;
  focusBack: () => HTMLElement | null;
}

type Opened =
  | ({ what: "house"; top: number; planet: GrahaCode | null; nonce: number } & Omit<OpenHouse, "planet">)
  | ({ what: "guide"; top: number } & OpenGuide);

/** What the drawing needs to know: which house card is open, and from where. */
export type OpenedHouse = { kind: ChartKind; house: number; origin: CardOrigin } | null;

interface CardHostValue {
  openHouse: (req: OpenHouse) => void;
  openGuide: (req: OpenGuide) => void;
  opened: OpenedHouse;
  /** True while any card is open. */
  busy: boolean;
}

const Ctx = createContext<CardHostValue | null>(null);

/** The chart page's card host, or null outside it (e.g. a drawing rendered on its own in a test). */
export const useCardHost = () => useContext(Ctx);

const headerBottom = () => Math.max(0, Math.round(document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0));

export function CardHost({ result, t, children }: { result: ChartResponse; t: Messages; children: ReactNode }) {
  const ctx = useMemo(() => listContext(result, t), [result, t]);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [closing, setClosing] = useState(false);
  const pushed = useRef(false);
  const afterClose = useRef<(() => void) | null>(null);

  // A card's history entry left over from a reload is dropped (the card itself is not restored).
  useEffect(() => {
    const s = window.history.state as Record<string, unknown> | null;
    if (s && CARD_STATE in s) {
      const rest = { ...s };
      delete rest[CARD_STATE];
      window.history.replaceState(rest, "");
    }
  }, []);

  const push = useCallback(() => {
    window.history.pushState({ ...window.history.state, [CARD_STATE]: true }, "");
    pushed.current = true;
    setClosing(false);
  }, []);

  const openHouse = useCallback(
    (req: OpenHouse) => {
      if (opened) return;
      setOpened({ ...req, what: "house", planet: req.planet ?? null, nonce: 0, top: headerBottom() });
      push();
    },
    [opened, push],
  );

  const openGuide = useCallback(
    (req: OpenGuide) => {
      if (opened) return;
      setOpened({ ...req, what: "guide", top: headerBottom() });
      push();
    },
    [opened, push],
  );

  // While open: the page behind does not scroll; Back (or our own step back) closes the card.
  const isOpen = opened !== null;
  useEffect(() => {
    if (!isOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onPop = () => {
      const s = window.history.state as Record<string, unknown> | null;
      if (s && CARD_STATE in s) return;
      pushed.current = false;
      setClosing(true);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("popstate", onPop);
    };
  }, [isOpen]);

  const requestClose = useCallback(() => {
    if (closing) return;
    if (pushed.current) window.history.back();
    else setClosing(true);
  }, [closing]);

  const closed = useCallback(() => {
    const was = opened;
    setOpened(null);
    setClosing(false);
    const then = afterClose.current;
    afterClose.current = null;
    if (then) {
      // After the page can scroll again (the lock is released when the card is gone).
      requestAnimationFrame(() => requestAnimationFrame(then));
      return;
    }
    const back = was?.what === "house" ? was.focusBack(was.house) : was?.what === "guide" ? was.focusBack() : null;
    back?.focus({ preventScroll: true });
  }, [opened]);

  const source = useCallback((): Rect | null => {
    if (!opened) return null;
    return opened.what === "house" ? opened.source(opened.house) : opened.source();
  }, [opened]);

  /** The dropdown (planet null) or the lord link (that planet's opener open): the content changes in place. */
  const switchHouse = useCallback((house: number, planet: GrahaCode | null) => {
    setOpened((o) => (o?.what === "house" ? { ...o, house, planet, nonce: o.nonce + 1 } : o));
  }, []);

  const toSadeSati = useCallback(() => {
    afterClose.current = () => goToSection("sade-sati");
    requestClose();
  }, [requestClose]);

  const value = useMemo<CardHostValue>(
    () => ({
      openHouse,
      openGuide,
      opened: opened?.what === "house" ? { kind: opened.kind, house: opened.house, origin: opened.origin } : null,
      busy: opened !== null,
    }),
    [openHouse, openGuide, opened],
  );

  const view = opened?.what === "house" ? houseCardView(opened.kind, opened.house, ctx) : null;

  return (
    <Ctx.Provider value={value}>
      {children}
      {opened &&
        createPortal(
          opened.what === "house" && view ? (
            <HouseCard
              view={view}
              t={t}
              top={opened.top}
              closing={closing}
              source={source}
              focusPlanet={opened.planet}
              nonce={opened.nonce}
              onSelect={(house) => switchHouse(house, null)}
              onLord={(house, planet) => switchHouse(house, planet)}
              onSadeSati={toSadeSati}
              onRequestClose={requestClose}
              onClosed={closed}
            />
          ) : (
            <GuideCard t={t} top={opened.top} closing={closing} source={source} onRequestClose={requestClose} onClosed={closed} />
          ),
          document.body,
        )}
    </Ctx.Provider>
  );
}
