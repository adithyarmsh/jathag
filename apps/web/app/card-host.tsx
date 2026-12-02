"use client";

// The chart page's detail cards (step 0.5.5; the house card of 0.5.4 moved here so more than the chart
// boxes can open it; a stack of cards since 0.6.2): ONE place that opens and closes the frosted cards,
// shared by
// - the boxes of the drawn chart (app/chart-boxes.tsx) and the planet table's names (app/planet-table.tsx,
//   spec §6.9): the HOUSE CARD (spec §7.4), from the table with that planet's "More about" opener open;
// - the "How to read your chart ›" link (app/birth-chart-section.tsx): the GUIDE CARD (spec §7.3);
// - the Mahadasha rows (app/dasha-list.tsx) and the Right now tiers (app/right-now.tsx): the PERIOD CARDS
//   (spec §9, step 0.6.2). A period card can open more cards ON TOP: an Antardasha card (from its list) and
//   a house card (from "Sits in your …" / "Rules your …"). The Right now Antardasha and Pratyantardasha
//   tiers open two at once: the Mahadasha card with its Antardasha card on top.
// Every card in the stack adds one history entry (same address, nothing in it but the card's depth), so
// the browser's Back closes the top card only; ✕, Esc and a click outside go back that same one step
// (so ✕ on an Antardasha card returns to its Mahadasha card). Only the top card takes keys and clicks;
// the cards under it are inert. The page behind does not scroll while a card is open, so it is at the same
// place when the last card shrinks back; focus returns to where each card was opened (the box's button,
// the table name, the link, the row, the tier). Switching the house in place (the dropdown, the lord
// link) changes only that card's content: no new animation, no new history entry.
// The Sade Sati link inside Saturn's opener closes the whole stack first, then scrolls to that section.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ChartResponse } from "@jathag/api";
import type { Rect } from "@/lib/card-motion";
import type { ChartKind } from "@/lib/drawn-chart";
import { houseCardView } from "@/lib/house-card";
import type { Messages } from "@/lib/i18n";
import { listContext, type GrahaCode } from "@/lib/list-context";
import { periodCardView } from "@/lib/period-view";
import { goToSection } from "./contents-panel";
import { GuideCard } from "./guide-card";
import { HouseCard } from "./house-card";
import { PeriodCard } from "./period-card";

/** The flag in a card's history entry: the number of cards open at that entry (1 = the first card). */
export const CARD_STATE = "jathagHouseCard";

/** Where a house card was opened from: a box of the drawing, a name in the planet table, a period card. */
export type CardOrigin = "box" | "table" | "period";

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

export interface OpenPeriod {
  /** [m] = a Mahadasha card; [m, a] = the Mahadasha card with that Antardasha card on top of it. */
  path: readonly number[];
  /** From inside a Mahadasha card: open only the Antardasha card on top (the Mahadasha card is already open). */
  onTop?: boolean;
  /** A Pratyantardasha ([m, a, p]) to scroll into view in the Antardasha card (the Right now short-term tier). */
  focus?: readonly number[] | null;
  /** The element the card(s) grow from (a row, a tier). */
  source: () => Rect | null;
  /** Where focus goes back when the bottom card of what this opened closes. */
  focusBack: () => HTMLElement | null;
}

type Layer = { id: number; top: number; closing: boolean } & (
  | ({ what: "house"; planet: GrahaCode | null; nonce: number } & Omit<OpenHouse, "planet">)
  | ({ what: "guide" } & OpenGuide)
  | {
      what: "period";
      path: readonly number[];
      focus: readonly number[] | null;
      source: () => Rect | null;
      /** Where it shrinks back into (defaults to `source`). */
      closeTo: (() => Rect | null) | null;
      focusBack: () => HTMLElement | null;
    }
);

type NewLayer = Layer extends infer L ? (L extends Layer ? Omit<L, "id" | "top" | "closing"> : never) : never;

/** What the drawing needs to know: which house card is open, and from where. */
export type OpenedHouse = { kind: ChartKind; house: number; origin: CardOrigin } | null;

