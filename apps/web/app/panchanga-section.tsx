"use client";

// "Panchanga" on the chart page (steps 0.9.2 + 0.9.3, D-201, D-202, design spec §6.11, FR-PAN-01): the
// five parts of the Hindu calendar day at birth and, since 0.9.3.1 (D-205), the lunar month and year, each
// with its value in plain words and an "i" saying what the part is (no readings, no lucky / unlucky
// labels). After Life areas, before Sade Sati.
// - From 40rem (640 px, D-205, replaces D-203): six tiles in a 3 × 2 grid (fact-tile style, equal heights);
//   without the sixth (month and year null, Jan 1800) the five keep 3 + 2.
// - Phones: one card with six (or five) rows; the one-liner is hidden.
// One list, laid out by CSS alone. Each tile reads as one item for screen readers; the "i" is its own
// button after that text. View model: lib/panchanga-view.ts. State F (§6.12) when there is no Panchanga.

import { panchangaView } from "@/lib/panchanga-view";
import type { ListContext } from "@/lib/list-context";
import { InfoPopup } from "@/components/info-popup";
import { Notice } from "@/components/notice";
import { ChartSection } from "./list-bits";
import { useTimeFormat } from "@/components/time-format-store";

/** The "i" panel opens leftwards from the right-hand tiles: the third column of 3 × 2, the second of the 3 + 2 row. */
export const infoAlign = (index: number, count: number): "start" | "end" => (index % 3 === 2 || (count === 5 && index === 4) ? "end" : "start");

export function PanchangaSection({ ctx, birthDate }: { ctx: ListContext; /** "YYYY-MM-DD" as entered */ birthDate?: string }) {
  const w = ctx.t.chartPage.panchanga;
  const view = panchangaView(ctx.result, ctx.t, birthDate, useTimeFormat());
  return (
    <ChartSection id="panchanga" eyebrow={w.eyebrow} heading={w.heading} intro={<span className="panchanga-intro">{w.oneLiner}</span>}>
      {view.kind === "missing" ? (
        <Notice className="mt-6">
          <p data-panchanga="missing">{view.text}</p>
        </Notice>
      ) : (
        <>
          <ul className="panchanga-tiles mt-6" data-panchanga="tiles">
            {view.tiles.map((tile, i) => (
              <li key={tile.part} className="panchanga-tile" data-part={tile.part}>
                <span className="sr-only">{tile.spoken}</span>
                <p className="panchanga-label text-[12px] leading-4 font-semibold tracking-[0.06em] text-muted uppercase" aria-hidden="true">
                  {tile.label}
                </p>
                <p className="panchanga-value font-display" aria-hidden="true">
                  {tile.value}
                </p>
                <p className="panchanga-line text-[13px] leading-5 text-muted" aria-hidden="true">
                  {tile.line}
                </p>
                {tile.extra && (
                  <p className="panchanga-extra text-[13px] leading-5" aria-hidden="true">
                    {tile.extra}
                  </p>
                )}
                <div className="panchanga-info">
                  <InfoPopup label={tile.info.label} title={tile.info.title} body={tile.info.body} more={tile.info.more} align={infoAlign(i, view.tiles.length)} />
                </div>
              </li>
            ))}
          </ul>
          {view.sunrise && (
            <p className="panchanga-sunrise mt-3 text-[13px] leading-5 text-muted" data-panchanga="sunrise">
              {view.sunrise}
            </p>
          )}
        </>
      )}
    </ChartSection>
  );
}
