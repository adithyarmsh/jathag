// The PDF report's page layout (step 0.8.4.2, D-266, FR-DL-06): ONE layout path for the page count and the
// PDF. lib/pdf/report.ts turns the chart into "boxes" (a line of text, a heading, a table row, a tile row …)
// using the measurements of the real fonts (a `PdfMeasure`, which is pdfkit itself, lib/pdf/writer.ts), and
// `paginate` places them on A4 pages. The result is a list of pages, each a list of drawing steps with
// every position worked out. The pop-up's count is that list's length; the PDF writer only replays the
// steps (it never wraps or moves anything itself). So the number shown is the PDF's page count by
// construction, and the tests check it on the 29 reference births anyway.
//
// Units: CSS pixels of the boards (an A4 page = 794 × 1123 px); the writer scales by 0.75 to PDF points.
// Pagination rules (spec §13.4): a box marked `glue` stays on the same page as the boxes after it (a
// heading never ends a page: it keeps its glued run and the next KEEP_AFTER boxes, i.e. at least the first
// lines of what follows); a table row, tile row or Sade Sati period is one box and never splits; a reading
// may continue on the next page (each of its lines is its own box); a box with `pageBreak` starts a page
// (every section). The space before a box is dropped at the top of a page.

import type { ImageOp } from "../chart-image";
import { splitRuns, type Covers, type FontKey } from "./fonts";

export const PAGE_W = 794;
export const PAGE_H = 1123;
/** px → PDF points (A4 = 595.28 × 841.89 pt). */
export const PT_PER_PX = 595.28 / PAGE_W;
export const SIDE = 56;
export const CONTENT_W = PAGE_W - 2 * SIDE;

/** The running line at the top of every page but the first (board PdfHouse: 36 px from the top). */
export const RUNNING = { top: 36, size: 10.5, line: 14, gap: 8 } as const;
/** The footer (bottom 28 px, a hairline 8 px above its text). */
export const FOOTER = { bottom: 28, size: 10.5, line: 14, gap: 8 } as const;
/** Where content starts under the running line (36 + 14 + 8 + 1 px line + 20). */
export const CONTENT_TOP = RUNNING.top + RUNNING.line + RUNNING.gap + 1 + 20;
/** Where content must end, 20 px above the footer's hairline. */
export const CONTENT_BOTTOM = PAGE_H - FOOTER.bottom - FOOTER.line - FOOTER.gap - 1 - 20;
/** The first page starts higher (board PdfCover: padding 48, no running line). */
export const COVER_TOP = 48;
/** With a heading: its glued boxes plus this many boxes after them stay together. */
export const KEEP_AFTER = 2;

/** The light theme's colours (design tokens, light values; tested against docs/design/tokens.json). */
export const PDF_COLOURS = {
  card: "#FFFFFF",
  raised: "#FCFAF5",
  ink: "#231F1A",
  muted: "#665F54",
  line: "#E3DBC9",
  "field-border": "#8C8270",
  accent: "#76560F",
  "accent-text": "#76560F",
  "accent-soft": "#F4EAD2",
  "tier-2": "#23666F",
} as const;
export type PdfColour = keyof typeof PDF_COLOURS;

export interface TextStyle {
  font: FontKey;
  size: number;
  /** Line height. */
  line: number;
  colour: PdfColour;
  /** "tnum" for aligned figures. */
  features?: readonly string[];
  /** Letter spacing in px (eyebrows: 0.08 em). */
  charSpacing?: number;
}

/** The text styles of the boards (PdfCover, PdfHouse, PdfDasha, PdfEnd), in px. */
export const S = {
  brand: { font: "fraunces", size: 22, line: 28, colour: "accent" },
  eyebrow: { font: "figtree-semibold", size: 12, line: 16, colour: "accent", charSpacing: 0.96 },
  name: { font: "fraunces", size: 36, line: 44, colour: "ink" },
  details: { font: "figtree", size: 15, line: 22, colour: "muted" },
  small: { font: "figtree", size: 12, line: 18, colour: "muted" },
  index: { font: "figtree", size: 11.5, line: 17, colour: "muted" },
  title: { font: "fraunces", size: 26, line: 32, colour: "ink" },
  title2: { font: "fraunces", size: 22, line: 28, colour: "ink" },
  sub: { font: "figtree-semibold", size: 14, line: 20, colour: "ink" },
  minor: { font: "figtree-semibold", size: 13.5, line: 19, colour: "ink" },
  meaning: { font: "figtree", size: 14.5, line: 21, colour: "ink" },
  description: { font: "figtree", size: 13.5, line: 20, colour: "muted" },
  readingTitle: { font: "figtree-semibold", size: 13.5, line: 19, colour: "ink" },
  nutshell: { font: "fraunces", size: 15, line: 21, colour: "ink" },
  body: { font: "figtree", size: 14.5, line: 21, colour: "ink" },
  note: { font: "figtree", size: 13, line: 19, colour: "muted" },
  /** The note's own short label on the last page ("Still improving.", 0.8.5.B): the note style, semibold. */
  noteStrong: { font: "figtree-semibold", size: 13, line: 19, colour: "muted" },
  rowName: { font: "figtree-semibold", size: 13.5, line: 19, colour: "tier-2" },
  rowDates: { font: "figtree", size: 12, line: 17, colour: "muted", features: ["tnum"] },
  rowText: { font: "figtree", size: 13, line: 18, colour: "ink" },
  tileLabel: { font: "figtree", size: 11, line: 15, colour: "muted" },
  tileValue: { font: "figtree-semibold", size: 13.5, line: 19, colour: "ink" },
  coverLabel: { font: "figtree", size: 12, line: 17, colour: "muted" },
  coverValue: { font: "fraunces", size: 20, line: 26, colour: "ink" },
  toc: { font: "figtree", size: 14.5, line: 20, colour: "ink" },
  tocPage: { font: "figtree", size: 14.5, line: 20, colour: "muted", features: ["tnum"] },
  cell: { font: "figtree", size: 13, line: 18, colour: "ink" },
  cellNum: { font: "figtree", size: 13, line: 18, colour: "ink", features: ["tnum"] },
  head: { font: "figtree-semibold", size: 12, line: 17, colour: "muted" },
  kvKey: { font: "figtree", size: 14, line: 20, colour: "muted" },
  kvValue: { font: "figtree", size: 14, line: 20, colour: "ink" },
  running: { font: "figtree", size: 10.5, line: 14, colour: "muted" },
  watermark: { font: "fraunces", size: 240, line: 240, colour: "accent" },
} as const satisfies Record<string, TextStyle>;

