// The PDF report in the browser (step 0.8.4.2, D-266, FR-DL-01 to FR-DL-08). Nothing here is in the chart
// page's first load: the download pop-up imports this file only when its PDF part is first used, and this
// file loads, on demand and from this site only:
// - pdfkit (its browser build, a separate JS chunk),
// - the font files in public/pdf-fonts (the four base fonts; a Noto font only when the name needs it),
// - every reading category of @jathag/content (lib/readings-loader.ts, the same chunks as the screens),
// - the About page's texts for the Disclaimer's "In short" lines.
// All are kept for the page's life, so later counts and PDFs start at once. No request carries chart
// data and nothing goes to another site (FR-DL-03): counting and making happen on the device.
//
// `countPages` and `makePdf` run the SAME `layoutReport` with the same fonts and the same measurer (one
// measuring document per set of fonts, its widths kept); `makePdf` then hands the laid-out pages to the
// writer, which draws them on a fresh document. The count shown is therefore the PDF's page count.

import { PDF_REPORT, loadReadings } from "@/lib/readings-loader";
import { FONT_FILES, fontsNeeded, type FontKey } from "@/lib/pdf/fonts";
import { clockOffsetAt, disclaimerInShort, layoutReport, type ReportInput } from "@/lib/pdf/report";
import type { ReadingSource } from "@/lib/readings";
import { chartOwnerName } from "@/lib/chart-page";
import { newDoc, pdfkitMeasure, registerFonts, writePages, type Doc, type DocCtor } from "@/lib/pdf/writer";
import type { PdfMeasure } from "@/lib/pdf/layout";

export type EngineInput = Omit<ReportInput, "src" | "clockOffsetMinutes">;

interface Shared {
  PDF: DocCtor;
  src: ReadingSource;
  disclaimer: readonly string[];
}

let shared: Promise<Shared> | null = null;
const fontBytes = new Map<FontKey, Promise<Uint8Array>>();

function loadFont(key: FontKey): Promise<Uint8Array> {
  let p = fontBytes.get(key);
  if (!p) {
    p = fetch(FONT_FILES[key]).then(async (r) => {
      if (!r.ok) throw new Error(`font ${key}`);
      return new Uint8Array(await r.arrayBuffer());
    });
    // A failed load is forgotten, so the next try fetches again.
    p.catch(() => fontBytes.delete(key));
    fontBytes.set(key, p);
  }
  return p;
}

function loadShared(): Promise<Shared> {
  if (!shared) {
    shared = Promise.all([
      import("pdfkit").then((m) => m.default as DocCtor),
      loadReadings(PDF_REPORT),
      import("@/messages/en-about.json").then((m) => disclaimerInShort(m.default)),
    ]).then(([PDF, src, disclaimer]) => ({ PDF, src, disclaimer }));
    shared.catch(() => (shared = null));
  }
  return shared;
}

async function fontsFor(input: EngineInput): Promise<Partial<Record<FontKey, Uint8Array>>> {
  const keys = fontsNeeded([chartOwnerName(input.owner, input.t)]);
  const bytes = await Promise.all(keys.map(loadFont));
  return Object.fromEntries(keys.map((k, i) => [k, bytes[i]]));
}

/** A document used only to measure, per set of fonts (never ended, never saved). */
const measurers = new Map<string, PdfMeasure>();

function measurerFor(PDF: DocCtor, fonts: Partial<Record<FontKey, Uint8Array>>): PdfMeasure {
  const key = Object.keys(fonts).sort().join(",");
  let m = measurers.get(key);
  if (!m) {
    const doc: Doc = newDoc(PDF);
    registerFonts(doc, fonts);
    m = pdfkitMeasure(doc);
    measurers.set(key, m);
  }
  return m;
}

/** The report's input: the device's clock offset is taken at the calculation moment, so it is the same each time. */
const fullInput = (input: EngineInput, src: ReadingSource): ReportInput => ({
  ...input,
  src,
  clockOffsetMinutes: clockOffsetAt(input.result.dashas.asOf),
});

/** Loads what the PDF needs (first use only). */
export async function preparePdf(input: EngineInput): Promise<void> {
  await Promise.all([loadShared(), fontsFor(input)]);
}

/** The exact page count of the PDF these choices would make (the same layout, nothing drawn). */
export async function countPages(input: EngineInput): Promise<number> {
  const [s, fonts] = await Promise.all([loadShared(), fontsFor(input)]);
  const m = measurerFor(s.PDF, fonts);
  return layoutReport(fullInput(input, s.src), m, s.disclaimer).pages.length;
}

/** Makes the PDF: the same layout (the same measurer as the count), then drawn page by page. */
export async function makePdf(input: EngineInput): Promise<{ blob: Blob; fileName: string; pages: number }> {
  const [s, fonts] = await Promise.all([loadShared(), fontsFor(input)]);
  const layout = layoutReport(fullInput(input, s.src), measurerFor(s.PDF, fonts), s.disclaimer);
  const doc = newDoc(s.PDF, layout.title);
  registerFonts(doc, fonts);
  const bytes = await writePages(doc, layout.pages);
  return { blob: new Blob([bytes as BlobPart], { type: "application/pdf" }), fileName: layout.fileName, pages: layout.pages.length };
}
