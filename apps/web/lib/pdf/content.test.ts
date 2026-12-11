// What the PDF report holds (step 0.8.4.2, spec §13.4, D-259 to D-266): the sections in order and only the
// ticked ones; the chosen houses and Mahadashas only; no "Right now" in the houses; the same readings as
// the screens; the last page always; the watermark, running line and footer on every page; always the
// light colours; the second chart shown on screen; and the "Made on" line that cannot move anything.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { describe, expect, it } from "vitest";
import * as content from "@jathag/content";
import en from "../../messages/en.json";
import about from "../../messages/en-about.json";
import type { ChartOwner } from "../chart-page";
import { chartCentreName, type SecondKind } from "../drawn-chart";
import { houseReadingsView, periodCardReadingsView, chartWordsView, slowTransitReadings, sadeSatiCardReadingsView, type ReadingSource } from "../readings";
import type { Messages } from "../i18n";
import { downloadFileName } from "../download-name";
import { MARK_PATH, markPaths } from "../logo";
import { ALL_HOUSES, ALL_MAHAS, type PdfChoices } from "./choices";
import { BASE_FONTS, FONT_FILES, INDIC_SCRIPTS, canPrint, type FontKey } from "./fonts";
import { CONTENT_W, PDF_COLOURS, S, textWidth, type LaidPage, type PdfOp } from "./layout";
import { clockOffsetAt, disclaimerInShort, layoutReport, printedName, widestCalculatedOn, type ReportInput } from "./report";
import { newDoc, pdfkitMeasure, registerFonts } from "./writer";
import { ASOF, BIRTHS, responseOf, sampleResult, SAMPLE_BIRTH } from "./test-env";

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

const NONE: PdfChoices = { readings: true, charts: [], on: { words: false, sadeSati: false, transits: false, panchanga: false, positions: false }, houses: [], dashas: [] };
const EVERYTHING: PdfChoices = { readings: true, charts: [], on: { words: true, sadeSati: true, transits: true, panchanga: true, positions: true }, houses: [...ALL_HOUSES], dashas: [...ALL_MAHAS] };

function lay(choices: PdfChoices, o: Partial<ReportInput> = {}) {
  const input: ReportInput = { result: sampleResult, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second: "d9", style: "south", choices, src, t, clockOffsetMinutes: 330, ...o };
  return layoutReport(input, m, disclaimer);
}
const textOf = (op: PdfOp) => (op.op === "text" ? op.runs.map((r) => r.text).join("") : "");
const texts = (pages: LaidPage[]) => pages.flatMap((p) => p.ops.map(textOf).filter(Boolean));
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** The readings printed, in order: title and body (the lines of a reading joined). */
function readingsOf(pages: LaidPage[]): { title: string; body: string }[] {
  const out: { title: string; body: string }[] = [];
  for (const op of pages.flatMap((p) => p.ops)) {
    if (op.op !== "text" || !op.tag?.startsWith("reading:")) continue;
    if (op.tag.includes(":title")) out.push({ title: textOf(op), body: "" });
    else if (op.tag.includes(":body")) out[out.length - 1]!.body = norm(`${out[out.length - 1]!.body} ${textOf(op)}`);
  }
  return out;
}

