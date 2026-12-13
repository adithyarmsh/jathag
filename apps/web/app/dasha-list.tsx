"use client";

// "Dasha periods" on the chart page (step 0.6.2, design spec §6.5, D-159, D-161, D-179; FR-TM-01): "Your life
// in nine chapters". Nine full-width row buttons, one per Mahadasha in order: "<Planet> Mahadasha · <n>
// years", the full dates on the clock at birth (D-098), the person's ages, and the status (Done / Now /
// Next / Later) on the right; desktop one line, phones two. The first row keeps its true start and says
// "began before birth" (D-113). Done rows are `muted`; the current row is gold (accent-soft, accent border)
// and the only one with a progress bar and the time left. Every row opens its period card (spec §9) through
// the card host, growing from the row; the address never changes. No comparison bars, no in-place
// Antardasha grid any more (the Antardashas are in the card). The view is lib/period-view.ts's.
// Folded on every screen size since 0.9.7a.1 (D-300, spec §6.5; phones only before, 0.7.5.1): phones show
// the current Mahadasha and the next two, tablets and desktop the latest finished one and the three after it
// (rules in lib/declutter.ts `foldedDashaRows`). Each row says whether it is shown at each size
// (`data-fold-phone` / `data-fold-wide`), and CSS hides the rest while the list is folded. One full-width
// "Show all 9 periods (2 done, 5 later)" button (aria-expanded) at every size, its counts those of the rows
// hidden at that size (two labels, one per size), opens all nine in their usual order and then reads
// "Show fewer". Not remembered.

import { useId, useState } from "react";
import { fill } from "@/lib/chart-format";
import { dashaFoldLabel, foldedDashaRows } from "@/lib/declutter";
import { mahaRows } from "@/lib/period-view";
import type { ListContext } from "@/lib/list-context";
import { rectOf, useCardHost } from "./card-host";
import { ChartSection } from "./list-bits";

/** `defaultOpen` is for the render tests only (the page always opens folded: not remembered). */
export function DashaList({ ctx, defaultOpen = false }: { ctx: ListContext; defaultOpen?: boolean }) {
  const d = ctx.t.chartPage.dashas;
  const host = useCardHost();
  const rows = mahaRows(ctx);
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  const statuses = rows.map((r) => r.status);
  const onPhone = new Set(foldedDashaRows(statuses, "phone"));
  const onWide = new Set(foldedDashaRows(statuses, "wide"));
  const fold = (shown: boolean) => (shown ? "shown" : "hidden");
  return (
    <ChartSection
      id="dashas"
      eyebrow={d.eyebrow}
      heading={d.heading}
      infoLabel={ctx.t.chartPage.aboutSection}
      intro={
        <>
          <span className="chart-hint-tap">{d.oneLinerTap}</span>
          <span className="chart-hint-click">{d.oneLinerClick}</span>
        </>
      }
    >
      <ol id={listId} aria-label={d.listLabel} className="maha-rows mt-6" data-folded={open ? undefined : ""}>
        {rows.map((r, i) => (
          <li key={r.key} data-fold-phone={fold(onPhone.has(i))} data-fold-wide={fold(onWide.has(i))}>
            <button
              type="button"
              className={`maha-row maha-row-${r.status}${r.status === "beforeBirth" ? " maha-row-done" : ""}`}
              aria-label={r.label}
              data-period={r.key}
              data-status={r.status}
              onClick={(e) => {
                const el = e.currentTarget;
                host?.openPeriod({ path: r.path, source: () => rectOf(el), focusBack: () => el });
              }}
            >
              <span className="maha-name">
                <span className="maha-title">{fill(ctx.t.periodCard.mahaTitle, { planet: r.lordName })}</span>
                <span className="maha-length"> · {r.length}</span>
              </span>
              <span className="maha-when tabular-nums">
                <span className="maha-dates">{r.range}</span>
                <span className="maha-ages">{r.ages}</span>
              </span>
              <span className="maha-status">{r.statusText}</span>
              {r.progress && (
                <span className="maha-progress tier tier-1">
                  <span className="bar bar-1" aria-hidden="true">
                    <span className="bar-fill" style={{ width: `${r.progress.fraction * 100}%` }} />
                  </span>
                  <span className="maha-progress-text tabular-nums">{r.progress.text}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="fold-button fold-all-sizes" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)} data-fold-button="dashas">
        {open ? (
          d.showFewer
        ) : (
          <>
            <span className="fold-phone">{dashaFoldLabel(statuses, d, "phone")}</span>
            <span className="fold-wide">{dashaFoldLabel(statuses, d, "wide")}</span>
          </>
        )}
      </button>
    </ChartSection>
  );
}
