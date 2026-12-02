"use client";

// "Transits" on the chart page (step 0.5.1, design spec §6.8; from the 0.3.7 card, D-113, D-115, FR-TR-01/03):
// "Where the planets are today". Today's table (Planet · Sign · From Moon · From Lagna, with ordinals;
// "(R)" after a retrograde planet's sign, never on Rahu or Ketu) beside (desktop) or above (phones) the
// "Next sign changes" card (the next three days with a sign change), then, since 0.6.3.2 (D-191), "The
// next 10 years" across the full width: three sign strips with a detail box (sign-strip.tsx), which
// replaced the "All sign changes, next 10 years" opener and its Saturn · Jupiter · Rahu/Ketu switch; the
// merged lines stay for screen readers. Sade Sati has its own section (sade-sati-section.tsx).
// Since 0.6.3.1 (spec §6.8, D-186 Q2) every row of "Planets today" opens that planet's transit card
// through the card host: the planet name is a real button (keyboard, screen readers), the whole row is the
// pointer / touch target (hover motion 2, a chevron at the end).

import type { MouseEvent } from "react";
import { fill } from "@/lib/chart-format";
import { houseOrdinal, nextSignChanges } from "@/lib/chart-sections";
import type { GrahaCode, ListContext } from "@/lib/list-context";
import { positionRows } from "@/lib/transit-view";
import { rectOf, useCardHost } from "./card-host";
import { ChartSection, Sep } from "./list-bits";
import { SignStrip } from "./sign-strip";

export function TransitList({ ctx }: { ctx: ListContext }) {
  const tr = ctx.t.chartPage.transits;
  const c = ctx.t.lists.transits.columns;
  const caption = fill(ctx.t.lists.transits.positionsCaption, { date: ctx.date(ctx.result.transits.asOf) });
  const next = nextSignChanges(ctx);
  const host = useCardHost();
  const open = (planet: GrahaCode, el: HTMLElement) => host?.openTransit({ planet, source: () => rectOf(el), focusBack: () => el });
  /** A click anywhere on the row opens the card, as its name button would (pointer and touch). */
  const rowClick = (planet: GrahaCode) => (e: MouseEvent<HTMLTableRowElement>) => {
    const button = e.currentTarget.querySelector<HTMLButtonElement>("button.transit-name");
    if (!button || button.contains(e.target as Node)) return;
    open(planet, button);
  };

  return (
    <ChartSection id="transits" eyebrow={tr.eyebrow} heading={tr.heading} intro={tr.oneLiner}>
      <div className="transit-grid mt-6">
        <div className="card-outer p-4 lg:p-6">
          <h3 id="transit-positions-title" className="sr-only">
            {ctx.t.lists.transits.positionsTitle}
          </h3>
          <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-labelledby="transit-positions-title">
            <table className="data-table w-full border-collapse text-left">
              <caption className="sr-only">{caption}</caption>
              <thead>
                <tr>
                  <th scope="col">{c.planet}</th>
                  <th scope="col">{c.sign}</th>
                  <th scope="col">{tr.fromMoon}</th>
                  <th scope="col">{tr.fromLagna}</th>
                  <td aria-hidden="true" className="transit-chevron-cell" />
                </tr>
              </thead>
              <tbody>
                {positionRows(ctx).map((r) => (
                  <tr key={r.code} className="transit-row" data-planet={r.code} onClick={rowClick(r.code)}>
                    <th scope="row">
                      <button
                        type="button"
                        className="transit-name"
                        aria-label={fill(ctx.t.transitCard.rowLabel, { planet: r.name, sign: r.sign })}
                        onClick={(e) => open(r.code, e.currentTarget)}
                      >
                        {r.name}
                      </button>
                    </th>
                    <td>
                      {r.sign}
                      {r.retrograde === ctx.t.chart.retrograde && (
                        <>
                          {" "}
                          <abbr title={ctx.t.chart.retrogradeLabel} className="no-underline">
                            {ctx.t.chart.southChart.retrogradeMark}
                          </abbr>
                        </>
                      )}
                    </td>
                    <td className="tabular-nums">{houseOrdinal(Number(r.fromMoon), ctx)}</td>
                    <td className="tabular-nums">{houseOrdinal(Number(r.fromLagna), ctx)}</td>
                    <td aria-hidden="true" className="transit-chevron-cell">
                      <span className="transit-chevron">›</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[13px] leading-5 text-muted">{caption}</p>
        </div>

        <div className="card-outer p-4 lg:p-6">
          <h3 className="type-label sub-heading">{tr.nextTitle}</h3>
          {next.length === 0 ? (
            <p className="mt-3 text-[15px]">{ctx.t.lists.transits.signChangesSummary}</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {next.map((n) => (
                <li key={n.key} className="dated-row">
                  <span className="dated-row-date">{n.date}</span>
                  <Sep />
                  <span>{n.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <SignStrip ctx={ctx} />
      </div>
    </ChartSection>
  );
}
