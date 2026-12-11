// The PDF report's fonts (step 0.8.4.2, D-266, FR-DL-03, FR-DL-04):
// - glyph coverage: every character the report can print (all 764 readings and the on-screen texts, the
//   site's words, the Disclaimer lines, digits and the symbols used) has a glyph in the font that prints it;
// - a name in one of the six Indian scripts is printed with its Noto font, which is loaded only when the
//   name needs it, and shapes without a missing glyph;
// - no request goes anywhere but this site's font files while counting, making and saving.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import about from "../../messages/en-about.json";
import type { Messages } from "../i18n";
import { ALL_CHARTS, ALL_HOUSES, ALL_MAHAS } from "./choices";
import { BASE_FONTS, FONT_FILES, fontsNeeded, INDIC_SCRIPTS, scriptsIn, splitRuns, type FontKey } from "./fonts";
import { disclaimerInShort } from "./report";
import { newDoc, pdfkitMeasure, registerFonts, type Doc } from "./writer";
import { sampleResult, SAMPLE_BIRTH, serveFonts } from "./test-env";

const WEB = join(import.meta.dirname, "../..");
const CONTENT = join(WEB, "../../packages/content/data/en");
const t = en as unknown as Messages;
const ALL_FONTS: FontKey[] = [...BASE_FONTS, ...INDIC_SCRIPTS.map((s) => `noto-${s}` as const)];
const bytes = (k: FontKey) => new Uint8Array(readFileSync(join(WEB, "public", FONT_FILES[k])));
const doc: Doc = newDoc(PDFDocument);
registerFonts(doc, Object.fromEntries(ALL_FONTS.map((k) => [k, bytes(k)])));
const m = pdfkitMeasure(doc);

function stringsIn(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => stringsIn(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => stringsIn(x, out));
  return out;
}

/** Characters of `text` that the font printing them (after splitting into runs) does not have. */
function missing(text: string, font: FontKey): string[] {
  const out: string[] = [];
  for (const run of splitRuns(text, font, m.covers))
    for (const ch of run.text) if (!/\s/u.test(ch) && !m.covers(run.font, ch.codePointAt(0)!)) out.push(`${ch} (U+${ch.codePointAt(0)!.toString(16)}) in ${run.font}`);
  return out;
}

describe("glyph coverage", () => {
  const readings = readdirSync(CONTENT).flatMap((f) => stringsIn(JSON.parse(readFileSync(join(CONTENT, f), "utf8"))));
  // The words the PDF can print: the download words, and the site's texts it reuses.
  const words = stringsIn([
    en.chartPage.download,
    en.chart,
    en.lists,
    en.houseCard,
    en.periodCard,
    en.sadeSatiCard,
    en.readings,
    en.chartPage.chart,
    en.chartPage.sadeSati,
    en.chartPage.transits,
    en.chartPage.panchanga,
    en.chartPage.planets,
    en.chartPage.rightNow,
    en.chartPage.details,
    en.header.wordmark,
  ]);
  const extra = ["0123456789", "° ′ ″ · – — … © % ( ) : ; , . ' \" / & + −", disclaimerInShort(about).join(" ")];

  it("all 764 readings and the on-screen texts, in the body and the heading fonts", () => {
    expect(readings.length).toBeGreaterThan(764 * 3);
    const bad = new Set<string>();
    for (const s of readings) for (const f of ["figtree", "figtree-semibold", "fraunces"] as FontKey[]) missing(s, f).forEach((x) => bad.add(x));
    expect([...bad]).toEqual([]);
  });

  it("every word of the site the PDF uses, digits and symbols, in every Latin font", () => {
    const bad = new Set<string>();
    for (const s of [...words, ...extra]) for (const f of BASE_FONTS) missing(s, f).forEach((x) => bad.add(x));
    expect([...bad]).toEqual([]);
  });

  it("Figtree has no ′ ″, so degrees take those two marks from Fraunces (and only those)", () => {
    expect(splitRuns("12°34′56″", "figtree", m.covers)).toEqual([
      { text: "12°34", font: "figtree" },
      { text: "′", font: "fraunces" },
      { text: "56", font: "figtree" },
      { text: "″", font: "fraunces" },
    ]);
  });
});

const NAMES: Record<string, string> = {
  deva: "श्रीनिवास शर्मा",
  beng: "রবীন্দ্রনাথ ঠাকুর",
  telu: "శ్రీనివాస్ కృష్ణ",
  taml: "கார்த்திகேயன் சௌந்தர்யா",
  knda: "ಕೃಷ್ಣಮೂರ್ತಿ ಶ್ರೀನಿವಾಸ",
  mlym: "ശ്രീകൃഷ്ണൻ ലക്ഷ്മി",
};

describe("names in the six Indian scripts (D-266)", () => {
  it("each name's script is found and only its Noto font is added to the base four", () => {
    for (const [script, name] of Object.entries(NAMES)) {
      expect(scriptsIn(name)).toEqual([script]);
      expect(fontsNeeded([name])).toEqual([...BASE_FONTS, `noto-${script}`]);
    }
    expect(fontsNeeded(["Asha D'Souza", "Sample chart", "José Ñúñez"])).toEqual(BASE_FONTS);
  });

  it("the whole name is one run in its Noto font (so it is shaped as a whole) and shapes with no missing glyph", () => {
    for (const [script, name] of Object.entries(NAMES)) {
      const runs = splitRuns(`Jathag · ${name}`, "figtree", m.covers);
      expect(runs).toEqual([{ text: "Jathag · ", font: "figtree" }, { text: name, font: `noto-${script}` }]);
      doc.font(`noto-${script}`);
      const glyphs = (doc._font.font as unknown as { layout: (s: string) => { glyphs: { id: number }[] } }).layout(name).glyphs;
      expect(glyphs.every((g) => g.id !== 0), script).toBe(true);
    }
  });
});

