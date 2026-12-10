// pdfkit side of the PDF report (step 0.8.4.2, D-266): the measure the layout uses, and the writer that
// replays the laid-out pages. The writer never wraps, moves or measures anything that decides a position
// on the page: every position comes from lib/pdf/report.ts. (It measures only to centre or right-align
// the short labels inside the two charts, exactly as the image's painter does.)
//
// pdfkit is passed in (`DocCtor`): the browser loads its browser build on demand (components/pdf-maker.ts),
// the tests use its Node build; both are the same library and the same code here.
//
// The file is made A4 portrait, light theme only, with the title "Jathag · <name>", author "Jathag" and the
// language English; the text stays real, selectable text in the embedded fonts (only the letters used).

import type PDFDocument from "pdfkit";
import { IMAGE_COLOURS, type ImageOp } from "../chart-image";
import type { FontKey } from "./fonts";
import { PDF_COLOURS, PT_PER_PX, type LaidPage, type PdfMeasure, type PdfOp } from "./layout";

export type DocCtor = typeof PDFDocument;
export type Doc = InstanceType<DocCtor>;

/** A4 in points. */
const A4: [number, number] = [595.28, 841.89];

export function newDoc(PDF: DocCtor, title = ""): Doc {
  // `font: null`: no standard font is loaded (pdfkit's browser build has none; every text names its font).
  return new PDF({ font: null, autoFirstPage: false, size: A4, margin: 0, lang: "en", displayTitle: true, pdfVersion: "1.7", info: { Title: title, Author: "Jathag", Creator: "Jathag", Producer: "Jathag" } });
}

/** Registers the font files (by FontKey) on a document. */
export function registerFonts(doc: Doc, fonts: Partial<Record<FontKey, Uint8Array>>): void {
  for (const [key, bytes] of Object.entries(fonts)) if (bytes) doc.registerFont(key, bytes);
}

/** The layout's measure, backed by the document's own fonts (the same pdfkit and font files that draw). */
export function pdfkitMeasure(doc: Doc): PdfMeasure {
  const widths = new Map<string, number>();
  const glyphs = new Map<string, boolean>();
  return {
    width(text, font, size, features, charSpacing) {
      const key = `${font}|${size}|${features?.join(",") ?? ""}|${charSpacing ?? 0}|${text}`;
      let w = widths.get(key);
      if (w === undefined) {
        doc.font(font).fontSize(size);
        w = doc.widthOfString(text, { features: features ? [...features] : undefined, characterSpacing: charSpacing });
        widths.set(key, w);
      }
      return w;
    },
    covers(font, cp) {
      const key = `${font}|${cp}`;
      let has = glyphs.get(key);
      if (has === undefined) {
        doc.font(font);
        has = doc._font.font.hasGlyphForCodePoint(cp);
        glyphs.set(key, has);
      }
      return has;
    },
  };
}

const IMAGE_FONT = (font: "display" | "body", weight: number): FontKey =>
  font === "display" ? "fraunces" : weight >= 600 ? "figtree-semibold" : weight >= 500 ? "figtree-medium" : "figtree";

