// The PDF report's fonts (step 0.8.4.2, D-266, FR-DL-04). The site's Fraunces and Figtree are variable web
// fonts; a PDF needs fixed-weight files, so fixed-weight TTFs (SIL Open Font License, the OFL texts beside
// them) are committed in apps/web/public/pdf-fonts and served from this site only, loaded only when the
// PDF part of the download pop-up is used (components/pdf-maker.ts). pdfkit embeds only the letters used.
//
// - Fraunces 9pt Regular: headings, nutshells, the watermark (the static "9pt" optical size, closest to the
//   screen at heading sizes).
// - Figtree Regular, Medium, SemiBold: everything else (body 400, chart labels 500, titles 600).
// - A name in one of the site's six Indian scripts (D-266): Noto Serif Devanagari, Bengali, Telugu, Tamil,
//   Kannada or Malayalam, loaded only when the name has letters of that script.
//
// Every line of text is split into runs by font (`splitRuns`): letters of an Indian script go to its Noto
// font (with their vowel signs, joiners and dandas, so pdfkit shapes the whole cluster); a character the
// run's own font does not have goes to the other Latin font that has it (Figtree has no ′ ″, so degrees
// like 12°34′56″ take those two marks from Fraunces). A character no loaded font has would print as an
// empty box; the glyph-coverage test checks that every character the report can print from the site's
// own words and readings has a font. The one text the user types, the name, is checked with `canPrint`
// against the real fonts: a name with any character none of them has (Arabic, Chinese, an emoji, …)
// prints as "My chart" instead (D-267 item 5).

export type IndicScript = "deva" | "beng" | "telu" | "taml" | "knda" | "mlym";
export type BaseFont = "fraunces" | "figtree" | "figtree-medium" | "figtree-semibold";
export type FontKey = BaseFont | `noto-${IndicScript}`;

export const BASE_FONTS: readonly BaseFont[] = ["fraunces", "figtree", "figtree-medium", "figtree-semibold"];
export const INDIC_SCRIPTS: readonly IndicScript[] = ["deva", "beng", "telu", "taml", "knda", "mlym"];

/** Where each font file is served from (our own site, public/pdf-fonts). */
export const FONT_FILES: Readonly<Record<FontKey, string>> = {
  fraunces: "/pdf-fonts/Fraunces9pt-Regular.ttf",
  figtree: "/pdf-fonts/Figtree-Regular.ttf",
  "figtree-medium": "/pdf-fonts/Figtree-Medium.ttf",
  "figtree-semibold": "/pdf-fonts/Figtree-SemiBold.ttf",
  "noto-deva": "/pdf-fonts/NotoSerifDevanagari-Regular.ttf",
  "noto-beng": "/pdf-fonts/NotoSerifBengali-Regular.ttf",
  "noto-telu": "/pdf-fonts/NotoSerifTelugu-Regular.ttf",
  "noto-taml": "/pdf-fonts/NotoSerifTamil-Regular.ttf",
  "noto-knda": "/pdf-fonts/NotoSerifKannada-Regular.ttf",
  "noto-mlym": "/pdf-fonts/NotoSerifMalayalam-Regular.ttf",
};

/** The Unicode blocks of each script (the main block; Devanagari also its Extended block). */
const SCRIPT_RANGES: readonly [IndicScript, number, number][] = [
  ["deva", 0x0900, 0x097f],
  ["deva", 0xa8e0, 0xa8ff],
  ["beng", 0x0980, 0x09ff],
  ["taml", 0x0b80, 0x0bff],
  ["telu", 0x0c00, 0x0c7f],
  ["knda", 0x0c80, 0x0cff],
  ["mlym", 0x0d00, 0x0d7f],
];

/** The two dandas (in the Devanagari block, used by all six scripts) follow the script they are written in. */
const DANDAS = new Set([0x0964, 0x0965]);
/** Zero-width non-joiner and joiner: part of a cluster. */
const JOINERS = new Set([0x200c, 0x200d]);

export function scriptOf(cp: number): IndicScript | null {
  if (DANDAS.has(cp)) return null;
  for (const [s, from, to] of SCRIPT_RANGES) if (cp >= from && cp <= to) return s;
  return null;
}

/** The Indian scripts that appear in a text, in INDIC_SCRIPTS order. */
export function scriptsIn(text: string): IndicScript[] {
  const found = new Set<IndicScript>();
  for (const ch of text) {
    const s = scriptOf(ch.codePointAt(0)!);
    if (s) found.add(s);
  }
  return INDIC_SCRIPTS.filter((s) => found.has(s));
}

/** The fonts a report needs: the four base fonts, plus a Noto font per Indian script in the user's text. */
export function fontsNeeded(userTexts: readonly string[]): FontKey[] {
  const scripts = scriptsIn(userTexts.join(" "));
  return [...BASE_FONTS, ...scripts.map((s) => `noto-${s}` as const)];
}

/** Whether a font has a glyph for a character (the real font's character map). */
export type Covers = (font: FontKey, cp: number) => boolean;

export interface Run {
  text: string;
  font: FontKey;
}

const isMark = (ch: string) => /\p{M}/u.test(ch);

/** A text split into runs of one font each (see the file header). */
export function splitRuns(text: string, font: FontKey, covers: Covers): Run[] {
  const runs: Run[] = [];
  let prevIndic: FontKey | null = null;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const script = scriptOf(cp);
    let f: FontKey;
    if (script) f = `noto-${script}`;
    else if ((JOINERS.has(cp) || isMark(ch) || DANDAS.has(cp)) && prevIndic) f = prevIndic;
    else if (DANDAS.has(cp)) f = "noto-deva";
    else if (covers(font, cp)) f = font;
    else if (font !== "fraunces" && covers("fraunces", cp)) f = "fraunces";
    else if (font === "fraunces" && covers("figtree", cp)) f = "figtree";
    else f = font;
    prevIndic = f.startsWith("noto-") ? f : ch === " " ? prevIndic : null;
    const last = runs[runs.length - 1];
    // A space between two words of the same Indian script stays in that run (one shaped run per name).
    if (last && (last.font === f || (ch === " " && last.font.startsWith("noto-")))) last.text += ch;
    else runs.push({ text: ch, font: f });
  }
  return runs;
}

/**
 * Whether every character of a text has a glyph in the font its run is printed with, for each of the given
 * starting fonts (the same split and the same check as the glyph-coverage test). Spaces need none.
 */
export function canPrint(text: string, fonts: readonly FontKey[], covers: Covers): boolean {
  return fonts.every((font) =>
    splitRuns(text, font, covers).every((run) => [...run.text].every((ch) => /\s/u.test(ch) || covers(run.font, ch.codePointAt(0)!))),
  );
}