/** Widths of the real fonts (pdfkit) and which characters each font has. */
export interface PdfMeasure {
  width(text: string, font: FontKey, size: number, features?: readonly string[], charSpacing?: number): number;
  covers: Covers;
}

export interface TextRun {
  text: string;
  font: FontKey;
  /** From the text's x. */
  dx: number;
}

export type PdfOp =
  | {
      op: "text";
      x: number;
      /** The baseline. */
      y: number;
      runs: TextRun[];
      size: number;
      colour: PdfColour;
      features?: readonly string[];
      charSpacing?: number;
      /** For the tests: what the text is ("running", "footer", "reading:lagna" …). */
      tag?: string;
      /** The watermark only: drawn at this opacity … */
      opacity?: number;
      /** … and turned by `angle` (radians) about (cx, cy). */
      rotate?: { angle: number; cx: number; cy: number };
    }
  | { op: "rect"; x: number; y: number; w: number; h: number; r?: number; fill?: PdfColour; stroke?: PdfColour; lineWidth?: number }
  | { op: "line"; x1: number; y1: number; x2: number; y2: number; colour: PdfColour; width: number }
  /** A chart's drawing steps (lib/chart-image.ts, drawing units), placed at x, y and scaled. */
  | { op: "chart"; x: number; y: number; scale: number; ops: ImageOp[] };

/** Where the middle of a line's text sits under its centre (cap height ≈ 0.7 em), as the image (lib/chart-image.ts). */
const BASELINE_FROM_MIDDLE = 0.35;
export const baselineIn = (top: number, line: number, size: number) => top + line / 2 + size * BASELINE_FROM_MIDDLE;

/** A text measured and split into runs of one font each. */
export function shapeText(text: string, style: TextStyle, m: PdfMeasure): { runs: TextRun[]; width: number } {
  let dx = 0;
  const runs = splitRuns(text, style.font, m.covers).map((r) => {
    const run = { text: r.text, font: r.font, dx };
    dx += m.width(r.text, r.font, style.size, style.features, style.charSpacing);
    return run;
  });
  return { runs, width: dx };
}

export const textWidth = (text: string, style: TextStyle, m: PdfMeasure) => shapeText(text, style, m).width;

/** One line of text as a drawing step; `align` places it from x (left), at x (centre) or ending at x (right). */
export function textOp(text: string, style: TextStyle, x: number, baseline: number, m: PdfMeasure, align: "left" | "right" | "center" = "left", tag?: string): PdfOp {
  const { runs, width } = shapeText(text, style, m);
  const left = align === "left" ? x : align === "right" ? x - width : x - width / 2;
  return {
    op: "text",
    x: left,
    y: baseline,
    runs,
    size: style.size,
    colour: style.colour,
    ...(style.features ? { features: style.features } : {}),
    ...(style.charSpacing ? { charSpacing: style.charSpacing } : {}),
    ...(tag ? { tag } : {}),
  };
}