describe("sections", () => {
  it("in the pop-up's order, only the ticked ones, each starting a page; the last page always there", () => {
    expect(lay(NONE).starts.map((s) => s.section)).toEqual(["end"]);
    expect(lay(NONE).pages).toHaveLength(2);
    const full = lay(EVERYTHING);
    expect(full.starts.map((s) => s.section)).toEqual(["words", "houses", "dashas", "sadeSati", "transits", "panchanga", "positions", "end"]);
    for (const s of full.starts) expect(full.pages[s.page - 1]!.section).toBe(s.section);
    expect(full.pages[full.pages.length - 1]!.section).toBe("end");
    const some = lay({ ...NONE, on: { ...NONE.on, panchanga: true, words: true } });
    expect(some.starts.map((s) => s.section)).toEqual(["words", "panchanga", "end"]);
  });

  it("'In this report' lists each section with the page it starts on", () => {
    const full = lay(EVERYTHING);
    const ops = full.pages[0]!.ops;
    const rows = ops.filter((o) => o.op === "text" && o.tag?.startsWith("toc:")).map(textOf);
    const nums = ops.filter((o) => o.op === "text" && o.tag?.startsWith("toc-page:")).map(textOf);
    expect(rows[0]).toBe("Your chart in words");
    expect(rows[1]).toBe("Houses, 1st to 12th");
    expect(rows[rows.length - 1]).toBe("Settings used, the disclaimer and a short note");
    expect(nums.map(Number)).toEqual(full.starts.map((s) => s.page));
    const two = lay({ ...NONE, houses: [1, 7], dashas: [2] });
    expect(texts([two.pages[0]!])).toContain("Houses: 1st and 7th");
    expect(texts([two.pages[0]!])).toContain("Dasha periods: Jupiter Mahadasha");
  });
});

describe("houses", () => {
  it("only the chosen houses, in house order; no Right now, no Periods that touch this area, no In today's sky", () => {
    const l = lay({ ...NONE, houses: [3, 10, 6] });
    const eyebrows = l.pages.slice(1).flatMap((p) => p.ops).filter((o) => o.op === "text" && o.tag === "eyebrow").map(textOf);
    expect(eyebrows).toEqual(["3RD HOUSE · LIBRA", "6TH HOUSE · CAPRICORN", "10TH HOUSE · TAURUS"]);
    const all = texts(lay({ ...NONE, houses: [...ALL_HOUSES] }).pages);
    for (const gone of [t.houseCard.rightNow, t.houseCard.sky.heading, t.readings.openMahadasha]) expect(all).not.toContain(gone);
    expect(all.join(" ")).not.toContain("Periods that touch");
  });

  it("the same readings as the D1 house card (planets, Together here, the lord), without the Right now one", () => {
    for (const r of [sampleResult, ...BIRTHS.slice(0, 6).map(responseOf)]) {
      const got = readingsOf(lay({ ...NONE, houses: [...ALL_HOUSES] }, { result: r }).pages);
      const want = ALL_HOUSES.flatMap((h) => {
        const v = houseReadingsView(h, r, src, t);
        return [...v.planets.flatMap((p) => p.blocks), ...v.together, ...(v.lord ? [v.lord] : [])];
      });
      expect(got).toEqual(want.map((b) => ({ title: b.title, body: norm(b.body) })));
    }
  });

  it("the 6th house carries the wellness line, as on screen", () => {
    const l = lay({ ...NONE, houses: [6] });
    expect(texts(l.pages)).toContain("General wellness only, not medical advice.");
  });
});

describe("dasha periods", () => {
  it("only the chosen Mahadashas, in time order, each with its two readings and nine Antardasha one-liners", () => {
    const l = lay({ ...NONE, dashas: [4, 2] });
    const titles = l.pages.flatMap((p) => p.ops).filter((o) => o.op === "text" && o.tag === "title").map(textOf);
    expect(titles.slice(0, 2)).toEqual(["Jupiter Mahadasha", "Mercury Mahadasha"]);
    const got = readingsOf(l.pages);
    const want = [2, 4].flatMap((i) => periodCardReadingsView(sampleResult, [i], src, t)!.blocks);
    expect(got).toEqual(want.map((b) => ({ title: b.title, body: norm(b.body) })));
    const all = texts(l.pages);
    for (const i of [2, 4])
      for (let a = 0; a < 9; a++) expect(all.join(" ").replace(/\s+/g, " ")).toContain(norm(periodCardReadingsView(sampleResult, [i, a], src, t)!.blocks[0]!.body).split(" ").slice(0, 4).join(" "));
    expect(all).toContain("MAHADASHA · NOW");
    expect(all).toContain("Antardashas in the Jupiter Mahadasha");
    expect(all.some((s) => /% through$/.test(s))).toBe(true);
  });
});