/** A chart's drawing steps (lib/chart-image.ts) in pdfkit: lines, shapes and text, no picture. */
function drawChart(doc: Doc, ops: readonly ImageOp[]) {
  let alpha = 1;
  for (const o of ops) {
    switch (o.op) {
      case "save":
        doc.save();
        break;
      case "restore":
        doc.restore();
        break;
      case "translate":
        doc.translate(o.x, o.y);
        break;
      case "scale":
        doc.scale(o.k);
        break;
      case "rotate":
        doc.rotate((o.angle * 180) / Math.PI);
        break;
      case "alpha":
        alpha = o.value;
        break;
      case "clipRect":
        (o.r ? doc.roundedRect(o.x, o.y, o.w, o.h, o.r) : doc.rect(o.x, o.y, o.w, o.h)).clip();
        break;
      case "fillRect":
        (o.r ? doc.roundedRect(o.x, o.y, o.w, o.h, o.r) : doc.rect(o.x, o.y, o.w, o.h)).fillColor(IMAGE_COLOURS[o.colour], alpha).fill();
        break;
      case "strokeRect":
        (o.r ? doc.roundedRect(o.x, o.y, o.w, o.h, o.r) : doc.rect(o.x, o.y, o.w, o.h)).lineWidth(o.width).strokeColor(IMAGE_COLOURS[o.colour], alpha).stroke();
        break;
      case "fillPath":
        doc.path(o.d).fillColor(IMAGE_COLOURS[o.colour], alpha).fill();
        break;
      case "strokePath":
        doc.path(o.d).lineWidth(o.width).lineCap("butt").strokeColor(IMAGE_COLOURS[o.colour], alpha).stroke();
        break;
      case "text": {
        const font = IMAGE_FONT(o.font, o.weight);
        doc.font(font).fontSize(o.size).fillColor(IMAGE_COLOURS[o.colour], alpha);
        const w = o.align === "left" ? 0 : doc.widthOfString(o.text);
        const x = o.align === "left" ? o.x : o.align === "right" ? o.x - w : o.x - w / 2;
        doc.text(o.text, x, o.y, { lineBreak: false, baseline: o.baseline === "middle" ? "middle" : "alphabetic" });
        break;
      }
    }
  }
}

function drawOp(doc: Doc, op: PdfOp) {
  switch (op.op) {
    case "text": {
      if (op.rotate) doc.save().rotate((op.rotate.angle * 180) / Math.PI, { origin: [op.rotate.cx, op.rotate.cy] });
      doc.fontSize(op.size).fillColor(PDF_COLOURS[op.colour], op.opacity ?? 1);
      for (const r of op.runs) {
        if (!r.text) continue;
        doc.font(r.font).fontSize(op.size);
        doc.text(r.text, op.x + r.dx, op.y, {
          lineBreak: false,
          baseline: "alphabetic",
          ...(op.features ? { features: [...op.features] } : {}),
          ...(op.charSpacing ? { characterSpacing: op.charSpacing } : {}),
        });
      }
      if (op.rotate) doc.restore();
      break;
    }
    case "rect": {
      const path = () => (op.r ? doc.roundedRect(op.x, op.y, op.w, op.h, op.r) : doc.rect(op.x, op.y, op.w, op.h));
      if (op.fill) path().fillColor(PDF_COLOURS[op.fill], 1).fill();
      if (op.stroke) path().lineWidth(op.lineWidth ?? 1).strokeColor(PDF_COLOURS[op.stroke], 1).stroke();
      break;
    }
    case "line":
      doc.moveTo(op.x1, op.y1).lineTo(op.x2, op.y2).lineWidth(op.width).lineCap("butt").strokeColor(PDF_COLOURS[op.colour], 1).stroke();
      break;
    case "chart":
      doc.save().translate(op.x, op.y).scale(op.scale);
      drawChart(doc, op.ops);
      doc.restore();
      break;
  }
}

/** Draws the pages (each on a new A4 page, in px scaled to points) and returns the PDF's bytes. */
export function writePages(doc: Doc, pages: readonly LaidPage[]): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  const done = new Promise<Uint8Array>((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => {
      const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
      let at = 0;
      for (const c of chunks) {
        out.set(c, at);
        at += c.length;
      }
      resolve(out);
    });
    doc.on("error", reject);
  });
  for (const page of pages) {
    doc.addPage({ size: A4, margin: 0 });
    doc.save().scale(PT_PER_PX);
    for (const op of page.ops) drawOp(doc, op);
    doc.restore();
  }
  doc.end();
  return done;
}

/** The number of pages in a PDF file (its page objects), for the tests and the checks. */
export function pdfPageCount(bytes: Uint8Array): number {
  const text = new TextDecoder("latin1").decode(bytes);
  return (text.match(/\/Type \/Page\b/g) ?? []).length;
}
