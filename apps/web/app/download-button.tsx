"use client";

// "Share" (called "Download" before 0.8.7a) in the birth details bar and its pop-up (step 0.8.4.1, design
// spec §3.11, §13.1, §13.2, FR-DL-01 to FR-DL-05, D-259 to D-262; Share since 0.8.7a, §13.6, FR-DL-08 to
// FR-DL-10, D-284: the title "Share", the link part on top (app/share-link-part.tsx), and on phones "Share
// image" / "Share PDF" beside the downloads, handing the made file to the device's share sheet). One quiet button on every screen size, after "Edit details"
// (or "Make your own chart" on the sample), shown once the chart result is ready. It opens the pop-up in
// the birth-form pop-up frame (app/card-frame.tsx with .card-float: the page dims, phones a bottom sheet
// with a grab handle, from 1024 px floating in the middle of the window, 560 px wide; ✕, Esc and an outside
// click close it; focus stays inside and returns to the button).
// "Chart image" (0.8.4.1): "Download image" makes the PNG in the browser (lib/chart-image.ts +
// components/chart-image-maker.ts) from the result already on the page, with the chart format and the
// second chart currently shown, and hands it to the browser as a normal download.
// "PDF report" (0.8.4.2, spec §13.2, D-259 to D-261, D-266; 0.8.7b, §13.7, D-286: the "Include readings"
// switch above the rows and the eighth row, "Divisional charts"): the rows and their chips (rules in
// lib/pdf/choices.ts), the exact page count and "Download PDF" in a footer fixed at the bottom of the
// pop-up. The PDF code, pdfkit and the fonts load only when this part is first shown
// (components/pdf-maker.ts, a dynamic import); the count runs the same layout as the PDF.
// Nothing is sent anywhere and nothing is stored: the ticks live only while the pop-up is open (reopening
// starts from the defaults); the theme and the chart choices are untouched.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ChartResponse } from "@jathag/api";
import { buttonClass } from "@/components/button";
import { makeChartImage, saveBlob } from "@/components/chart-image-maker";
import { useChartStyle } from "@/components/chart-style-store";
import { CloseIcon, ErrorIcon } from "@/components/icons";
import { useShownSecond } from "@/components/second-chart-store";
import { chartImageModel, chartImageOps, imageCardLine, secondChartShortName } from "@/lib/chart-image";
import { chartNumber, vargaName, type SecondKind } from "@/lib/drawn-chart";
import type { ChartOwner } from "@/lib/chart-page";
import type { Messages } from "@/lib/i18n";
import {
  ALL_HOUSES,
  ariaChecked,
  boxState,
  CHART_GROUPS,
  chartCount,
  initialChoices,
  lockedChart,
  setReadings,
  toggleChart,
  mahaChips,
  PDF_ROWS,
  pagesText,
  pressBox,
  sadeSatiDetail,
  selectAllOrClear,
  toggleChip,
  type ChipRow,
  type PdfChoices,
  type PdfRow,
} from "@/lib/pdf/choices";
import type { BirthInputs } from "@/lib/profiles";
import { fill } from "@/lib/chart-format";
import { CardFrame } from "./card-frame";
import { rectOf } from "./card-host";
import { usePopup } from "./profiles/new-chart";
import { ShareLinkPart } from "./share-link-part";
import { useTimeFormat } from "@/components/time-format-store";
import { browserFileShare, browserShareEnv, isActivationRefusal, isCancelledShare, shareMode, type FileShare, type ShareMode } from "@/lib/share-ability";

/** Hands a made file to the device's share sheet. "cancelled" is not an error. */
async function shareFile(file: File): Promise<"shared" | "cancelled" | "retry" | "failed"> {
  try {
    await navigator.share({ files: [file] });
    return "shared";
  } catch (err) {
    if (isCancelledShare(err)) return "cancelled";
    // Too long since the tap (the file took a while): the file is kept and the next tap shares it at once.
    if (isActivationRefusal(err)) return "retry";
    return "failed";
  }
}

export interface DownloadProps {
  result: ChartResponse;
  birth: BirthInputs;
  owner: ChartOwner;
  t: Messages;
}

