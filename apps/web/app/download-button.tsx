"use client";

// "Download" in the birth details bar and the download pop-up (step 0.8.4.1, design spec §3.11, §13.1,
// §13.2, FR-DL-01 to FR-DL-05, D-259 to D-262). One quiet button on every screen size, after "Edit details"
// (or "Make your own chart" on the sample), shown once the chart result is ready. It opens the pop-up in
// the birth-form pop-up frame (app/card-frame.tsx with .card-float: the page dims, phones a bottom sheet
// with a grab handle, from 1024 px floating in the middle of the window, 560 px wide; ✕, Esc and an outside
// click close it; focus stays inside and returns to the button).
// This step has only the "Chart image" part (the PDF part comes in 0.8.4.2): "Download image" makes the
// PNG in the browser (lib/chart-image.ts + components/chart-image-maker.ts) from the result already on the
// page, with the chart format and the second chart currently shown, and hands it to the browser as a
// normal download. Nothing is sent anywhere and nothing is stored; the theme and the chart choices are
// untouched.

import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ChartResponse } from "@jathag/api";
import { buttonClass } from "@/components/button";
import { makeChartImage, saveBlob } from "@/components/chart-image-maker";
import { useChartStyle } from "@/components/chart-style-store";
import { CloseIcon, ErrorIcon } from "@/components/icons";
import { useShownSecond } from "@/components/second-chart-store";
import { chartImageModel, chartImageOps, imageCardLine } from "@/lib/chart-image";
import type { ChartOwner } from "@/lib/chart-page";
import type { Messages } from "@/lib/i18n";
import type { BirthInputs } from "@/lib/profiles";
import { CardFrame } from "./card-frame";
import { rectOf } from "./card-host";
import { usePopup } from "./profiles/new-chart";

export interface DownloadProps {
  result: ChartResponse;
  birth: BirthInputs;
  owner: ChartOwner;
  t: Messages;
}

export function DownloadButton(props: DownloadProps) {
  const popup = usePopup();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const d = props.t.chartPage.download;
  return (
    <>
      <button ref={buttonRef} type="button" aria-haspopup="dialog" className={buttonClass("quiet", false)} onClick={popup.open} data-download-button="">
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
  // The second chart shown in the Birth chart section right now (Navamsa unless another was picked).
  const second = useShownSecond();
  const [making, setMaking] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  async function downloadImage() {
    if (busy.current) return;
    busy.current = true;
    setMaking(true);
    setFailed(false);
    try {
      const model = chartImageModel({ result, birth, owner, second, style, t });
      const blob = await makeChartImage((measure) => chartImageOps(model, measure));
      saveBlob(blob, model.fileName);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setMaking(false);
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
          <button type="button" className="btn download-image-button" disabled={making} aria-busy={making || undefined} onClick={() => void downloadImage()}>
            {making ? d.making : d.imageButton}
          </button>
          <div role="alert">
            {failed && (
              <p className="field-error">
                <ErrorIcon />
                <span>{d.failed}</span>
              </p>
            )}
          </div>
        </section>
      </div>
    </CardFrame>
  );
  return typeof document === "undefined" ? frame : createPortal(frame, document.body);
}
