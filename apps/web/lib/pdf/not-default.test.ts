// Step 0.8.2 (D-295, FR-SET-03, design spec §12.1 item 4): a PDF made from a chart whose dasha year is not
// the default says so on page 1 (one line under "Calculated on …") and on the settings page (the Dashas
// value); with the default nothing changes. The page count stays exact both ways (counted = made).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { beforeAll, describe, expect, it } from "vitest";
import * as content from "@jathag/content";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../../messages/en.json";
import about from "../../messages/en-about.json";
import type { Messages } from "../i18n";
import type { ReadingSource } from "../readings";
import { ALL_CHARTS, ALL_HOUSES, ALL_MAHAS, initialChoices, type PdfChoices } from "./choices";
import { BASE_FONTS, FONT_FILES, INDIC_SCRIPTS, type FontKey } from "./fonts";
import type { LaidPage, PdfOp } from "./layout";
import { disclaimerInShort, layoutReport, type ReportInput } from "./report";
import { newDoc, pdfkitMeasure, registerFonts } from "./writer";
import { check } from "./page-count-cases";
import { ASOF, BIRTHS, birthInputsOf, SAMPLE_BIRTH, sampleResult, serveFonts } from "./test-env";

const WEB = join(import.meta.dirname, "../..");
const t = en as unknown as Messages;
const src = content as unknown as ReadingSource;
const disclaimer = disclaimerInShort(about);
const fonts = Object.fromEntries(
  ([...BASE_FONTS, ...INDIC_SCRIPTS.map((s) => `noto-${s}` as const)] as FontKey[]).map((k) => [k, new Uint8Array(readFileSync(join(WEB, "public", FONT_FILES[k])))]),
);
const doc = newDoc(PDFDocument);
registerFonts(doc, fonts);
const m = pdfkitMeasure(doc);

const PLACE = { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" };
const sampleWith = (dashaYear: "360" | "365.2422"): ChartResponse =>
  calculateChartResponse({ date: "1992-08-14", time: "06:45", place: PLACE, settings: { dashaYear } }, { asOf: ASOF });
const EVERYTHING: PdfChoices = { readings: true, charts: [], on: { words: true, sadeSati: true, transits: true, panchanga: true, positions: true }, houses: [...ALL_HOUSES], dashas: [...ALL_MAHAS] };

const lay = (result: ChartResponse, choices: PdfChoices = initialChoices(result)) =>
  layoutReport({ result, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second: "d9", style: "south", choices, src, t, clockOffsetMinutes: 330 } satisfies ReportInput, m, disclaimer);
const textOf = (op: PdfOp) => (op.op === "text" ? op.runs.map((r) => r.text).join("") : "");
const tagged = (pages: LaidPage[], tag: string) => pages.flatMap((p) => p.ops).filter((o) => o.op === "text" && o.tag === tag).map(textOf);
const all = (pages: LaidPage[]) => pages.flatMap((p) => p.ops.map(textOf)).join("\n");

beforeAll(() => {
  serveFonts();
});

describe("the PDF names a dasha year that is not the default", () => {
  it("with the default: no such words, and page 1 has nothing under \"Calculated on\"", () => {
    const pages = lay(sampleResult, EVERYTHING).pages;
    expect(all(pages)).not.toMatch(/not the default|Not the default/);
    expect(tagged(pages, "notDefault")).toEqual([]);
    expect(all(pages)).toContain("Vimshottari, 365.25-day year");
  });

  it.each(["360", "365.2422"] as const)("%s days: the line on page 1 under \"Calculated on\", and the settings page's Dashas value", (y) => {
    const pages = lay(sampleWith(y), EVERYTHING).pages;
    const line = tagged(pages, "notDefault").join(" ");
    expect(line).toBe(`Not the default: dasha dates use a ${y}-day year (default: 365.25 days), not checked against reference charts.`);
    // On page 1, right after "Calculated on …".
    const first = pages[0]!.ops.filter((o) => o.op === "text").map((o) => (o as { tag?: string }).tag);
    const at = first.indexOf("calculatedOn");
    expect(first[at + 1]).toBe("notDefault");
    expect(pages.slice(1).flatMap((p) => p.ops).some((o) => o.op === "text" && o.tag === "notDefault")).toBe(false);
    // The settings page (last): the Dashas row.
    const dashas = pages.at(-1)!.ops.filter((o) => o.op === "text" && o.tag === "kv-value:4").map(textOf).join(" ");
    expect(dashas).toBe(`Vimshottari, ${y}-day year (not the default; not checked against reference charts)`);
  });

  it("the page count is exact both ways (counted = made): the sample and three reference births, readings on and off, all charts", async () => {
    const counts: number[] = [];
    for (const y of [undefined, "360", "365.2422"] as const) {
      const result = y ? sampleWith(y) : sampleResult;
      for (const choices of [initialChoices(result), EVERYTHING, { ...EVERYTHING, readings: false, charts: [...ALL_CHARTS] }])
        counts.push(await check({ result, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second: "transits", style: "south", t, choices }));
    }
    for (const b of BIRTHS.slice(0, 3))
      for (const y of [undefined, "360"] as const) {
        const result = calculateChartResponse(
          { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) }, ...(y ? { settings: { dashaYear: y } } : {}) },
          { asOf: ASOF },
        );
        await check({ result, birth: birthInputsOf(b), owner: { kind: "own" }, second: "d9", style: "north", t, choices: EVERYTHING });
      }
    expect(counts.every((n) => n > 0)).toBe(true);
  }, 240_000);
});
