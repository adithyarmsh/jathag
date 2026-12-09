"use client";

// The chart page's detail cards (step 0.5.5; the house card of 0.5.4 moved here so more than the chart
// boxes can open it; a stack of cards since 0.6.2): ONE place that opens and closes the frosted cards,
// shared by
// - the boxes of the drawn chart (app/chart-boxes.tsx) and the planet table's names (app/planet-table.tsx,
//   spec §6.9): the HOUSE CARD (spec §7.4), from the table with that planet's "More about" opener open;
// - the "How to read your chart ›" link (app/birth-chart-section.tsx): the GUIDE CARD (spec §7.3);
// - the Mahadasha rows (app/dasha-list.tsx) and the Right now tiers (app/right-now.tsx): the PERIOD CARDS
//   (spec §9, step 0.6.2). A period card can open more cards ON TOP: an Antardasha card (from its list) and
//   a house card (from "Sits in your …" / "Rules your …"). Since 0.6.2.A (D-181) a Right now tier opens its
//   card ON ITS OWN (no Mahadasha card beneath that the reader never opened), so closing it returns straight
//   to the page; such an Antardasha card's "in the <Planet> Mahadasha" line is a link that opens that
//   Mahadasha card on top.
// - the Sade Sati status card and rows (app/sade-sati-section.tsx): the SADE SATI CARD (spec §9.1), and the
//   "Planets today" rows (app/transit-list.tsx): the TRANSIT CARD (spec §9.2), step 0.6.3.1. Opened from
//   the page they stand alone; opened from a link inside a card they go on top: a Sade Sati card's house
//   links and dasha links, a transit card's house, "Also in" and Sade Sati links, a period card's "Open
//   the Sade Sati of …", a D1 house card's "In today's sky" rows and Saturn's Sade Sati line.
// Every card in the stack adds one history entry (same address, nothing in it but the card's depth), so
// the browser's Back closes the top card only; ✕, Esc and a click outside go back that same one step
// (so ✕ on an Antardasha card returns to its Mahadasha card). Only the top card takes keys and clicks;
// the cards under it are inert. The page behind does not scroll while a card is open, so it is at the same
// place when the last card shrinks back; focus returns to where each card was opened (the box's button,
// the table name, the link, the row, the tier). Switching the house in place (the dropdown, the lord
// link) changes only that card's content: no new animation, no new history entry.
// Saturn's Sade Sati line (in its "More about" opener) opens the Sade Sati card on top (0.6.3.1; before,
// it closed the stack and scrolled to the section).

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ChartResponse } from "@jathag/api";
import type { Rect } from "@/lib/card-motion";
import type { ChartKind } from "@/lib/drawn-chart";
import { houseCardView } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import { listContext, type GrahaCode } from "@/lib/list-context";
import { periodCardView } from "@/lib/period-view";
import { sadeSatiCardView } from "@/lib/sade-sati-view";
import { transitCardView } from "@/lib/transit-card";
import { GuideCard } from "./guide-card";
import { HouseCard } from "./house-card";
import { PeriodCard } from "./period-card";
import { SadeSatiCard } from "./sade-sati-card";
import { TransitCard } from "./transit-card";

/** The flag in a card's history entry: the number of cards open at that entry (1 = the first card). */
export const CARD_STATE = "jathagHouseCard";

/** Where a house card was opened from: a box of the drawing, a name in the planet table, another card. */
export type CardOrigin = "box" | "table" | "period" | "card" | "area";

