"use client";

// "Life areas" on the chart page (design spec §6.6, the 0.6.3.3 bullet; D-186 item 9, D-194; Requirements
// §6.6 v1.24, FR-LA-01): one life area per house, in house order. Each tile / row is a card button with the
// house number in a circle and the area's heading; it opens that house's D1 card (growing from it, motion
// 6, through the card host). Active (a current Mahadasha, Antardasha or Pratyantardasha lord rules or sits
// in that house, D-104) = the circle filled `accent` + "ACTIVE NOW" under the heading; the tile's own fill
// and border never change (D-194).
// - From 48rem: all twelve as tiles (4 × 3 from 64rem; two columns in between, where four would be too
//   narrow for the headings).
// - Phones: "Active now · <n> of 12" (while collapsed, as the approved board), ONLY the active houses as slim rows, then "Show all 12 areas ▾"
//   (aria-expanded). Opening grows the hidden rows open in the gaps between the active ones (the "lid":
//   height via grid rows 0fr → 1fr, opacity, scaleY 0.7 → 1, about 340 ms ease-out; closing reverses it;
//   reduced motion: instant). Hidden rows are `inert` and aria-hidden while collapsed. Not remembered.
//   None active: "No house is active in your current periods." and the hint, no count line.
// The two layouts are separate lists switched by CSS alone (`display: none` also takes the other one out of
// the tab order and the accessibility tree). The one-liner is hidden on phones (B4 A).

import { useId, useState } from "react";
import { lifeAreaSummary, type LifeAreaTile } from "@/lib/chart-sections";
import type { ListContext } from "@/lib/list-context";
import { rectOf, useCardHost } from "./card-host";
import { ChartSection } from "./list-bits";

function Tile({ tile, activeWord, showActiveWord, onOpen }: { tile: LifeAreaTile; activeWord: string; showActiveWord: boolean; onOpen: (house: number, el: HTMLElement) => void }) {
  return (
    <button
      type="button"
      className={tile.active ? "life-area-tile life-area-on" : "life-area-tile"}
      aria-label={tile.label}
      data-area={tile.area}
      data-house={tile.house}
      onClick={(e) => onOpen(tile.house, e.currentTarget)}
    >
      <span className="life-area-number" aria-hidden="true">
        {tile.house}
      </span>
      <span className="life-area-text" aria-hidden="true">
        <span className="life-area-name">{tile.name}</span>
        {tile.active && showActiveWord && <span className="life-area-active">{activeWord}</span>}
      </span>
      <span className="life-area-chevron" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

/** `defaultExpanded` is for the render tests only (the page always opens collapsed: not remembered). */
export function LifeAreaList({ ctx, defaultExpanded = false }: { ctx: ListContext; defaultExpanded?: boolean }) {
  const l = ctx.t.chartPage.lifeAreas;
  const host = useCardHost();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const listId = useId();
  const summary = lifeAreaSummary(ctx);
  const open = (house: number, el: HTMLElement) =>
    host?.openHouse({ kind: "d1", house, origin: "area", source: () => rectOf(el), focusBack: () => el });

  return (
    <ChartSection id="life-areas" eyebrow={l.eyebrow} heading={l.heading} intro={<span className="life-area-intro">{l.oneLiner}</span>}>
      {/* From 48rem: every area as a tile. */}
      <ul className="life-area-grid mt-6" data-life-areas="grid">
        {summary.tiles.map((tile) => (
          <li key={tile.area}>
            <Tile tile={tile} activeWord={l.activeNow} showActiveWord onOpen={open} />
          </li>
        ))}
      </ul>

      {/* Phones: the active ones, then the opener. */}
      <div className="life-area-phone mt-5" data-life-areas="phone">
        {summary.countLine && !expanded && <p className="life-area-count">{summary.countLine}</p>}
        {summary.none && (
          <div className="life-area-none">
            <p className="text-[15px] leading-6">{summary.none}</p>
            <p className="mt-1 text-[13px] leading-5 text-muted">
              <span className="chart-hint-tap">{l.noneHintTap}</span>
              <span className="chart-hint-click">{l.noneHintClick}</span>
            </p>
          </div>
        )}
        <ul id={listId} className={expanded ? "life-area-rows life-area-rows-open" : "life-area-rows"} data-expanded={expanded ? "" : undefined}>
          {summary.tiles.map((tile) => {
            const shown = expanded || tile.active;
            return (
              <li key={tile.area} className={shown ? "life-area-lid life-area-lid-shown" : "life-area-lid"} inert={!shown} aria-hidden={shown ? undefined : true}>
                <div className="life-area-lid-inner">
                  <Tile tile={tile} activeWord={l.activeNow} showActiveWord={expanded} onOpen={open} />
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" className="life-area-toggle" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded((x) => !x)}>
          {expanded ? l.showActive : l.showAll}
          <span aria-hidden="true">{expanded ? " ▴" : " ▾"}</span>
        </button>
      </div>
    </ChartSection>
  );
}