describe("the other sections", () => {
  it("Your chart in words: the three readings of the chart page", () => {
    const got = readingsOf(lay({ ...NONE, on: { ...NONE.on, words: true } }).pages);
    expect(got).toEqual(chartWordsView(sampleResult.chart, src, t).blocks.map((b) => ({ title: b.title, body: norm(b.body) })));
  });

  it("Sade Sati: every period with its phases, the three phase readings once, the running phase marked Now", () => {
    const l = lay({ ...NONE, on: { ...NONE.on, sadeSati: true } });
    const all = texts(l.pages);
    expect(all.filter((s) => s.startsWith("Rising: Saturn in"))).toHaveLength(sampleResult.transits.sadeSati.periods.length);
    const got = readingsOf(l.pages);
    expect(got).toHaveLength(3);
    const idx = sampleResult.transits.sadeSati.status.current!.index;
    const v = sadeSatiCardReadingsView(sampleResult, idx, src, t);
    expect(got.map((g) => g.body)).toEqual(v.blocks.map((b) => norm(b.body)));
    expect(got.filter((g) => g.title.endsWith(" · Now"))).toHaveLength(1);
  });

  it("Transits: today's table, the four slow planets' readings, the next 10 years as dated lines", () => {
    const l = lay({ ...NONE, on: { ...NONE.on, transits: true } });
    const got = readingsOf(l.pages);
    expect(got).toEqual(slowTransitReadings(sampleResult, src, t).map((b) => ({ title: b.title, body: norm(b.body) })));
    const all = texts(l.pages);
    expect(all).toContain("The next 10 years");
    expect(l.pages.flatMap((p) => p.ops).filter((o) => o.op === "text" && o.tag?.startsWith("change:")).length).toBeGreaterThan(3);
  });

  it("Panchanga: six tiles and the sunrise line; Planet positions: the full table with degrees", () => {
    const p = texts(lay({ ...NONE, on: { ...NONE.on, panchanga: true } }).pages);
    for (const label of Object.values(en.chartPage.panchanga.labels)) expect(p).toContain(label);
    const q = texts(lay({ ...NONE, on: { ...NONE.on, positions: true } }).pages);
    expect(q).toContain("Combust");
    expect(q.some((s) => /^\d{1,2}° \d{2}′ \d{2}″$|^\d+°\d+′\d+″$/.test(s) || /″/.test(s))).toBe(true);
  });

  it("the last page: settings used, the Still improving note (D-275), the Disclaimer's five lines (from the About texts), the closing line", () => {
    const all = texts(lay(NONE).pages);
    for (const w of ["Settings used", "Still improving", "Every calculation is checked against independent reference charts. If something", "Disclaimer, in short", en.chartPage.download.report.closing.split(" ").slice(0, 5).join(" ")]) expect(all.join(" ")).toContain(w);
    for (const line of disclaimer) expect(norm(all.filter((_, i) => i >= 0).join(" "))).toContain(line.split(" ").slice(0, 6).join(" "));
    expect(disclaimer).toHaveLength(5);
    // Order since the founder's check of 0.8.5.B: the Disclaimer lines, then "Still improving." and its
    // sentence in the small note style, then the pointer to the full texts.
    const joined = all.join(" ");
    const lastLine = disclaimer[4]!.split(" ").slice(-3).join(" ");
    const at = [joined.indexOf("Disclaimer, in short"), joined.lastIndexOf(lastLine), joined.indexOf("Still improving."), joined.indexOf("Every calculation is checked"), joined.indexOf("The full Privacy policy")];
    expect(at.every((x) => x >= 0)).toBe(true);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
  });
});