export function DownloadButton({ className, ...props }: DownloadProps & { className?: string }) {
  const popup = usePopup();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const d = props.t.chartPage.download;
  return (
    <>
      <button ref={buttonRef} type="button" aria-haspopup="dialog" className={buttonClass("quiet", false, className)} onClick={popup.open} data-download-button="">
        {d.button}
      </button>
      {popup.state && (
        <DownloadPopup
          {...props}
          top={popup.state.top}
          closing={popup.state.closing}
          buttonRef={buttonRef}
          onClose={popup.close}
          onClosed={popup.closed}
        />
      )}
    </>
  );
}

export function DownloadPopup({
  result,
  birth,
  owner,
  t,
  top,
  closing,
  buttonRef,
  onClose,
  onClosed,
}: DownloadProps & {
  top: number;
  closing: boolean;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  const imageId = useId();
  const d = t.chartPage.download;
  const style = useChartStyle();
  // How times are printed in the image and the PDF (0.9.7a2.2, FR-SET-05).
  const timeFormat = useTimeFormat();
  // The second chart shown in the Birth chart section right now (Navamsa unless another was picked).
  const second = useShownSecond();
  const [making, setMaking] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  // What this device offers (read once when the pop-up opens; lib/share-ability.ts).
  const [mode] = useState<ShareMode>(() => shareMode(browserShareEnv()));
  const [files] = useState<FileShare>(() => (mode === "phone" ? browserFileShare() : { image: false, pdf: false }));
  // A file made for "Share image" / "Share PDF" that the share sheet refused (tap too long ago), shared at
  // once on the next tap; dropped when the choices change.
  const madeImage = useRef<File | null>(null);
  const madePdf = useRef<{ input: unknown; file: File } | null>(null);

  async function downloadImage() {
    if (busy.current) return;
    busy.current = true;
    setMaking(true);
    setFailed(false);
    try {
      const model = chartImageModel({ result, birth, owner, second, style, t, timeFormat });
      const blob = await makeChartImage((measure) => chartImageOps(model, measure));
      saveBlob(blob, model.fileName);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setMaking(false);
    }
  }

  async function shareImage() {
    if (busy.current) return;
    busy.current = true;
    setMaking(true);
    setFailed(false);
    try {
      let file = madeImage.current;
      if (!file) {
        const model = chartImageModel({ result, birth, owner, second, style, t, timeFormat });
        const blob = await makeChartImage((measure) => chartImageOps(model, measure));
        file = new File([blob], model.fileName, { type: "image/png" });
      }
      const outcome = await shareFile(file);
      madeImage.current = outcome === "retry" ? file : null;
      if (outcome === "failed") setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setMaking(false);
    }
  }

  // ---- The PDF part (0.8.4.2)
  const p = d.pdf;
  const [choices, setChoices] = useState<PdfChoices>(() => initialChoices(result));
  const [open, setOpen] = useState<Record<ChipRow, boolean>>({ houses: false, dashas: false, charts: false });
  const [makingPdf, setMakingPdf] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const busyPdf = useRef(false);
  const engineInput = useMemo(
    () => ({ result, birth, owner, second, style, t, choices, timeFormat }),
    [result, birth, owner, second, style, t, choices, timeFormat],
  );
  // The exact count, from the same layout as the PDF; chip taps are debounced (150 ms). The first count
  // also loads the PDF code, pdfkit, the fonts and the readings (from this site only). A count belongs to
  // the choices it was made for: while the latest choices have none yet, the line reads "Counting pages…".
  const [counted, setCounted] = useState<{ input: typeof engineInput; n: number | null } | null>(null);
  const current = counted?.input === engineInput ? counted : null;
  const count = current?.n ?? null;
  const countFailed = current !== null && current.n === null;
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      import("@/components/pdf-maker")
        .then((m) => m.countPages(engineInput))
        .then(
          (n) => live && setCounted({ input: engineInput, n }),
          () => live && setCounted({ input: engineInput, n: null }),
        );
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [engineInput]);

  async function downloadPdf() {
    if (busyPdf.current) return;
    busyPdf.current = true;
    setMakingPdf(true);
    setPdfFailed(false);
    try {
      // Let "Making the PDF…" show before the work starts (it runs on this thread).
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      const { makePdf } = await import("@/components/pdf-maker");
      const made = await makePdf(engineInput);
      saveBlob(made.blob, made.fileName);
    } catch {
      setPdfFailed(true);
    } finally {
      busyPdf.current = false;
      setMakingPdf(false);
    }
  }

  async function sharePdf() {
    if (busyPdf.current) return;
    busyPdf.current = true;
    setMakingPdf(true);
    setPdfFailed(false);
    try {
      let file = madePdf.current?.input === engineInput ? madePdf.current.file : null;
      if (!file) {
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
        const { makePdf } = await import("@/components/pdf-maker");
        const made = await makePdf(engineInput);
        file = new File([made.blob], made.fileName, { type: "application/pdf" });
      }
      const outcome = await shareFile(file);
      madePdf.current = outcome === "retry" ? { input: engineInput, file } : null;
      if (outcome === "failed") setPdfFailed(true);
    } catch {
      setPdfFailed(true);
    } finally {
      busyPdf.current = false;
      setMakingPdf(false);
    }
  }

  const frame = (
    <CardFrame
      className="house-card guide-card download-card card-float"
      labelledBy={titleId}
      top={top}
      closing={closing}
      fit
      source={() => rectOf(buttonRef.current)}
      onRequestClose={onClose}
      onClosed={() => {
        onClosed();
        requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));
      }}
      data={{ "data-download": "" }}
    >
      <div className="download-top">
        <span className="sheet-handle" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-display text-[24px] leading-[30px]">
            {d.heading}
          </h2>
          <button type="button" className="icon-button download-close" aria-label={t.profiles.newChartDialog.close} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <p className="text-[13px] leading-[18px] text-muted">{d.note}</p>
      </div>
      <div className="house-card-scroll download-body relative">
        <ShareLinkPart birth={birth} sample={owner.kind === "sample"} name={owner.kind === "named" ? owner.name : null} mode={mode} dashaYear={result.settings.dashaYear} t={t} />
        <section aria-labelledby={imageId} className="download-part">
          <div className="flex items-center gap-[14px]">
            <span className="download-thumb" aria-hidden="true">
              <span />
              <span />
            </span>
            <div className="min-w-0">
              <h3 id={imageId} className="text-[15px] leading-5 font-semibold">
                {d.imageTitle}
              </h3>
              <p className="mt-0.5 text-[13px] leading-[18px] text-muted">{imageCardLine(second, t)}</p>
            </div>
          </div>
          <div className={files.image ? "share-pair" : undefined}>
            {files.image && (
              <button type="button" className={buttonClass("primary", false, "share-file-button")} disabled={making} aria-busy={making || undefined} onClick={() => void shareImage()} data-share="image">
                {making ? d.making : t.chartPage.share.shareImage}
              </button>
            )}
            <button type="button" className="btn download-image-button" disabled={making} aria-busy={making || undefined} onClick={() => void downloadImage()}>
              {making && !files.image ? d.making : d.imageButton}
            </button>
          </div>
          <div role="alert">
            {failed && (
              <p className="field-error">
                <ErrorIcon />
                <span>{d.failed}</span>
              </p>
            )}
          </div>
        </section>
        <PdfPart result={result} t={t} second={second} choices={choices} setChoices={setChoices} open={open} setOpen={setOpen} />
      </div>
      <div className="download-foot">
        <p className="download-pages" aria-live="polite" data-pages="">
          {count === null ? (countFailed ? "" : p.counting) : pagesText(count, t)}
        </p>
        {files.pdf ? (
          <div className="share-pair">
            <button type="button" className={buttonClass("primary", false, "download-pdf-button")} disabled={makingPdf} aria-busy={makingPdf || undefined} onClick={() => void sharePdf()} data-share="pdf">
              {makingPdf ? p.making : t.chartPage.share.sharePdf}
            </button>
            <button type="button" className={buttonClass("quiet", false, "download-pdf-button")} disabled={makingPdf} onClick={() => void downloadPdf()}>
              {p.button}
            </button>
          </div>
        ) : (
          <button type="button" className={buttonClass("primary", false, "download-pdf-button")} disabled={makingPdf} aria-busy={makingPdf || undefined} onClick={() => void downloadPdf()}>
            {makingPdf ? p.making : p.button}
          </button>
        )}
        <div role="alert">
          {(pdfFailed || countFailed) && (
            <p className="field-error">
              <ErrorIcon />
              <span>{p.failed}</span>
            </p>
          )}
        </div>
      </div>
    </CardFrame>
  );
  return typeof document === "undefined" ? frame : createPortal(frame, document.body);
}