export interface OpenHouse {
  kind: ChartKind;
  house: number;
  /** The planet whose "More about" opener is open (and scrolled into view) when the card opens. */
  planet?: GrahaCode | null;
  /** The drawing it was opened from, when not `kind` (the transit chart opens D1 cards, step 0.6.3.3.2). */
  drawn?: ChartKind;
  /** "In today's sky" scrolled into view when the card opens (the transit chart's boxes, D-208). */
  sky?: boolean;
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

export interface OpenPeriod {
  /** [m] = a Mahadasha card; [m, a] = the Mahadasha card with that Antardasha card on top of it. */
  path: readonly number[];
  /**
   * From inside a card (an Antardasha row, the "in the … Mahadasha" link). An Antardasha card opened NOT
   * on top (a Right now tier) stands alone and links up to its Mahadasha card.
   */
  onTop?: boolean;
  /** A Pratyantardasha ([m, a, p]) to scroll into view in the Antardasha card (the Right now short-term tier). */
  focus?: readonly number[] | null;
  /** The element the card(s) grow from (a row, a tier). */
  source: () => Rect | null;
  /** Where focus goes back when the bottom card of what this opened closes. */
  focusBack: () => HTMLElement | null;
}

/** A Sade Sati card (its index in `transits.sadeSati.periods`) or a transit card (one planet), step 0.6.3.1. */
export interface OpenSadeSati {
  index: number;
  source: () => Rect | null;
  focusBack: () => HTMLElement | null;
}

export interface OpenTransit {
  planet: GrahaCode;
  source: () => Rect | null;
  focusBack: () => HTMLElement | null;
}

type Layer = { id: number; top: number; closing: boolean } & (
  | ({ what: "house"; planet: GrahaCode | null; drawn: ChartKind; sky: boolean; nonce: number } & Omit<OpenHouse, "planet" | "drawn" | "sky">)
  | ({ what: "guide" } & OpenGuide)
  | {
      what: "period";
      path: readonly number[];
      focus: readonly number[] | null;
      source: () => Rect | null;
      focusBack: () => HTMLElement | null;
      /** An Antardasha card opened on its own (a Right now tier): "in the … Mahadasha" is a link. */
      upLink: boolean;
    }
  | ({ what: "sadeSati" } & OpenSadeSati)
  | ({ what: "transit" } & OpenTransit)
);

type NewLayer = Layer extends infer L ? (L extends Layer ? Omit<L, "id" | "top" | "closing"> : never) : never;

/** What the drawing needs to know: which house card is open, and from where (`drawn` = the drawing). */
export type OpenedHouse = { kind: ChartKind; drawn: ChartKind; house: number; origin: CardOrigin } | null;

interface CardHostValue {
  openHouse: (req: OpenHouse) => void;
  openGuide: (req: OpenGuide) => void;
  openPeriod: (req: OpenPeriod) => void;
  openSadeSati: (req: OpenSadeSati) => void;
  openTransit: (req: OpenTransit) => void;
  opened: OpenedHouse;
  /** True while any card is open. */
  busy: boolean;
}

const Ctx = createContext<CardHostValue | null>(null);

/** The chart page's card host, or null outside it (e.g. a drawing rendered on its own in a test). */
export const useCardHost = () => useContext(Ctx);

const headerBottom = () => Math.max(0, Math.round(document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0));

/** A rectangle on the screen for an element, or null when it is not shown. */
export function rectOf(el: Element | null | undefined): Rect | null {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  return r.width ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
}

/** The number of cards a history entry says are open (old entries carried `true` for one card). */
export function depthOf(state: unknown): number {
  const s = state as Record<string, unknown> | null;
  if (!s || !(CARD_STATE in s)) return 0;
  const d = s[CARD_STATE];
  return typeof d === "number" ? d : 1;
}

export function CardHost({ result, t, children }: { result: ChartResponse; t: Messages; children: ReactNode }) {
  const ctx = useMemo(() => listContext(result, t), [result, t]);
  const [layers, setLayers] = useState<Layer[]>([]);
  /** How many of the open cards have a history entry of their own. */
  const pushed = useRef(0);
  const nextId = useRef(1);
  /** The stack as last set (read by the callbacks without waiting for a render). */
  const layersRef = useRef<Layer[]>([]);
  const update = useCallback((f: (ls: Layer[]) => Layer[]) => {
    layersRef.current = f(layersRef.current);
    setLayers(layersRef.current);
  }, []);

  // A card's history entry left over from a reload is dropped (the card itself is not restored).
  useEffect(() => {
    const s = window.history.state as Record<string, unknown> | null;
    if (s && CARD_STATE in s) {
      const rest = { ...s };
      delete rest[CARD_STATE];
      window.history.replaceState(rest, "");
    }
  }, []);

  /** Puts cards on top of the stack, one history entry each. */
  const push = useCallback((add: NewLayer[]) => {
    const top = headerBottom();
    const base = layersRef.current.filter((l) => !l.closing);
    const added = add.map((a) => ({ ...a, id: nextId.current++, top, closing: false }) as Layer);
    add.forEach((_, i) => window.history.pushState({ ...window.history.state, [CARD_STATE]: base.length + i + 1 }, ""));
    pushed.current = base.length + add.length;
    const next = [...base, ...added];
    layersRef.current = next;
    setLayers(next);
  }, []);

  const openHouse = useCallback(
    (req: OpenHouse) => push([{ ...req, what: "house", planet: req.planet ?? null, drawn: req.drawn ?? req.kind, sky: req.sky ?? false, nonce: 0 }]),
    [push],
  );

  const openGuide = useCallback((req: OpenGuide) => push([{ ...req, what: "guide" }]), [push]);

  const openPeriod = useCallback(
    (req: OpenPeriod) => {
      if (req.path[0] === undefined) return;
      // One card each time (D-181): from a row or a card it goes on top; from a Right now tier it stands
      // alone, so ✕ / Esc / Back / outside click return straight to the page.
      push([
        {
          what: "period",
          path: req.path,
          focus: req.focus ?? null,
          source: req.source,
          focusBack: req.focusBack,
          upLink: req.path.length === 2 && !req.onTop,
        },
      ]);
    },
    [push],
  );

  const openSadeSati = useCallback((req: OpenSadeSati) => push([{ ...req, what: "sadeSati" }]), [push]);
  const openTransit = useCallback((req: OpenTransit) => push([{ ...req, what: "transit" }]), [push]);

  // While open: the page behind does not scroll; Back (or our own step back) closes the top card(s).
  const isOpen = layers.length > 0;
  useEffect(() => {
    if (!isOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onPop = () => {
      const depth = depthOf(window.history.state);
      if (depth >= pushed.current) return;
      pushed.current = depth;
      update((ls) => ls.map((l, i) => (i >= depth && !l.closing ? { ...l, closing: true } : l)));
    };
    window.addEventListener("popstate", onPop);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("popstate", onPop);
    };
  }, [isOpen, update]);

  /** ✕, Esc, a click outside: the top card goes back one step (nothing while a card is still closing). */
  const requestClose = useCallback(() => {
    const ls = layersRef.current;
    if (ls.length === 0 || ls.some((l) => l.closing)) return;
    if (pushed.current >= ls.length) window.history.back();
    else update((all) => all.map((l, i) => (i === all.length - 1 ? { ...l, closing: true } : l)));
  }, [update]);

  const closed = useCallback(
    (id: number) => {
      const was = layersRef.current.find((l) => l.id === id);
      update((ls) => ls.filter((l) => l.id !== id));
      // After React has applied the removal (the card below is no longer inert).
      requestAnimationFrame(() => {
        if (!was) return;
        const back = was.what === "house" ? was.focusBack(was.house) : was.focusBack();
        back?.focus({ preventScroll: true });
      });
    },
    [update],
  );

  /** The dropdown (planet null) or the lord link (that planet's opener open): the content changes in place. */
  const switchHouse = useCallback((id: number, house: number, planet: GrahaCode | null) => {
    update((ls) => ls.map((l) => (l.id === id && l.what === "house" ? { ...l, house, planet, sky: false, nonce: l.nonce + 1 } : l)));
  }, [update]);

  /** From a link inside a card: the house card on top (with that planet's opener open, if any). */
  const houseOnTop = useCallback(
    (h: number, planet: GrahaCode | null, el: HTMLElement) =>
      openHouse({ kind: "d1", house: h, planet, origin: "card", source: () => rectOf(el), focusBack: () => el }),
    [openHouse],
  );
  const sadeSatiOnTop = useCallback((index: number, el: HTMLElement) => openSadeSati({ index, source: () => rectOf(el), focusBack: () => el }), [openSadeSati]);
  const transitOnTop = useCallback((planet: GrahaCode, el: HTMLElement) => openTransit({ planet, source: () => rectOf(el), focusBack: () => el }), [openTransit]);
  const periodOnTop = useCallback(
    (path: number[], el: HTMLElement) => openPeriod({ path, onTop: true, source: () => rectOf(el), focusBack: () => el }),
    [openPeriod],
  );

  const house = layers.find((l) => l.what === "house" && !l.closing);
  const value = useMemo<CardHostValue>(
    () => ({
      openHouse,
      openGuide,
      openPeriod,
      openSadeSati,
      openTransit,
      opened: house?.what === "house" ? { kind: house.kind, drawn: house.drawn, house: house.house, origin: house.origin } : null,
      busy: layers.length > 0,
    }),
    [openHouse, openGuide, openPeriod, openSadeSati, openTransit, house, layers.length],
  );

  const topIndex = layers.length - 1;

  return (
    <Ctx.Provider value={value}>
      {children}
      {layers.map((l, i) => {
        const common = {
          t,
          top: l.top,
          closing: l.closing,
          layer: i,
          active: i === topIndex && !l.closing,
          onRequestClose: requestClose,
          onClosed: () => closed(l.id),
        };
        let card: ReactNode = null;
        if (l.what === "house") {
          const view = houseCardView(l.kind, l.house, ctx);
          card = (
            <HouseCard
              {...common}
              view={view}
              result={result}
              source={() => l.source(l.house)}
              focusPlanet={l.planet}
              focusSky={l.sky}
              nonce={l.nonce}
              onSelect={(h) => switchHouse(l.id, h, null)}
              onLord={(h, planet) => switchHouse(l.id, h, planet)}
              onSadeSati={(el) => {
                const index = result.transits.sadeSati.status.current?.index ?? result.transits.sadeSati.status.next?.index;
                if (index !== undefined) sadeSatiOnTop(index, el);
              }}
              onTransit={transitOnTop}
              onMahadasha={(el) => {
                const path = result.dashas.current.mahadasha?.path;
                if (path) periodOnTop([...path], el);
              }}
              onPeriod={periodOnTop}
            />
          );
        } else if (l.what === "guide") {
          card = <GuideCard {...common} source={l.source} />;
        } else if (l.what === "sadeSati") {
          const view = sadeSatiCardView(ctx, l.index);
          if (view) card = <SadeSatiCard {...common} view={view} result={result} source={l.source} onHouse={(h, el) => houseOnTop(h, null, el)} onPeriod={periodOnTop} />;
        } else if (l.what === "transit") {
          card = (
            <TransitCard
              {...common}
              view={transitCardView(ctx, l.planet)}
              result={result}
              source={l.source}
              onHouse={houseOnTop}
              onTransit={transitOnTop}
              onSadeSati={sadeSatiOnTop}
            />
          );
        } else {
          const view = periodCardView(ctx, l.path);
          if (view)
            card = (
              <PeriodCard
                {...common}
                view={view}
                result={result}
                source={l.source}
                focus={l.focus}
                onPeriod={periodOnTop}
                onSadeSati={sadeSatiOnTop}
                onMaha={
                  l.upLink
                    ? (el) => openPeriod({ path: l.path.slice(0, 1), onTop: true, source: () => rectOf(el), focusBack: () => el })
                    : undefined
                }
                onHouse={(h, planet, el) =>
                  openHouse({ kind: "d1", house: h, planet, origin: "period", source: () => rectOf(el), focusBack: () => el })
                }
              />
            );
        }
        return card ? <PortalLayer key={l.id}>{card}</PortalLayer> : null;
      })}
    </Ctx.Provider>
  );
}

function PortalLayer({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}