describe("every page", () => {
  it("the watermark first (behind everything), the footer and page numbers; the running line from page 2", () => {
    const l = lay(EVERYTHING, { owner: { kind: "named", name: "Asha" } });
    l.pages.forEach((p, i) => {
      const first = p.ops[0]!;
      expect(first.op === "text" && first.tag).toBe("watermark");
      expect(first.op === "text" && first.opacity).toBe(0.08);
      expect(first.op === "text" && first.colour).toBe("accent");
      const tags = p.ops.map((o) => (o.op === "text" ? o.tag : undefined));
      expect(tags).toContain("footer");
      expect(p.ops.map(textOf)).toContain(`Page ${i + 1} of ${l.pages.length}`);
      expect(tags.includes("running")).toBe(i > 0);
      if (i > 0) expect(p.ops.map(textOf)).toContain("Jathag · Asha");
    });
    expect(texts(l.pages)).toContain("© Jathag. All rights reserved. · jathag.com");
  });

  it("always the light colours (the design tokens' light values), whatever the site's theme", () => {
    const tokens = JSON.parse(readFileSync(join(WEB, "../../docs/design/tokens.json"), "utf8"));
    const light = new Map<string, string>();
    JSON.stringify(tokens, (k, v) => (v && typeof v === "object" && "name" in v && v.value?.light ? (light.set(v.name, v.value.light), v) : v));
    for (const [name, value] of Object.entries(PDF_COLOURS)) expect(value, name).toBe(light.get(name));
    for (const f of ["lib/pdf/report.ts", "lib/pdf/layout.ts", "lib/pdf/writer.ts", "components/pdf-maker.ts"]) {
      const code = readFileSync(join(WEB, f), "utf8").replace(/\/\/.*$/gm, "");
      expect(code, f).not.toMatch(/data-theme|matchMedia|prefers-color-scheme|getComputedStyle|localStorage/);
    }
  });
});

describe("names the PDF's fonts cannot print (D-267 item 5)", () => {
  const typedNames = {
    arabic: "فاطمة الزهراء",
    chinese: "王小明",
    mixed: "Asha فاطمة",
    emoji: "Asha 🌟",
  };
  const cover = (l: ReturnType<typeof lay>) => l.pages[0]!.ops.filter((o) => o.op === "text" && o.tag === "name").map(textOf).join(" ");
  const running = (l: ReturnType<typeof lay>) => l.pages[1]!.ops.filter((o) => o.op === "text" && o.tag === "running").map(textOf).join(" ");

  it("an Arabic, a Chinese, a mixed English and Arabic name and a name with an emoji print as \"My chart\"; the file name keeps the usual rule", () => {
    for (const [what, name] of Object.entries(typedNames)) {
      const owner: ChartOwner = { kind: "named", name };
      expect(canPrint(name, [S.name.font, S.running.font], m.covers), what).toBe(false);
      expect(printedName({ owner, t }, m), what).toBe("My chart");
      const l = lay(EVERYTHING, { owner });
      expect(cover(l), what).toBe("My chart");
      expect(running(l), what).toBe("Jathag · My chart");
      expect(l.title, what).toBe("Jathag · My chart");
      expect(l.fileName, what).toBe(downloadFileName(owner, SAMPLE_BIRTH.date, "pdf"));
      expect(texts(l.pages).join(" ").includes(name), what).toBe(false);
    }
    expect(lay(NONE, { owner: { kind: "named", name: typedNames.arabic } }).fileName).toBe("jathag_فاطمةالزهراء_14081992.pdf");
  });

  it("English, Tamil and Hindi names (and the sample, no name) still print as typed", () => {
    for (const name of ["Asha D'Souza", "José Ñúñez", "கார்த்திகேயன் சௌந்தர்யா", "श्रीनिवास शर्मा"]) {
      const owner: ChartOwner = { kind: "named", name };
      expect(canPrint(name, [S.name.font, S.running.font], m.covers), name).toBe(true);
      const l = lay(NONE, { owner });
      expect(cover(l), name).toBe(name);
      expect(l.title, name).toBe(`Jathag · ${name}`);
    }
    expect(printedName({ owner: { kind: "sample" }, t }, m)).toBe("Sample chart");
    expect(printedName({ owner: { kind: "own" }, t }, m)).toBe("My chart");
  });

  it("the check uses the real fonts' glyphs, not a list of scripts", () => {
    // A Latin letter outside every font here (U+0298, ʘ) is refused; ′ ″ (Fraunces only) are accepted.
    expect(canPrint("Aʘa", ["figtree"], m.covers)).toBe(false);
    expect(canPrint("12°34′56″", ["figtree"], m.covers)).toBe(true);
  });
});

