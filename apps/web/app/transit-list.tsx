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
// Phones (step 0.7.5.1, spec §6.13): "Planets today" lists the four slow planets first (Saturn, Jupiter,
// Rahu, Ketu); "Show all 9 planets" adds the Sun, Moon, Mars, Mercury and Venus below them and then reads
// "Show the slow planets only". "Next sign changes · 3" and "The next 10 years" are closed openers
// (spec §3.9, aria-expanded). Nothing remembered; tablets and desktop unchanged (everything open, usual
// order). The order needs the phone check (components/use-phone.ts); the hiding is CSS (`max-sm:hidden`).
// From 0.7.5.3.2 (D-250 item 4, D-253): below this layout, in the 720 px column, "The slow planets, from
// your Moon": the Saturn, Jupiter, Rahu and Ketu one-liners (app/section-readings.tsx), on every screen
// size and whether or not the phone table is folded.

import { useId, useState, type MouseEvent, type ReactNode } from "react";
import { fill } from "@/lib/chart-format";
import { houseOrdinal, nextSignChanges } from "@/lib/chart-sections";
import { nextChangesLabel, SLOW_PLANETS, slowFirst } from "@/lib/declutter";
import type { GrahaCode, ListContext } from "@/lib/list-context";
import { positionRows } from "@/lib/transit-view";
import { rectOf, useCardHost } from "./card-host";
import { usePhone } from "@/components/use-phone";
import { ChartSection, Chevron, Sep } from "./list-bits";
import { SignStrip } from "./sign-strip";
import { SlowTransitReadings } from "./section-readings";

/**
 * Phones: a closed opener (spec §3.9) for a block of the Transits section; its content follows it and
 * is hidden there until opened. From 640 px the button is not shown and the content always is. The
 * wrapper is `display: contents`, so the blocks stay items of the section's grid as before.
 */
function PhoneOpener({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" className="phone-opener sm:hidden" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} data-fold-button={name}>
        <span>{label}</span>
        <Chevron open={open} />
      </button>
      <div id={id} className={open ? "contents" : "contents max-sm:hidden"} data-fold={open ? "open" : "folded"}>
        {children}
      </div>
    </>
  );
}

/** `phone` and `defaultAll` are for the render tests only (the page measures the screen; always folded). */
export function TransitList({ ctx, phone: phoneOverride, defaultAll = false }: { ctx: ListContext; phone?: boolean; defaultAll?: boolean }) {
  const measuredPhone = usePhone();
  const phone = phoneOverride ?? measuredPhone;
  const [all, setAll] = useState(defaultAll);
  const bodyId = useId();
  const rows = phone ? slowFirst(positionRows(ctx)) : positionRows(ctx);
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
    <ChartSection id="transits" eyebrow={tr.eyebrow} heading={tr.heading} intro={tr.oneLiner} infoLabel={ctx.t.chartPage.aboutSection}>
      <div className="transit-grid mt-6">
        <div className="card-outer p-4 lg:p-6">
          <h3 id="transit-positions-title" className="sr-only">
            {ctx.t.lists.transits.positionsTitle}
          </h3>
          <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-labelledby="transit-positions-title">
            <table className="data-table transit-table w-full border-collapse text-left">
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
              <tbody id={bodyId}>
                {rows.map((r) => (
                  <tr
                    key={r.code}
                    className={all || SLOW_PLANETS.includes(r.code) ? "transit-row" : "transit-row max-sm:hidden"}
                    data-planet={r.code}
                    onClick={rowClick(r.code)}
                  >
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
          <button type="button" className="fold-button fold-button-in-card sm:hidden" aria-expanded={all} aria-controls={bodyId} onClick={() => setAll((a) => !a)} data-fold-button="transits">
            {all ? tr.showSlow : tr.showAll}
          </button>
          <p className="mt-3 text-[13px] leading-5 text-muted">{caption}</p>
        </div>

        <PhoneOpener label={nextChangesLabel(next.length, tr)} name="next-changes">
          <div className="card-outer p-4 lg:p-6">
            <h3 className="type-label sub-heading max-sm:hidden">{tr.nextTitle}</h3>
            {next.length === 0 ? (
              <p className="mt-3 text-[15px] max-sm:mt-0">{ctx.t.lists.transits.signChangesSummary}</p>
            ) : (
              <ul className="mt-3 space-y-3 max-sm:mt-0">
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
        </PhoneOpener>

        <PhoneOpener label={tr.strip.title} name="next-years">
          <SignStrip ctx={ctx} titleOnPhones={false} />
        </PhoneOpener>
      </div>

      <SlowTransitReadings result={ctx.result} t={ctx.t} />
    </ChartSection>
  );
}
