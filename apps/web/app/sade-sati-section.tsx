"use client";

// "Sade Sati" on the chart page, its own section (step 0.5.1, design spec §6.7, D-125/D-130; cards since
// 0.6.3.1, D-186 Q1, D-187). The heading follows the status in calm words, never fear-based.
// - The status card is one button (hover motion 2) that opens the Sade Sati card of the period running now
//   ("None now": the next one): the phase and when it ends, the three-part bar (Rising / Peak / Setting,
//   widths by real duration, the current phase in accent) with a "Today" marker, the phase start dates,
//   and one sentence on any back-and-forth crossing; "Open this Sade Sati ›" on its right.
// - "Every Sade Sati, birth to 120 years: <n> periods": one row per period in the Dasha-row style (years,
//   length, dates, ages, Done / Now / Next / Later; the current row gold with the only bar), each opening
//   its Sade Sati card through the card host. The phases and Saturn's moves are in the card.
// Dates on the clock at birth. The view is lib/sade-sati-view.ts's (rows) and lib/chart-sections.ts's (status card).

import { fill } from "@/lib/chart-format";
import { sadeSatiCard } from "@/lib/chart-sections";
import type { ListContext } from "@/lib/list-context";
import { sadeSatiRows, statusCardTarget } from "@/lib/sade-sati-view";
import { sadeSatiYears } from "@/lib/period-sky";
import { sadeSatiStatus } from "@/lib/transit-view";
import { rectOf, useCardHost } from "./card-host";
import { ChartSection } from "./list-bits";

export function SadeSatiSection({ ctx }: { ctx: ListContext }) {
  const t = ctx.t.lists;
  const s = ctx.t.chartPage.sadeSati;
  const host = useCardHost();
  const card = sadeSatiCard(ctx);
  const status = sadeSatiStatus(ctx);
  const rows = sadeSatiRows(ctx);
  const target = statusCardTarget(ctx);
  const open = (index: number, el: HTMLElement) => host?.openSadeSati({ index, source: () => rectOf(el), focusBack: () => el });

  const body = (
    <>
      <span className="ss-status-top">
        <span className="ss-status-title">
          <span className="font-display text-[21px] leading-7 lg:text-[22px]">{card.title}</span>{" "}
          <span className="text-[15px] text-muted tabular-nums">{card.detail}</span>
        </span>
        {target !== null && (
          <span className="ss-status-open">
            {card.phase === "none" ? s.openNext : s.openThis} <span aria-hidden="true">›</span>
          </span>
        )}
      </span>
      {card.segments && (
        <span className="mt-5 block" aria-hidden="true">
          <span className="ss-bar-wrap block">
            <span className="ss-bar">
              {card.segments.map((seg) => (
                <span key={seg.phase} className={seg.current ? "ss-seg ss-seg-current" : "ss-seg"} style={{ flexGrow: seg.share }} />
              ))}
            </span>
            {card.today !== null && (
              <span className="ss-today" style={{ left: `${card.today * 100}%` }}>
                <span className="ss-today-label">{s.today}</span>
              </span>
            )}
          </span>
          <span className="ss-phases flex">
            {card.segments.map((seg) => (
              <span key={seg.phase} style={{ flexGrow: seg.share }} className={seg.current ? "font-semibold text-ink" : undefined}>
                {seg.label}
              </span>
            ))}
          </span>
        </span>
      )}
      {card.backAndForth && <span className="mt-4 block text-[14px] leading-[22px]">{card.backAndForth}</span>}
      <span className="mt-3 block text-[13px] leading-5 text-muted">{status.saturnText}</span>
    </>
  );

  const targetYears = target !== null ? sadeSatiYears(ctx.result.transits.sadeSati.periods[target]!, ctx) : "";
  return (
    <ChartSection id="sade-sati" eyebrow={s.eyebrow} heading={card.heading} intro={s.oneLiner}>
      {target === null ? (
        <div className="card-outer mt-6 p-4 lg:p-6">{body}</div>
      ) : (
        <button
          type="button"
          className={card.phase === "none" ? "ss-status mt-6" : "ss-status ss-status-current mt-6"}
          aria-label={fill(s.statusLabel, {
            title: card.title,
            detail: card.detail.replace(/\.$/, ""),
            open: card.phase === "none" ? s.openNext : s.openThis,
            years: targetYears,
          })}
          data-sade-sati={target}
          onClick={(e) => open(target, e.currentTarget)}
        >
          {body}
        </button>
      )}

      <h3 id="sade-sati-all-title" className="sub-heading ss-rows-title mt-8">
        {card.allTitle}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-[15px] text-muted">{t.sadeSati.none}</p>
      ) : (
        <>
          <p className="mt-3 text-[14px] leading-5 text-muted">
            <span className="chart-hint-tap">{s.rowsHintTap}</span>
            <span className="chart-hint-click">{s.rowsHintClick}</span>
          </p>
          <ol aria-labelledby="sade-sati-all-title" className="maha-rows mt-3">
            {rows.map((r) => (
              <li key={r.key}>
                <button
                  type="button"
                  className={`maha-row maha-row-${r.status}`}
                  aria-label={r.label}
                  data-sade-sati={r.index}
                  data-status={r.status}
                  onClick={(e) => open(r.index, e.currentTarget)}
                >
                  <span className="maha-name">
                    <span className="maha-title">{r.years}</span>
                    {r.length && <span className="maha-length"> · {r.length}</span>}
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
        </>
      )}
    </ChartSection>
  );
}