describe("page 1", () => {
  it("the name ('Sample chart', 'My chart', the profile's), the details line, the Rasi and the second chart SHOWN, in the chosen format", () => {
    const name = (owner: ChartOwner) => lay(NONE, { owner }).pages[0]!.ops.filter((o) => o.op === "text" && o.tag === "name").map(textOf).join(" ");
    expect(name({ kind: "sample" })).toBe("Sample chart");
    expect(name({ kind: "own" })).toBe("My chart");
    expect(name({ kind: "named", name: "Asha" })).toBe("Asha");
    for (const [second, style] of [["d9", "south"], ["d10", "south"], ["transits", "north"]] as [SecondKind, "south" | "north"][]) {
      // The two charts (320 px); the logo's Mark is drawn from steps too, at 22 / 120.
      const charts = lay(NONE, { second, style }).pages[0]!.ops.filter((o): o is Extract<PdfOp, { op: "chart" }> => o.op === "chart" && o.scale === 320 / 400);
      expect(charts).toHaveLength(2);
      expect(charts[0]!.scale).toBe(320 / 400);
      const centres = charts.map((c) => c.ops.filter((o) => o.op === "text" && o.tag?.startsWith("centre:")).map((o) => (o.op === "text" ? o.text : "")).join(" "));
      if (style === "south") expect(centres).toEqual([chartCentreName("d1", t.chart), chartCentreName(second, t.chart).replace(/\s+/g, " ")].map((s) => expect.stringContaining(s.split(" ")[0]!)));
      else expect(centres).toEqual(["", ""]); // North: no centre text
      // The Lagna box is tinted, as in the image.
      expect(charts[0]!.ops.some((o) => (o.op === "fillRect" || o.op === "fillPath") && o.colour === "accent-soft")).toBe(true);
    }
    const ops = lay(NONE).pages[0]!.ops.map(textOf);
    expect(ops).toContain("14 Aug 1992 · 6:45 AM · Chennai, Tamil Nadu, India");
    // The calculation moment of the result (ASOF = 30 Nov 2026, 12:00 UTC), on the device's clock.
    expect(ops).toContain('Calculated on 30 Nov 2026, 5:30 PM (UTC+5:30). "Now" in this report means that moment.');
    expect(ops).toContain("BIRTH CHART REPORT");
  });

  it("the logo lockup at the top (D-278): the Mark 22 px as vector paths from lib/logo.ts, then \"Jathag\" Fraunces 22, both accent, left-aligned", () => {
    const ops = lay(NONE).pages[0]!.ops;
    const marks = ops.filter((o): o is Extract<PdfOp, { op: "chart" }> => o.op === "chart" && o.scale === 22 / 120);
    expect(marks).toHaveLength(1);
    const mark = marks[0]!;
    expect(mark.ops).toEqual(markPaths().map((d) => ({ op: "fillPath", d, colour: "accent" })));
    expect(mark.ops[0]).toMatchObject({ d: MARK_PATH });
    const brand = ops.find((o) => o.op === "text" && o.tag === "brand") as Extract<PdfOp, { op: "text" }>;
    expect(textOf(brand)).toBe("Jathag");
    expect([brand.size, brand.colour]).toEqual([22, "accent"]);
    expect(mark.x).toBe(56); // the page's left edge (SIDE)
    expect(brand.x).toBe(56 + 22 + 7);
    // Before everything else on the page that is not the watermark or the running line.
    const first = ops.findIndex((o) => o === mark);
    expect(ops.findIndex((o) => o.op === "text" && o.tag === "eyebrow")).toBeGreaterThan(first);
  });

  it("'Calculated on' is the result's own calculation moment, on the cover and the last page (D-267 item 4)", () => {
    expect(Date.parse(sampleResult.dashas.asOf)).toBe(Date.parse(ASOF));
    expect(sampleResult.transits.asOf).toBe(sampleResult.dashas.asOf);
    const l = lay(NONE);
    const last = l.pages.at(-1)!.ops.map(textOf);
    expect(last).toContain("Calculated on");
    expect(last).toContain("30 Nov 2026, 5:30 PM (UTC+5:30)");
    expect(texts(l.pages).some((x) => /Made on/.test(x))).toBe(false);
    // A later calculation of the same birth gives that later moment; the same result always gives the same pages.
    const later = { ...sampleResult, dashas: { ...sampleResult.dashas, asOf: "2027-01-02T03:04:00Z" } };
    expect(lay(NONE, { result: later }).pages[0]!.ops.map(textOf)).toContain('Calculated on 2 Jan 2027, 8:34 AM (UTC+5:30). "Now" in this report means that moment.');
    expect(lay(EVERYTHING)).toEqual(lay(EVERYTHING));
    expect(clockOffsetAt(ASOF)).toBe(-new Date(ASOF).getTimezoneOffset());
  });

  it("'Calculated on' can never move anything: one fixed line, and the widest possible one still fits", () => {
    const w = widestCalculatedOn(t);
    expect(textWidth(w.line, S.small, m)).toBeLessThanOrEqual(CONTENT_W);
    expect(textWidth(w.value, S.kvValue, m)).toBeLessThanOrEqual(CONTENT_W - 170 - 16);
    const a = lay(EVERYTHING);
    const b = lay(EVERYTHING, { clockOffsetMinutes: -765 });
    expect(b.pages).toHaveLength(a.pages.length);
    const strip = (l: typeof a) => l.pages.map((p) => p.ops.filter((o) => !(o.op === "text" && (o.tag === "calculatedOn" || o.tag === "kv-value:8"))));
    expect(strip(b)).toEqual(strip(a));
  });
});

