// The "Download" button and the download pop-up (step 0.8.4.1, design spec §3.11, §13.1, §13.2): a quiet
// button after "Edit details" / "Make your own chart", only once the result is ready; the pop-up in the
// birth-form pop-up frame (dims the page, ✕ / Esc / outside click close it, focus trapped and back on the
// button). Since 0.8.4.2 also the PDF part (its rules are tested in lib/pdf/choices.test.ts).
// Opening, closing and saving were also checked in the browser (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { DownloadButton, DownloadPopup } from "../app/download-button";
import { setShownSecond, shownSecond } from "../components/second-chart-store";
import { SAMPLE_BIRTH } from "./chart-page";
import { BIRTHS, responseOf } from "./pdf/test-env";
import type { SecondKind } from "./drawn-chart";

const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const result = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: "2026-11-30T12:00:00Z" },
);
const props = { result, birth: SAMPLE_BIRTH, owner: { kind: "sample" as const }, t: en };
const popup = (second: SecondKind = "d9") => {
  setShownSecond(second);
  return renderToStaticMarkup(
    createElement(DownloadPopup, { ...props, top: 60, closing: false, buttonRef: { current: null }, onClose: () => {}, onClosed: () => {} }),
  );
};

describe("the Download button", () => {
  it("one quiet button 'Share' (called 'Download' before 0.8.7a) that opens a dialog (same style and size as Edit details)", () => {
    const html = renderToStaticMarkup(createElement(DownloadButton, props));
    expect(html).toBe('<button type="button" aria-haspopup="dialog" class="btn btn-quiet" data-download-button="">Share</button>');
  });

  it("in the details bar after Edit details / Make your own chart, and in the sample's phone title block; only with a ready result", () => {
    const page = source("app/chart-page.tsx");
    // since 0.9.7b.2 the bar's buttons are detailButtons (also the phones' row on the Chart tab)
    const bar = page.slice(page.indexOf("const detailButtons = "), page.indexOf("  return (\n    <main"));
    expect(page).toContain('<div className="flex shrink-0 flex-wrap gap-2">{detailButtons(false)}</div>');
    expect(bar.indexOf("<DownloadButton")).toBeGreaterThan(bar.indexOf("<EditDetailsButton"));
    expect(bar.indexOf("<DownloadButton")).toBeGreaterThan(bar.indexOf("<NewChartButton"));
    expect(bar).toContain('{ready && owner && <DownloadButton result={ready} birth={shown.birth} owner={owner} t={t} className="details-btn" />}');
    const block = page.slice(page.indexOf('className="chart-title-block sm:hidden"'));
    expect(block.indexOf("<DownloadButton")).toBeGreaterThan(block.indexOf("<NewChartButton"));
    // the second chart shown comes from the Birth chart section (its state, starting on Navamsa), through
    // page memory only (components/second-chart-store.ts): never stored, never in the address
    expect(source("app/birth-chart-section.tsx")).toContain("useEffect(() => setShownSecond(second), [second]);");
    expect(source("app/download-button.tsx")).toContain("const second = useShownSecond();");
    expect(source("components/second-chart-store.ts").replace(/\/\/.*$/gm, "")).not.toMatch(/localStorage|sessionStorage|browserStore|history\.|location|cookie/);
  });
});