describe("loading and requests (FR-DL-03)", () => {
  let log: ReturnType<typeof serveFonts>;
  beforeEach(() => {
    vi.resetModules();
    log = serveFonts();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const input = (name: string) => ({
    result: sampleResult,
    birth: SAMPLE_BIRTH,
    owner: name ? ({ kind: "named", name } as const) : ({ kind: "sample" } as const),
    second: "d9" as const,
    style: "south" as const,
    t,
    choices: { readings: true, charts: [], on: { words: true, sadeSati: true, transits: true, panchanga: true, positions: true }, houses: [...ALL_HOUSES], dashas: [...ALL_MAHAS] },
  });

  it("a Latin name loads the four base fonts only; each Indian-script name adds its own Noto font, only then", async () => {
    const maker = await import("../../components/pdf-maker");
    await maker.countPages(input(""));
    const fontsAsked = () => log.map((r) => r.url).filter((u) => u.startsWith("/pdf-fonts/"));
    expect(fontsAsked().sort()).toEqual(BASE_FONTS.map((k) => FONT_FILES[k]).sort());
    for (const [script, name] of Object.entries(NAMES)) {
      const before = fontsAsked().length;
      await maker.makePdf(input(name));
      expect(fontsAsked().slice(before)).toEqual([FONT_FILES[`noto-${script}` as FontKey]]);
    }
    // Asked once each, kept for the page's life.
    expect(new Set(fontsAsked()).size).toBe(fontsAsked().length);
  }, 60_000);

  it("the Noto font is in the PDF only for a name that needs it", async () => {
    const maker = await import("../../components/pdf-maker");
    const pdf = async (name: string) => new TextDecoder("latin1").decode(new Uint8Array(await (await maker.makePdf(input(name))).blob.arrayBuffer()));
    expect(await pdf("Asha")).not.toMatch(/NotoSerif/);
    expect(await pdf(NAMES.taml!)).toMatch(/\/BaseFont \/[A-Z]{6}\+NotoSerifTamil-Regular/);
    expect(await pdf(NAMES.deva!)).toMatch(/\/BaseFont \/[A-Z]{6}\+NotoSerifDevanagari-Regular/);
    expect(await pdf(NAMES.deva!)).toMatch(/\/BaseFont \/[A-Z]{6}\+Fraunces9pt-Regular/);
    expect(await pdf(NAMES.deva!)).toMatch(/\/BaseFont \/[A-Z]{6}\+Figtree-Regular/);
  }, 60_000);

  it("counting, making and saving ask for nothing but this site's font files; no data is sent; no beacon, no XHR", async () => {
    const maker = await import("../../components/pdf-maker");
    const { saveBlob } = await import("../../components/chart-image-maker");
    // 0.8.7b: facts only and all the divisional charts ask for nothing more either.
    const facts = input("Asha");
    await maker.countPages({ ...facts, choices: { ...facts.choices, readings: false, charts: [...ALL_CHARTS] } });
    await maker.makePdf({ ...facts, choices: { ...facts.choices, readings: false, charts: [...ALL_CHARTS] } });
    await maker.countPages(input("Asha"));
    const made = await maker.makePdf(input("Asha"));
    const clicked: string[] = [];
    const fakeDoc = {
      createElement: () => ({ style: {}, click() { clicked.push("click"); }, remove() {} }),
      body: { appendChild() {} },
    } as unknown as Document;
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:local");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    saveBlob(made.blob, made.fileName, fakeDoc);
    expect(clicked).toEqual(["click"]);
    expect(made.fileName).toBe("jathag_asha_14081992.pdf");
    expect(log.length).toBeGreaterThan(0);
    for (const r of log) {
      expect(r.url).toMatch(/^\/pdf-fonts\/[A-Za-z0-9-]+\.ttf$/);
      expect(r.method).toBe("GET");
      expect(r.body).toBeNull();
    }
  }, 60_000);
});

describe("the font files", () => {
  it("every file the code names is committed, matches its checksum in FONTS.md, and has its family's OFL text", () => {
    const table = readFileSync(join(WEB, "lib/pdf/FONTS.md"), "utf8");
    const rows = [...table.matchAll(/^\| `([^`]+\.ttf)` \|[^|]+\|[^|]+\| (\d+) \| `([0-9a-f]{64})` \|$/gm)];
    expect(rows.map((r) => `/pdf-fonts/${r[1]}`).sort()).toEqual(Object.values(FONT_FILES).sort());
    for (const [, file, size, sha] of rows) {
      const b = readFileSync(join(WEB, "public/pdf-fonts", file!));
      expect(b.length, file).toBe(Number(size));
      expect(createHash("sha256").update(b).digest("hex"), file).toBe(sha);
    }
    const files = readdirSync(join(WEB, "public/pdf-fonts"));
    for (const ofl of ["OFL-Fraunces.txt", "OFL-Figtree.txt", ...["tamil", "devanagari", "bengali", "telugu", "kannada", "malayalam"].map((s) => `OFL-NotoSerif-${s}.txt`)]) {
      expect(files).toContain(ofl);
      expect(readFileSync(join(WEB, "public/pdf-fonts", ofl), "utf8")).toContain("SIL OPEN FONT LICENSE Version 1.1");
    }
  });
});