/** Words on lines no wider than `max` (a word that is too long on its own stays on its own line). */
export function wrap(text: string, style: TextStyle, max: number, m: PdfMeasure): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const w of para.split(" ")) {
      if (!w) continue;
      const next = line ? `${line} ${w}` : w;
      if (line && textWidth(next, style, m) > max) {
        lines.push(line);
        line = w;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [""];
}

/** Text that wraps but must stay on one line: the longest prefix that fits, with "…". */
export function fitOneLine(text: string, style: TextStyle, max: number, m: PdfMeasure): string {
  if (textWidth(text, style, m) <= max) return text;
  const chars = [...text];
  let n = chars.length;
  while (n > 1 && textWidth(`${chars.slice(0, n).join("").trimEnd()}…`, style, m) > max) n--;
  return `${chars.slice(0, n).join("").trimEnd()}…`;
}

// ---------------------------------------------------------------- boxes and pages

export type SectionId = "words" | "houses" | "dashas" | "sadeSati" | "transits" | "panchanga" | "positions" | "charts" | "end";

export interface Box {
  /** Height. */
  h: number;
  /** Space before it (dropped at the top of a page). */
  gap: number;
  /** Keep on the same page as what follows. */
  glue?: boolean;
  /** Start a new page with this box. */
  pageBreak?: boolean;
  section: SectionId;
  /** Drawing steps with y measured from the box's top (x is the page's). */
  ops: PdfOp[];
}

export interface LaidPage {
  /** null for the first page (no running line). */
  section: SectionId | null;
  ops: PdfOp[];
}

const shift = (op: PdfOp, dy: number): PdfOp => {
  switch (op.op) {
    case "text":
      return { ...op, y: op.y + dy };
    case "rect":
      return { ...op, y: op.y + dy };
    case "line":
      return { ...op, y1: op.y1 + dy, y2: op.y2 + dy };
    case "chart":
      return { ...op, y: op.y + dy };
  }
};

/** Height a run of boxes takes when placed one after another (the first box's gap counted unless `atTop`). */
function runHeight(boxes: readonly Box[], atTop: boolean): number {
  return boxes.reduce((h, b, i) => h + b.h + (i === 0 && atTop ? 0 : b.gap), 0);
}

/** Places the boxes on pages (see the file header). The first page is the cover and is NOT made here. */
export function paginate(boxes: readonly Box[]): LaidPage[] {
  const pages: LaidPage[] = [];
  let page: LaidPage | null = null;
  let y = CONTENT_TOP;
  let fresh = true;
  const newPage = (section: SectionId) => {
    page = { section, ops: [] };
    pages.push(page);
    y = CONTENT_TOP;
    fresh = true;
  };
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    if (!page || b.pageBreak) newPage(b.section);
    // The box and everything glued to it, plus KEEP_AFTER boxes after a glued run (never past a new page).
    let end = i;
    while (end < boxes.length - 1 && boxes[end]!.glue && !boxes[end + 1]!.pageBreak) end++;
    if (end > i) for (let k = 0; k < KEEP_AFTER - 1 && end < boxes.length - 1 && !boxes[end + 1]!.pageBreak; k++) end++;
    const need = runHeight(boxes.slice(i, end + 1), fresh);
    if (!fresh && y + need > CONTENT_BOTTOM) newPage(b.section);
    const top = y + (fresh ? 0 : b.gap);
    for (const op of b.ops) page!.ops.push(shift(op, top));
    y = top + b.h;
    fresh = false;
  }
  return pages;
}

// ---------------------------------------------------------------- box makers

/** A paragraph as one box per line (so it may continue on the next page). All lines glued with `glue`. */
export function textBoxes(
  text: string,
  style: TextStyle,
  section: SectionId,
  m: PdfMeasure,
  opts: { gap?: number; glue?: boolean; x?: number; width?: number; tag?: string; pageBreak?: boolean } = {},
): Box[] {
  const x = opts.x ?? SIDE;
  const width = opts.width ?? CONTENT_W - (x - SIDE);
  return wrap(text, style, width, m).map((line, i, all) => ({
    h: style.line,
    gap: i === 0 ? (opts.gap ?? 0) : 0,
    glue: opts.glue || false,
    ...(i === 0 && opts.pageBreak ? { pageBreak: true } : {}),
    section,
    ops: [textOp(line, style, x, baselineIn(0, style.line, style.size), m, "left", opts.tag ? `${opts.tag}${all.length > 1 ? `:${i}` : ""}` : undefined)],
  }));
}

/** A heading in the §3.12 style: 14 px semibold with a 2 px line under it as wide as the words. */
export function subHeadingBox(text: string, section: SectionId, m: PdfMeasure, gap: number, colour: PdfColour = "accent"): Box {
  const st = S.sub;
  const w = textWidth(text, st, m);
  return {
    h: st.line + 5,
    gap,
    glue: true,
    section,
    ops: [textOp(text, st, SIDE, baselineIn(0, st.line, st.size), m, "left", "sub"), { op: "line", x1: SIDE, y1: st.line + 4, x2: SIDE + w, y2: st.line + 4, colour, width: 2 }],
  };
}

/** Lines of one or more texts stacked in a column (for cells): the ops and the height. */
export function stackLines(parts: { text: string; style: TextStyle; gap?: number }[], x: number, width: number, m: PdfMeasure): { ops: PdfOp[]; h: number } {
  const ops: PdfOp[] = [];
  let y = 0;
  for (const p of parts) {
    y += p.gap ?? 0;
    for (const line of wrap(p.text, p.style, width, m)) {
      ops.push(textOp(line, p.style, x, baselineIn(y, p.style.line, p.style.size), m));
      y += p.style.line;
    }
  }
  return { ops, h: y };
}