// ---------------------------------------------------------------- the PDF part's rows and chips

function CheckMark({ state }: { state: "none" | "some" | "all" }) {
  return (
    <span className="download-check" data-state={state} aria-hidden="true">
      {state === "all" && (
        <svg width="14" height="14" viewBox="0 0 14 14">
          <path d="M2.5 7.2l3 3 6-6.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {state === "some" && <span className="download-dash" />}
    </span>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="download-clock">
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M7 3.8v3.6l2.2 1.4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="download-chevron">
      <path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** "Include readings" (spec §13.7): a card with the label, the line for its state and a switch. */
function ReadingsSwitch({ on, onChange, t }: { on: boolean; onChange: (on: boolean) => void; t: Messages }) {
  const r = t.chartPage.download.pdf.readings;
  const labelId = useId();
  const lineId = useId();
  return (
    <div className="download-readings" data-on={on}>
      <div className="min-w-0">
        <p id={labelId} className="text-[15px] leading-5 font-semibold">
          {r.title}
        </p>
        <p id={lineId} className="mt-0.5 text-[13px] leading-[18px] text-muted">
          {on ? r.on : r.off}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={labelId}
        aria-describedby={lineId}
        className="download-switch"
        onClick={() => onChange(!on)}
        data-readings-switch=""
      >
        <span className="download-switch-track" aria-hidden="true">
          <span className="download-switch-knob" />
        </span>
      </button>
    </div>
  );
}

export function PdfPart({
  result,
  t,
  second,
  choices,
  setChoices,
  open,
  setOpen,
}: {
  result: ChartResponse;
  t: Messages;
  /** The second chart shown on screen (printed on page 1, so locked among the chart chips). */
  second: SecondKind;
  choices: PdfChoices;
  setChoices: (update: (c: PdfChoices) => PdfChoices) => void;
  open: Record<ChipRow, boolean>;
  setOpen: (update: (o: Record<ChipRow, boolean>) => Record<ChipRow, boolean>) => void;
}) {
  const p = t.chartPage.download.pdf;
  const headingId = useId();
  const baseId = useId();
  const sade = useMemo(() => sadeSatiDetail(result, t), [result, t]);
  const chips = useMemo(() => mahaChips(result, t), [result, t]);
  const ords = t.chart.southChart.ordinals;

  const facts = !choices.readings;
  const locked = lockedChart(second);
  const detailOf = (row: PdfRow): string => {
    if (row === "sadeSati") return sade.text;
    if (row === "words" && facts) return p.rows.words.needsReadings;
    if (facts && (row === "houses" || row === "dashas" || row === "transits")) return p.rows[row].detailFacts;
    return p.rows[row].detail;
  };
  const chipCountLine = (row: ChipRow) => {
    if (row === "houses") return fill(p.housesCount, { n: choices.houses.length });
    if (row === "dashas") return fill(facts ? p.dashasCountFacts : p.dashasCount, { n: choices.dashas.length });
    const n = chartCount(choices, second);
    return locked ? fill(p.chartsCountLocked, { n, chart: secondChartShortName(locked, t.chart) }) : fill(p.chartsCount, { n });
  };
  const rowText = (row: PdfRow) => (
    <span className="download-row-text">
      <span className="download-row-title">{p.rows[row].title}</span>
      <span className="download-row-detail">
        {row === "sadeSati" && !sade.running && <ClockIcon />}
        {detailOf(row)}
      </span>
    </span>
  );

  return (
    <section aria-labelledby={headingId} className="download-pdf">
      <h3 id={headingId} className="sub-heading download-pdf-heading">
        {p.heading}
      </h3>
      <p className="text-[13px] leading-[18px] text-muted">{p.intro}</p>
      <ReadingsSwitch on={choices.readings} onChange={(on) => setChoices((c) => setReadings(c, on))} t={t} />
      <ul className="download-rows">
        {PDF_ROWS.map((row) => {
          const state = boxState(choices, row, second);
          if (row !== "houses" && row !== "dashas" && row !== "charts") {
            // A simple row: the whole row is the checkbox. "Your chart in words" is disabled with readings off
            // (its tick is kept and counts again when they are back on).
            const disabled = row === "words" && facts;
            return (
              <li key={row}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={ariaChecked(state)}
                  aria-disabled={disabled || undefined}
                  className="download-row download-row-simple"
                  data-state={state}
                  data-row={row}
                  data-disabled={disabled || undefined}
                  onClick={() => !disabled && setChoices((c) => pressBox(c, row, result, second))}
                >
                  <CheckMark state={state} />
                  {rowText(row)}
                </button>
              </li>
            );
          }
          const isOpen = open[row];
          const chipsId = `${baseId}-${row}`;
          const all = selectAllOrClear(choices, row, second);
          return (
            <li key={row} className="download-row" data-state={state} data-row={row}>
              <div className="download-row-top">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={ariaChecked(state)}
                  aria-label={p.rows[row].title}
                  className="download-box-button"
                  onClick={() => setChoices((c) => pressBox(c, row, result, second))}
                >
                  <CheckMark state={state} />
                </button>
                <button
                  type="button"
                  className="download-row-open"
                  aria-expanded={isOpen}
                  aria-controls={chipsId}
                  onClick={() => setOpen((o) => ({ ...o, [row]: !o[row] }))}
                >
                  {rowText(row)}
                  <Chevron />
                </button>
              </div>
              <div id={chipsId} className="download-chips-part" hidden={!isOpen}>
                <div className="download-chips-head">
                  <span className="text-[13px] leading-[18px] text-muted">{chipCountLine(row)}</span>
                  <button type="button" className="download-all" onClick={() => setChoices((c) => selectAllOrClear(c, row, second).next)}>
                    {p[all.label]}
                  </button>
                </div>
                {row === "charts" ? (
                  CHART_GROUPS.map((g) => (
                    <div key={g.id} className="download-chart-group">
                      <p className="download-chart-group-label">{g.id === "shodashavarga" ? t.chartPage.chart.titles.groupShodashavarga : t.chartPage.chart.titles.groupAdditional}</p>
                      <div className="download-chips download-chips-charts">
                        {g.kinds.map((k) => {
                          const code = fill(p.chartCode, { n: chartNumber(k) });
                          const isLocked = k === locked;
                          return (
                            <button
                              key={k}
                              type="button"
                              className="download-chip download-chip-chart"
                              aria-pressed={isLocked || choices.charts.includes(k)}
                              aria-disabled={isLocked || undefined}
                              data-locked={isLocked || undefined}
                              data-chart={k}
                              onClick={() => setChoices((c) => toggleChart(c, k, second))}
                            >
                              <span className="download-chip-name">{k === "d9" ? secondChartShortName("d9", t.chart) : vargaName(k, t.chart)}</span>
                              <span className="download-chip-sub">{isLocked ? fill(p.chartLocked, { code }) : code}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                <div className={row === "houses" ? "download-chips download-chips-4" : "download-chips download-chips-3"}>
                  {row === "houses"
                    ? ALL_HOUSES.map((h) => (
                        <button
                          key={h}
                          type="button"
                          className="download-chip"
                          aria-pressed={choices.houses.includes(h)}
                          onClick={() => setChoices((c) => toggleChip(c, "houses", h))}
                        >
                          {ords[h - 1]}
                        </button>
                      ))
                    : chips.map((c) => (
                        <button
                          key={c.index}
                          type="button"
                          className="download-chip download-chip-maha"
                          aria-pressed={choices.dashas.includes(c.index)}
                          onClick={() => setChoices((x) => toggleChip(x, "dashas", c.index))}
                        >
                          <span className="download-chip-name">{c.name}</span>
                          <span className="download-chip-sub">{c.sub}</span>
                        </button>
                      ))}
                </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