describe("the download pop-up", () => {
  it("the frame: a dialog labelled by its title, dimming the page, floating from 1024 px at 560 px, only as tall as its content", () => {
    const html = popup();
    const m = /role="dialog" aria-modal="true" aria-labelledby="([^"]+)"[^>]*class="house-card guide-card download-card card-float card-dim"[^>]*data-download=""/.exec(html);
    expect(m).not.toBeNull();
    expect(html).toContain(`<h2 id="${m![1]}" class="font-display text-[24px] leading-[30px]">Share</h2>`);
    expect(html).toContain('class="house-card-backdrop card-scrim"'); // the page dims (FR-UI-17)
    expect(html).toContain('<span class="sheet-handle" aria-hidden="true"></span>');
    const css = source("app/globals.css");
    expect(css).toMatch(/\.guide-card\.download-card \{\n    left: max\(24px, calc\(\(100% - 560px\) \/ 2\)\);\n    right: max\(24px, calc\(\(100% - 560px\) \/ 2\)\);/);
    expect(css).toMatch(/@media \(min-width: 1024px\) \{\n  \.sheet-handle \{\n    display: none;/);
  });

  it("content, top to bottom: Share + ✕ (Close), the note, the link part (0.8.7a), the Chart image card, the PDF report part, the footer", () => {
    const words = text(popup());
    expect(words).toBe(
      "Share The image and PDF are made on your device. Link to this chart Anyone with the link can open this chart and see its birth details. Copy link WhatsApp Email Chart image Rasi and Navamsa in one picture, ready to share. Download image " +
        "PDF report Always included: your birth charts, the settings used and the disclaimer. Tick anything else you want. " +
        "Include readings Readings in full, as on the site. " +
        "Your chart in words Lagna, Moon sign and birth star " +
        "Houses Planets, lord and readings for each house 0 of 12 houses Select all 1st 2nd 3rd 4th 5th 6th 7th 8th 9th 10th 11th 12th " +
        "Dasha periods Mahadashas you choose, with their Antardashas 0 of 9. Each prints with its readings and its nine Antardashas. Select all " +
        "Mars 1986–1993 · done Rahu 1993–2011 · done Jupiter 2011–2027 · now Saturn 2027–2046 · next Mercury 2046–2063 Ketu 2063–2070 Venus 2070–2090 Sun 2090–2096 Moon 2096–2106 " +
        "Sade Sati Now: setting phase, until 23 Feb 2028 " +
        "Transits Today's sky and the next 10 years Panchanga Your birth day in the Hindu calendar Planet positions The full table with degrees and lords " +
        "Divisional charts The charts you choose, four to a page 1 of 19 charts. Navamsa is already on page 1. Select all " +
        "Shodashavarga Hora D-2 Drekkana D-3 Chaturthamsa D-4 Saptamsa D-7 Navamsa D-9 · on page 1 Dasamsa D-10 Dwadasamsa D-12 " +
        "Shodasamsa D-16 Vimsamsa D-20 Chaturvimsamsa D-24 Bhamsa D-27 Trimsamsa D-30 Khavedamsa D-40 Akshavedamsa D-45 Shashtiamsa D-60 " +
        "Additional charts Panchamsa D-5 Shashthamsa D-6 Ashtamsa D-8 Rudramsa D-11 " +
        "Counting pages… Download PDF",
    );
    expect(popup()).toMatch(/<button type="button" class="icon-button download-close" aria-label="Close">/);
    expect(popup()).toMatch(/<button type="button" class="btn download-image-button">Download image<\/button>/);
  });

  it("the line names the second chart currently shown (the store starts on Navamsa)", () => {
    setShownSecond("d9");
    expect(shownSecond()).toBe("d9");
    expect(text(popup("d10"))).toContain("Rasi and Dasamsa in one picture, ready to share.");
    expect(text(popup("transits"))).toContain("Rasi and Transits (today) in one picture, ready to share.");
  });

  it("the PDF rows: simple rows are one checkbox (the whole row); Houses and Dasha periods a box (three states) and an opener", () => {
    const html = popup();
    // Ticked on opening: Your chart in words; Sade Sati (running for the sample).
    expect(html).toMatch(/<button type="button" role="checkbox" aria-checked="true" class="download-row download-row-simple" data-state="all" data-row="words">/);
    expect(html).toMatch(/<button type="button" role="checkbox" aria-checked="true" class="download-row download-row-simple" data-state="all" data-row="sadeSati">/);
    for (const row of ["transits", "panchanga", "positions"])
      expect(html).toContain(`<button type="button" role="checkbox" aria-checked="false" class="download-row download-row-simple" data-state="none" data-row="${row}">`);
    for (const row of ["Houses", "Dasha periods", "Divisional charts"]) expect(html).toContain(`role="checkbox" aria-checked="false" aria-label="${row}" class="download-box-button"`);
    // The name and chevron only open and close the chips (aria-expanded, closed on opening).
    expect(html.match(/class="download-row-open" aria-expanded="false" aria-controls="[^"]+"/g)).toHaveLength(3);
    expect(html.match(/class="download-chips-part" hidden=""/g)).toHaveLength(3);
    const f = source("app/download-button.tsx");
    expect(f).toContain("onClick={() => setOpen((o) => ({ ...o, [row]: !o[row] }))}");
    expect(f).toContain("onClick={() => setChoices((c) => pressBox(c, row, result, second))}");
    // Chips: buttons with aria-pressed (12 houses, 9 Mahadashas), none chosen yet.
    expect(html.match(/class="download-chip" aria-pressed="false"/g)).toHaveLength(12);
    expect(html.match(/class="download-chip download-chip-maha" aria-pressed="false"/g)).toHaveLength(9);
    // Every control is a real button (keyboard: Tab, Enter, Space).
    expect(html).not.toMatch(/<(div|span|li)[^>]* onClick/);
  });

  it("the footer: the page count (aria-live) and Download PDF; counting first; no file names shown", () => {
    const html = popup();
    expect(html).toContain('<p class="download-pages" aria-live="polite" data-pages="">Counting pages…</p>');
    expect(html).toMatch(/<button type="button" class="btn btn-primary download-pdf-button">Download PDF<\/button>/);
    expect(text(html)).not.toMatch(/jathag_|\.pdf|\.png/);
    const f = source("app/download-button.tsx");
    expect(f).toContain("{makingPdf ? p.making : p.button}");
    expect(f).toContain("disabled={makingPdf}");
    expect(f).toContain("if (busyPdf.current) return;");
    expect(f.indexOf("saveBlob(made.blob, made.fileName)")).toBeLessThan(f.indexOf("setPdfFailed(true)"));
    // The PDF code loads only when the part is used (a dynamic import), never in the chart page's first load.
    expect(f).not.toMatch(/^import .*pdf-maker/m);
    expect(f).toContain('import("@/components/pdf-maker")');
    expect(f.replace(/\/\/.*$/gm, "")).not.toMatch(/localStorage|sessionStorage|browserStore/);
  });

  it("with a Sade Sati not running: unticked, a small clock icon and 'Not running now · next from <year>'", () => {
    const notRunning = BIRTHS.map(responseOf).find((r) => r.transits.sadeSati.status.phase === "none")!;
    expect(notRunning).toBeDefined();
    setShownSecond("d9");
    const html = renderToStaticMarkup(
      createElement(DownloadPopup, { ...props, result: notRunning, top: 60, closing: false, buttonRef: { current: null }, onClose: () => {}, onClosed: () => {} }),
    );
    expect(html).toMatch(/aria-checked="false" class="download-row download-row-simple" data-state="none" data-row="sadeSati">/);
    expect(html).toMatch(/<svg aria-hidden="true"[^>]*class="download-clock">[\s\S]*?<\/svg>Not running now · next from \d{4}/);
  });

  it("✕, Esc and an outside click close it; focus is trapped and returns to the button (the shared CardFrame)", () => {
    const f = source("app/download-button.tsx");
    expect(f).toContain("onRequestClose={onClose}"); // Esc and the backdrop (outside click) ask to close
    expect(f).not.toContain("closeOnOutside={false}");
    expect(f).toContain("onClick={onClose}"); // ✕
    expect(f).toContain("requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }))");
    const frame = source("app/card-frame.tsx");
    expect(frame).toContain('if (e.key === "Escape")');
    expect(frame).toContain("trapFocusIndex");
    expect(frame).toContain("onPointerDown={(e) => (e.preventDefault(), active && closeOnOutside && onRequestClose())}");
  });

  it("while making: 'Making the image…', not pressable again; on failure the short message, nothing saved", () => {
    const f = source("app/download-button.tsx");
    expect(f).toContain("disabled={making}");
    expect(f).toContain("{making && !files.image ? d.making : d.imageButton}");
    expect(f).toContain("if (busy.current) return;");
    expect(f.indexOf("saveBlob(blob, model.fileName)")).toBeLessThan(f.indexOf("} catch {"));
    expect(en.chartPage.download.making).toBe("Making the image…");
    expect(en.chartPage.download.failed).toBe("The image could not be made. Please try again.");
  });

  it("the new words, exactly (0.8.4.1; the PDF words of 0.8.4.2 are in lib/pdf/content.test.ts)", () => {
    const image = Object.fromEntries(Object.entries(en.chartPage.download).filter(([k]) => k !== "pdf" && k !== "report"));
    expect(image).toEqual({
      button: "Share",
      heading: "Share",
      note: "The image and PDF are made on your device.",
      imageTitle: "Chart image",
      imageText: "Rasi and {chart} in one picture, ready to share.",
      imageButton: "Download image",
      making: "Making the image…",
      failed: "The image could not be made. Please try again.",
      index: "La Lagna · Su Sun · Mo Moon · Ma Mars · Me Mercury · Ju Jupiter · Ve Venus · Sa Saturn · Ra Rahu · Ke Ketu · (R) retrograde. Houses count from the Lagna, the 1st house.",
      bottom: "jathag.com · Sidereal · Lahiri · Whole-sign houses",
      // 0.8.2 (D-295, spec §12.1 item 3): added only when the dasha year is not the default
      bottomDashaYear: " · Dasha year {days} days (not the default)",
    });
  });
});