describe("only the site's own words, from en.json", () => {
  it("the new words, exactly", () => {
    expect(en.chartPage.download.pdf.intro).toBe("Always included: your birth charts, the settings used and the disclaimer. Tick anything else you want.");
    expect(en.chartPage.download.pdf.rows.sadeSati.now).toBe("Now: {phase} phase, until {date}");
    expect(en.chartPage.download.pdf.dashasCount).toBe("{n} of 9. Each prints with its readings and its nine Antardashas.");
    expect(en.chartPage.download.report.calculatedOn).toBe('Calculated on {date}, {time} ({offset}). "Now" in this report means that moment.');
    expect(en.chartPage.download.report.settings.calculatedOn).toBe("Calculated on");
    expect(en.chartPage.download.note).toBe("The image and PDF are made on your device."); // 0.8.7a, D-284
    expect(en.chartPage.download.report.footer).toBe("© Jathag. All rights reserved. · jathag.com");
    expect(en.chartPage.download.report.page).toBe("Page {i} of {n}");
  });

  it("no reading text and no reading logic typed into the PDF code", () => {
    for (const f of ["lib/pdf/report.ts", "lib/pdf/layout.ts", "lib/pdf/choices.ts"]) {
      const code = readFileSync(join(WEB, f), "utf8");
      expect(code, f).not.toMatch(/from "@jathag\/content/);
      expect(code, f).not.toMatch(/planetInHouse\?\.\(|mahadasha\?\.\(|antardasha\?\.\(/);
    }
  });
});
