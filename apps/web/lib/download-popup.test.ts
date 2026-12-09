// The "Download" button and the download pop-up (step 0.8.4.1, design spec §3.11, §13.1, §13.2): a quiet
// button after "Edit details" / "Make your own chart", only once the result is ready; the pop-up in the
// birth-form pop-up frame (dims the page, ✕ / Esc / outside click close it, focus trapped and back on the
// button), with ONLY the "Chart image" part in this step (no PDF part, no placeholder).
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
  it("one quiet button 'Download' that opens a dialog (same style and size as Edit details)", () => {
    const html = renderToStaticMarkup(createElement(DownloadButton, props));
    expect(html).toBe('<button type="button" aria-haspopup="dialog" class="btn btn-quiet" data-download-button="">Download</button>');
  });

  it("in the details bar after Edit details / Make your own chart, and in the sample's phone title block; only with a ready result", () => {
    const page = source("app/chart-page.tsx");
    const bar = page.slice(page.indexOf('className="details-bar card-outer"'), page.indexOf("{/* State B"));
    expect(bar.indexOf("<DownloadButton")).toBeGreaterThan(bar.indexOf("<EditDetailsButton"));
    expect(bar.indexOf("<DownloadButton")).toBeGreaterThan(bar.indexOf("<NewChartButton"));
    expect(bar).toContain("{ready && owner && <DownloadButton result={ready} birth={shown.birth} owner={owner} t={t} />}");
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
    expect(html).toContain(`<h2 id="${m![1]}" class="font-display text-[24px] leading-[30px]">Download</h2>`);
    expect(html).toContain('class="house-card-backdrop card-scrim"'); // the page dims (FR-UI-17)
    expect(html).toContain('<span class="sheet-handle" aria-hidden="true"></span>');
    const css = source("app/globals.css");
    expect(css).toMatch(/\.guide-card\.download-card \{\n    left: max\(24px, calc\(\(100% - 560px\) \/ 2\)\);\n    right: max\(24px, calc\(\(100% - 560px\) \/ 2\)\);/);
    expect(css).toMatch(/@media \(min-width: 1024px\) \{\n  \.sheet-handle \{\n    display: none;/);
  });

  it("content, top to bottom: Download + ✕ (Close), the note, the Chart image card with its line and button", () => {
    const words = text(popup());
    expect(words).toBe(
      "Download Made on your device. Nothing is sent anywhere. Chart image Rasi and Navamsa in one picture, ready to share. Download image",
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

  it("no PDF part in this step, and no placeholder for it", () => {
    const words = text(popup());
    for (const w of ["PDF", "pages", "Tick", "Houses", "Dasha", "Coming soon"]) expect(words).not.toContain(w);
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
    expect(f).toContain("{making ? d.making : d.imageButton}");
    expect(f).toContain("if (busy.current) return;");
    expect(f.indexOf("saveBlob(blob, model.fileName)")).toBeLessThan(f.indexOf("} catch {"));
    expect(en.chartPage.download.making).toBe("Making the image…");
    expect(en.chartPage.download.failed).toBe("The image could not be made. Please try again.");
  });

  it("the new words, exactly", () => {
    expect(en.chartPage.download).toEqual({
      button: "Download",
      heading: "Download",
      note: "Made on your device. Nothing is sent anywhere.",
      imageTitle: "Chart image",
      imageText: "Rasi and {chart} in one picture, ready to share.",
      imageButton: "Download image",
      making: "Making the image…",
      failed: "The image could not be made. Please try again.",
      index: "La Lagna · Su Sun · Mo Moon · Ma Mars · Me Mercury · Ju Jupiter · Ve Venus · Sa Saturn · Ra Rahu · Ke Ketu · (R) retrograde. Houses count from the Lagna, the 1st house.",
      bottom: "jathag.vercel.app · Sidereal · Lahiri · Whole-sign houses · Beta",
    });
  });
});
