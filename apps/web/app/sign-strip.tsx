"use client";

// "The next 10 years" in Transits (step 0.6.3.2, design spec §6.8, D-186 Q5, D-191, FR-TR-03): three
// stacked strips (Saturn, Jupiter, Rahu / Ketu) from today to 10 years ahead, one block per sign, the
// back-and-forth start of a sign shaded, a "Today" marker, year labels, and one detail box for the chosen
// block (no floating pop-up, T2 A). Data and words: lib/sign-strip.ts.
// Choosing: pointer hover previews a block in the detail box, a click keeps it; touch: a tap keeps it;
// keyboard: one Tab stop per strip (roving tabindex), ← → Home End move between its blocks and select
// them. Opens on Saturn's next sign. Nothing stored, never in the address.
// Screen readers: every block is a real button named with its full title and dates; the old merged text
// lines of all three planets follow the strips as a visually hidden list; the drawing itself is hidden.

import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import type { ListContext } from "@/lib/list-context";
import { nameFits, signStripView, stripKeyTarget, visibleYears, type StripBlock } from "@/lib/sign-strip";
import { rectOf, useCardHost } from "./card-host";

const PHONE = "(width < 40rem)";
const subscribePhone = (cb: () => void) => {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const usePhone = () =>
  useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );

/** Width of the strips' track in px (null until measured: names and year labels wait for it). */
function useTrackWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function SignStrip({ ctx, initialWidth = null }: { ctx: ListContext; /** For tests: a measured track width. */ initialWidth?: number | null }) {
  const s = ctx.t.chartPage.transits.strip;
  const view = useMemo(() => signStripView(ctx), [ctx]);
  const phone = usePhone();
  const [trackRef, measured] = useTrackWidth();
  const width = measured ?? initialWidth;
  const host = useCardHost();

  const all = view.strips.flatMap((st) => st.blocks);
  const [picked, setPicked] = useState<string | null>(view.initial);
  const [hovered, setHovered] = useState<string | null>(null);
  /** The block of each strip that holds its Tab stop. */
  const [stops, setStops] = useState<Record<string, number>>({});
  const selected = all.find((b) => b.id === picked) ?? all.find((b) => b.id === view.initial) ?? null;
  const shown = all.find((b) => b.id === hovered) ?? selected;
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  const select = (b: StripBlock) => {
    setPicked(b.id);
    const st = view.strips.find((x) => x.key === b.strip)!;
    setStops((o) => ({ ...o, [b.strip]: st.blocks.indexOf(b) }));
  };

  const onKey = (blocks: StripBlock[], i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const to = stripKeyTarget(e.key, i, blocks.length);
    if (to === null) return;
    e.preventDefault();
    const b = blocks[to]!;
    select(b);
    buttons.current.get(b.id)?.focus();
  };
  const onEnter = (b: StripBlock) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHovered(b.id);
  };
  const onLeave = (b: StripBlock) => () => setHovered((h) => (h === b.id ? null : h));

  const fontPx = phone ? 11 : 12;
  const years = width === null ? [] : visibleYears(view.years, width, phone);
  const pct = (x: number) => `${(x * 100).toFixed(4)}%`;

  return (
    <section className="card-outer strip-card" aria-labelledby="strip-title" data-strip="">
      <h3 id="strip-title" className="type-label sub-heading">
        {s.title}
      </h3>

      <div className="strip-rows mt-4">
        <div className="strip-row strip-axis-row" aria-hidden="true">
          <span className="strip-name-spacer" />
          <div className="strip-axis">
            <span className="strip-today-label">{s.today}</span>
            {years.map((y) => (
              <span key={y.year} className="strip-year" style={{ left: pct(y.at) }} data-year={y.year}>
                {y.year}
              </span>
            ))}
          </div>
        </div>

        {view.strips.map((st, si) => {
          const stop = Math.min(stops[st.key] ?? (selected?.strip === st.key ? st.blocks.indexOf(selected) : 0), st.blocks.length - 1);
          const nameId = `strip-name-${st.key}`;
          return (
            <div key={st.key} className="strip-row" data-strip-row={st.key}>
              <span id={nameId} className="strip-name">
                {st.name}
              </span>
              <div ref={si === 0 ? trackRef : undefined} className="strip-track" role="group" aria-labelledby={nameId}>
                <span className="strip-today" aria-hidden="true" />
                {st.blocks.map((b, i) => {
                  const on = shown?.id === b.id;
                  const isPicked = selected?.id === b.id;
                  const fits = width !== null && nameFits(b.short, b.width * width, fontPx);
                  return (
                    <button
                      key={b.id}
                      ref={(el) => {
                        if (el) buttons.current.set(b.id, el);
                        else buttons.current.delete(b.id);
                      }}
                      type="button"
                      className={on ? "strip-block strip-block-on" : "strip-block"}
                      data-block={b.id}
                      data-sign={b.short}
                      aria-label={b.label}
                      aria-pressed={isPicked}
                      tabIndex={i === stop ? 0 : -1}
                      style={{ left: `min(${pct(b.left)}, calc(100% - 8px))`, width: `max(${pct(b.width)}, 8px)`, zIndex: on ? 40 : st.blocks.length - i }}
                      onClick={() => select(b)}
                      onKeyDown={onKey(st.blocks, i)}
                      onFocus={() => setStops((o) => (o[st.key] === i ? o : { ...o, [st.key]: i }))}
                      onPointerEnter={onEnter(b)}
                      onPointerLeave={onLeave(b)}
                    >
                      {b.shade > 0 && <span className="strip-shade" aria-hidden="true" style={{ width: pct(b.shade) }} data-shade="" />}
                      {fits && (
                        <span className="strip-block-name" aria-hidden="true">
                          {b.short}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {shown && (
        <div className="strip-detail mt-4" aria-live="polite" data-detail={shown.id}>
          <p className="strip-detail-title">{shown.detail.title}</p>
          <p className="mt-1 text-[14px] leading-[22px]">{shown.detail.dates}</p>
          <p className="mt-0.5 text-[13px] leading-5 text-muted">{shown.detail.moon}</p>
          {shown.detail.card && (
            <p className="mt-2 text-[14px] leading-[22px]">
              <button
                type="button"
                className="house-card-link text-left"
                data-card-link={shown.detail.card.planet}
                onClick={(e) => {
                  const el = e.currentTarget;
                  host?.openTransit({ planet: shown.detail.card!.planet, source: () => rectOf(el), focusBack: () => el });
                }}
              >
                {shown.detail.card.label}
              </button>
            </p>
          )}
        </div>
      )}

      <p className="strip-hint mt-3">
        <span className="strip-swatch" aria-hidden="true" />
        <span className="chart-hint-tap">{s.hintTap}</span>
        <span className="chart-hint-click">{s.hintClick}</span>
      </p>

      <div className="sr-only" data-strip-lines="">
        <h4>{ctx.t.chartPage.transits.allTitle}</h4>
        {view.strips.map((st) => (
          <ol key={st.key} aria-label={st.name}>
            {st.lines.length === 0 ? <li>{ctx.t.lists.transits.noSignChanges}</li> : st.lines.map((l) => <li key={l}>{l}</li>)}
          </ol>
        ))}
      </div>
    </section>
  );
}