interface CardHostValue {
  openHouse: (req: OpenHouse) => void;
  openGuide: (req: OpenGuide) => void;
  openPeriod: (req: OpenPeriod) => void;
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

/** The Antardasha row inside the open Mahadasha card (where an Antardasha card shrinks back and focus returns). */
const antarRow = (path: readonly number[]) => document.querySelector<HTMLElement>(`.period-card [data-period="${path.join("-")}"]`);

export function CardHost({ result, t, children }: { result: ChartResponse; t: Messages; children: ReactNode }) {
  const ctx = useMemo(() => listContext(result, t), [result, t]);
  const [layers, setLayers] = useState<Layer[]>([]);
  /** How many of the open cards have a history entry of their own. */
  const pushed = useRef(0);
  const nextId = useRef(1);
  const afterClose = useRef<(() => void) | null>(null);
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
    (req: OpenHouse) => push([{ ...req, what: "house", planet: req.planet ?? null, nonce: 0 }]),
    [push],
  );

  const openGuide = useCallback((req: OpenGuide) => push([{ ...req, what: "guide" }]), [push]);

  const openPeriod = useCallback(
    (req: OpenPeriod) => {
      const [m, a] = req.path;
      if (m === undefined) return;
      const focus = req.focus ?? null;
      if (req.onTop || req.path.length === 1) {
        push([{ what: "period", path: req.path, focus, source: req.source, closeTo: null, focusBack: req.focusBack }]);
        return;
      }
      // From a Right now tier: the Mahadasha card and its Antardasha card on top, both growing from the tier.
      // The Antardasha card shrinks back into its row in the Mahadasha card, and focus goes to that row.
      const path = [m, a!];
      push([
        { what: "period", path: [m], focus: null, source: req.source, closeTo: null, focusBack: req.focusBack },
        { what: "period", path, focus, source: req.source, closeTo: () => rectOf(antarRow(path)), focusBack: () => antarRow(path) },
      ]);
    },
    [push],
  );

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

  /** The whole stack (the Sade Sati link): every card goes, then `then` runs. */
  const closeAll = useCallback(
    (then: () => void) => {
      afterClose.current = then;
      if (pushed.current > 0) window.history.go(-pushed.current);
      else update((ls) => ls.map((l) => ({ ...l, closing: true })));
    },
    [update],
  );

  const closed = useCallback(
    (id: number) => {
      const was = layersRef.current.find((l) => l.id === id);
      update((ls) => ls.filter((l) => l.id !== id));
      const left = layersRef.current.length;
      // After React has applied the removal (the card below is no longer inert).
      requestAnimationFrame(() => {
        if (afterClose.current) {
          if (left > 0) return;
          const then = afterClose.current;
          afterClose.current = null;
          // After the page can scroll again (the lock is released when the last card is gone).
          requestAnimationFrame(then);
          return;
        }
        if (!was) return;
        const back = was.what === "house" ? was.focusBack(was.house) : was.focusBack();
        back?.focus({ preventScroll: true });
      });
    },
    [update],
  );

  /** The dropdown (planet null) or the lord link (that planet's opener open): the content changes in place. */
  const switchHouse = useCallback((id: number, house: number, planet: GrahaCode | null) => {
    update((ls) => ls.map((l) => (l.id === id && l.what === "house" ? { ...l, house, planet, nonce: l.nonce + 1 } : l)));
  }, [update]);

  const toSadeSati = useCallback(() => closeAll(() => goToSection("sade-sati")), [closeAll]);

  const house = layers.find((l) => l.what === "house" && !l.closing);
  const value = useMemo<CardHostValue>(
    () => ({
      openHouse,
      openGuide,
      openPeriod,
      opened: house?.what === "house" ? { kind: house.kind, house: house.house, origin: house.origin } : null,
      busy: layers.length > 0,
    }),
    [openHouse, openGuide, openPeriod, house, layers.length],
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
              source={() => l.source(l.house)}
              focusPlanet={l.planet}
              nonce={l.nonce}
              onSelect={(h) => switchHouse(l.id, h, null)}
              onLord={(h, planet) => switchHouse(l.id, h, planet)}
              onSadeSati={toSadeSati}
            />
          );
        } else if (l.what === "guide") {
          card = <GuideCard {...common} source={l.source} />;
        } else {
          const view = periodCardView(ctx, l.path);
          if (view)
            card = (
              <PeriodCard
                {...common}
                view={view}
                source={l.source}
                closeTo={l.closeTo}
                focus={l.focus}
                onPeriod={(path, el) => openPeriod({ path, onTop: true, source: () => rectOf(el), focusBack: () => el })}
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
