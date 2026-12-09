// Paints the chart image (step 0.8.4.1, design spec §13.3) on a canvas and saves it, in the browser only.
// What is drawn is lib/chart-image.ts's list of steps; this file only paints and saves. No request of any
// kind is made (FR-DL-03): the fonts are the site's own Fraunces and Figtree, already served with the page
// (next/font), and the file is handed to the browser as a local blob: link.
//
// Fonts: a canvas uses the page's fonts once they are loaded, so before painting every font the image needs
// is loaded through `document.fonts.load()` by its OWN family name (read from the CSS variables next/font
// sets, --font-fraunces and --font-body). If the browser cannot give the real face, the image is not made
// (a fallback font would be a bug) and the pop-up says so; nothing is saved.
// Crisp: the canvas is exactly 1080 × 1350 and everything is drawn as vectors at that size (no upscaling).

import { fontsUsed, IMAGE_COLOURS, IMAGE_HEIGHT, IMAGE_WIDTH, type FontRole, type ImageOp, type Measure } from "@/lib/chart-image";

/** What painting needs from the browser (tests pass a stand-in). */
export interface ImageEnv {
  createCanvas: (width: number, height: number) => HTMLCanvasElement;
  fonts: Pick<FontFaceSet, "load">;
  /** The CSS font-family lists for the two roles. */
  families: Record<FontRole, string>;
  makePath: (d: string) => Path2D;
}

export function browserEnv(): ImageEnv {
  const root = getComputedStyle(document.documentElement);
  return {
    createCanvas: (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }),
    fonts: document.fonts,
    families: {
      display: root.getPropertyValue("--font-fraunces").trim(),
      body: root.getPropertyValue("--font-body").trim(),
    },
    makePath: (d) => new Path2D(d),
  };
}

export class ImageFontError extends Error {}

/** The family's own name, the first in its list ("'Fraunces', 'Fraunces Fallback'" → "'Fraunces'"). */
export function primaryFamily(list: string): string {
  return list.split(",")[0]!.trim();
}

const fontSpec = (family: string, size: number, weight: number) => `${weight} ${size}px ${family}`;

/** Loads every font the image uses by its own name; throws when one cannot be had (never a fallback). */
export async function loadImageFonts(ops: readonly ImageOp[], env: ImageEnv): Promise<void> {
  for (const role of ["display", "body"] as const) {
    if (!env.families[role]) throw new ImageFontError(`no ${role} font`);
  }
  const textOf = (role: FontRole) =>
    [...new Set(ops.flatMap((o) => (o.op === "text" && o.font === role ? [...o.text] : [])))].join("") || "A";
  for (const f of fontsUsed(ops)) {
    const faces = await env.fonts.load(fontSpec(primaryFamily(env.families[f.font]), f.size, f.weight), textOf(f.font));
    if (!faces.length || faces.some((face) => face.status !== "loaded")) throw new ImageFontError(`${f.font} ${f.weight} not loaded`);
  }
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 0) {
  ctx.beginPath();
  if (!r) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Paints the steps in order on a 2D context. */
export function paintOps(ctx: CanvasRenderingContext2D, ops: readonly ImageOp[], env: Pick<ImageEnv, "families" | "makePath">): void {
  for (const o of ops) {
    switch (o.op) {
      case "save":
        ctx.save();
        break;
      case "restore":
        ctx.restore();
        break;
      case "translate":
        ctx.translate(o.x, o.y);
        break;
      case "scale":
        ctx.scale(o.k, o.k);
        break;
      case "rotate":
        ctx.rotate(o.angle);
        break;
      case "alpha":
        ctx.globalAlpha = o.value;
        break;
      case "clipRect":
        roundedRect(ctx, o.x, o.y, o.w, o.h, o.r);
        ctx.clip();
        break;
      case "fillRect":
        ctx.fillStyle = IMAGE_COLOURS[o.colour];
        roundedRect(ctx, o.x, o.y, o.w, o.h, o.r);
        ctx.fill();
        break;
      case "strokeRect":
        ctx.strokeStyle = IMAGE_COLOURS[o.colour];
        ctx.lineWidth = o.width;
        roundedRect(ctx, o.x, o.y, o.w, o.h, o.r);
        ctx.stroke();
        break;
      case "fillPath":
        ctx.fillStyle = IMAGE_COLOURS[o.colour];
        ctx.fill(env.makePath(o.d));
        break;
      case "strokePath":
        ctx.strokeStyle = IMAGE_COLOURS[o.colour];
        ctx.lineWidth = o.width;
        ctx.lineCap = "butt";
        ctx.stroke(env.makePath(o.d));
        break;
      case "text":
        ctx.font = fontSpec(env.families[o.font], o.size, o.weight);
        ctx.fillStyle = IMAGE_COLOURS[o.colour];
        ctx.textAlign = o.align;
        ctx.textBaseline = o.baseline;
        if (o.maxWidth) ctx.fillText(o.text, o.x, o.y, o.maxWidth);
        else ctx.fillText(o.text, o.x, o.y);
        break;
    }
  }
}

/** A canvas-backed width measure for the line wrapping (the real font, once loaded). */
export function canvasMeasure(ctx: CanvasRenderingContext2D, env: Pick<ImageEnv, "families">): Measure {
  return (text, font, size, weight) => {
    ctx.font = fontSpec(env.families[font], size, weight);
    return ctx.measureText(text).width;
  };
}

/**
 * Makes the PNG: `build(measure)` gives the steps (it may wrap lines with the real font's widths); fonts
 * are loaded first, then everything is painted on a 1080 × 1350 canvas.
 */
export async function makeChartImage(build: (measure: Measure) => ImageOp[], env: ImageEnv = browserEnv()): Promise<Blob> {
  const canvas = env.createCanvas(IMAGE_WIDTH, IMAGE_HEIGHT);
  canvas.width = IMAGE_WIDTH;
  canvas.height = IMAGE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  // First pass with the estimate, only to know which fonts to load; then the real steps with real widths.
  await loadImageFonts(build((t, _f, s) => t.length * s), env);
  const ops = build(canvasMeasure(ctx, env));
  await loadImageFonts(ops, env);
  paintOps(ctx, ops, env);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

/**
 * Hands the file to the browser as a normal download (a local blob: link, nothing sent). The link stays
 * valid for a minute, long enough for mobile browsers that open their own save sheet first.
 */
export function saveBlob(blob: Blob, fileName: string, doc: Document = document): void {
  const url = URL.createObjectURL(blob);
  const a = doc.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
