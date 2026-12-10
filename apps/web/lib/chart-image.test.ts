// The chart image (step 0.8.4.1, design spec §13.3, FR-DL-02 to FR-DL-04):
// 1. For all 29 reference births, South and North, with Navamsa, Dasamsa and "Transits (today)" as the
//    second chart: the two charts in the image are the live drawings' boxes, houses, planets, "(R)" and
//    Lagna (compared with the markup of app/south-chart.tsx and app/north-chart.tsx), at 480 px each.
// 2. The words: the chart's name (named, no name, sample), the details line exactly as the details bar
//    (place, "Near …", coordinates, with the offset for typed coordinates), the index and bottom lines.
// 3. Always the light theme: the colours are the light tokens, whatever the site's theme.
// 4. The watermark is the very last thing drawn (on top), "Jathag" in Fraunces, accent at 8 %, ~330 px,
//    along the diagonal from bottom left to top right.
// 5. Painting and saving make no request of any kind; the fonts are loaded by their own names first and a
//    missing font stops the image (never a fallback).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { NorthChart } from "../app/north-chart";
import { SouthChart } from "../app/south-chart";
import { ImageFontError, loadImageFonts, makeChartImage, paintOps, primaryFamily, saveBlob, type ImageEnv } from "../components/chart-image-maker";
import { chartOwner, detailsLine, SAMPLE_BIRTH, typedOffsetLine, type ChartOwner } from "./chart-page";
import {
  chartForKind,
  chartImageModel,
  chartImageOps,
  estimateWidth,
  fontsUsed,
  IMAGE_COLOURS,
  IMAGE_HEIGHT,
  IMAGE_LAYOUT,
  IMAGE_WIDTH,
  imageCardLine,
  secondChartShortName,
  watermarkAngle,
  type ImageOp,
  type TextOp,
} from "./chart-image";
import { chartCentreName, type ChartKind, type ChartStyleName, type SecondKind } from "./drawn-chart";
import { CELL } from "./south-chart";
import { MARK_PATH, markPaths } from "./logo";
import type { BirthInputs } from "./profiles";

const WEB = join(import.meta.dirname, "..");
const REF = join(WEB, "../../tests/reference");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = JSON.parse(readFileSync(join(REF, "births.json"), "utf8")).births;
const ASOF = "2026-11-30T12:00:00Z";
const responseOf = (b: Birth): ChartResponse =>
  calculateChartResponse(
    { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
    { asOf: ASOF },
  );
const sampleResult = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: ASOF },
);
const sample: ChartOwner = { kind: "sample" };
const texts = (ops: ImageOp[]) => ops.filter((o): o is TextOp => o.op === "text");
const tagged = (ops: ImageOp[], tag: string) => texts(ops).filter((o) => o.tag === tag);
const num = (s: string) => Number(s);
const unescape = (s: string) => s.replace(/&#x27;/g, "'").replace(/&amp;/g, "&");

/** The drawing steps of one chart in the image (between its translate/scale and its restore). */
function chartOps(ops: ImageOp[], index: number): ImageOp[] {
  // The charts' scale (480 / 400); the logo's Mark at the top has its own (30 / 120).
  const starts = ops.flatMap((o, i) => (o.op === "scale" && o.k === IMAGE_LAYOUT.chartSize / 400 ? [i] : []));
  const from = starts[index]!;
  let depth = 1;
  let i = from + 1;
  for (; i < ops.length && depth > 0; i++) {
    if (ops[i]!.op === "save") depth++;
    if (ops[i]!.op === "restore") depth--;
  }
  return ops.slice(from + 1, i - 1);
}

/** Planet labels of a live drawing: [code, text, x, y, size], absolute in drawing units. */
function liveLabels(chart: ChartResponse["chart"], kind: ChartKind, style: ChartStyleName): [string, string, number, number, number][] {
  const props = { chart, kind, label: "x", t: en.chart };
  if (style === "north") {
    const html = renderToStaticMarkup(createElement(NorthChart, props));
    return [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)" font-weight="\d+" class="[^"]+" data-code="(\w+)">([^<]*)<\/text>/g)].map((m) => [m[4]!, unescape(m[5]!), num(m[1]!), num(m[2]!), num(m[3]!)]);
  }
  const html = renderToStaticMarkup(createElement(SouthChart, { ...props, centre: chartCentreName(kind, en.chart) }));
  const out: [string, string, number, number, number][] = [];
  for (const g of html.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)" data-sign="\d+" data-house="\d+">(.*?)<\/g>/g)) {
    for (const m of g[3]!.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)" font-weight="\d+" class="[^"]+" data-code="(\w+)">([^<]*)<\/text>/g)) {
      out.push([m[4]!, unescape(m[5]!), num(g[1]!) + num(m[1]!), num(g[2]!) + num(m[2]!), num(m[3]!)]);
    }
  }
  return out;
}

/** The sign whose box (South) is the live drawing's 1st house, and the live centre text. */
function liveSouthLagnaAndCentre(chart: ChartResponse["chart"], kind: ChartKind) {
  const html = renderToStaticMarkup(createElement(SouthChart, { chart, kind, label: "x", t: en.chart, centre: chartCentreName(kind, en.chart) }));
  const lagna = /<g transform="translate\(([\d.]+) ([\d.]+)\)" data-sign="(\d+)" data-house="1"><rect[^>]*class="chart-lagna-fill"/.exec(html);
  const centre = /data-centre="name"[^>]*>(.*?)<\/text>/.exec(html)![1]!.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return { x: num(lagna![1]!), y: num(lagna![2]!), centre };
}

describe("the image's charts match the live drawings (29 births × South/North × three second charts)", () => {
  const SECONDS: SecondKind[] = ["d9", "d10", "transits"];
  for (const b of births) {
    it(`${b.id}`, () => {
      const result = responseOf(b);
      for (const style of ["south", "north"] as const) {
        for (const second of SECONDS) {
          const model = chartImageModel({ result, birth: SAMPLE_BIRTH, owner: sample, second, style, t: en });
          const ops = chartImageOps(model);
          expect(model.charts.map((c) => c.kind)).toEqual(["d1", second]);
          for (const [i, kind] of (["d1", second] as const).entries()) {
            const chart = chartForKind(result, kind);
            const mine = chartOps(ops, i);
            const planets = texts(mine)
              .filter((o) => o.tag?.startsWith(`planet:${i}:`))
              .map((o) => [o.tag!.split(":")[2]!, o.text, o.x, o.y, o.size] as const);
            const live = liveLabels(chart, kind, style);
            expect(planets.length, `${style} ${kind}`).toBe(10);
            expect(planets.map((p) => [p[0], p[1]]).sort()).toEqual(live.map((p) => [p[0], p[1]]).sort());
            for (const [code, text, x, y, size] of live) {
              const p = planets.find((q) => q[0] === code)!;
              expect(p[1]).toBe(text);
              expect(p[2]).toBeCloseTo(x, 1);
              expect(p[3]).toBeCloseTo(y, 1);
              expect(p[4]).toBe(size);
            }
            // "(R)" exactly as live, never on Rahu/Ketu/Lagna
            for (const p of planets) if (["Ra", "Ke", "La"].includes(p[0])) expect(p[1]).not.toContain("(R)");
            // "La" in accent, 600
            const la = texts(mine).find((o) => o.tag === `planet:${i}:La`)!;
            expect([la.colour, la.weight, la.text]).toEqual(["accent-text", 600, "La"]);
            if (style === "south") {
              const live = liveSouthLagnaAndCentre(chart, kind);
              const tint = mine.filter((o) => o.op === "fillRect" && o.colour === "accent-soft");
              expect(tint).toEqual([{ op: "fillRect", x: live.x, y: live.y, w: CELL, h: CELL, colour: "accent-soft" }]);
              expect(mine.some((o) => o.op === "strokePath" && o.colour === "accent" && o.d.startsWith(`M${live.x} ${live.y + 26}`))).toBe(true);
              expect(texts(mine).filter((o) => o.tag?.startsWith(`centre:${i}:`)).map((o) => o.text).join(" ")).toBe(live.centre);
              // sign names and house ordinals of all twelve boxes
              expect(texts(mine).filter((o) => o.tag?.startsWith(`sign:${i}:`)).map((o) => o.text).sort()).toEqual([...en.chart.signs].sort());
              expect(texts(mine).filter((o) => o.tag?.startsWith(`house:${i}:`)).map((o) => o.text).sort()).toEqual([...en.chart.southChart.ordinals].sort());
            } else {
              expect(mine.filter((o) => o.op === "fillPath" && o.colour === "accent-soft")).toHaveLength(1);
              expect(texts(mine).some((o) => o.tag?.startsWith("centre"))).toBe(false); // North: no centre text
              const html = renderToStaticMarkup(createElement(NorthChart, { chart, kind, label: "x", t: en.chart }));
              const liveSigns = [...html.matchAll(/<g data-house="(\d+)" data-sign="(\d+)"><text x="([\d.]+)" y="([\d.]+)"[^>]*>(\w+)<\/text>/g)].map((m) => [m[5], num(m[3]!), num(m[4]!)]);
              expect(liveSigns).toHaveLength(12);
              const mySigns = texts(mine).filter((o) => o.tag?.startsWith(`sign:${i}:`)).map((o) => [o.text, o.x, o.y]);
              expect(mySigns).toEqual(liveSigns);
            }
          }
        }
      }
    });
  }

  it("the transit chart is today's sky with the birth Lagna, as the live drawing (transitChart)", () => {
    const model = chartImageModel({ result: sampleResult, birth: SAMPLE_BIRTH, owner: sample, second: "transits", style: "south", t: en });
    expect(model.charts[1].chart.bodies.Sa.sign).toBe(sampleResult.transits.positions.Sa.sign);
    expect(model.charts[1].chart.bodies.La.sign).toBe(sampleResult.chart.bodies.La.sign);
    expect(model.charts[1].centre!.text).toBe("Transits");
  });
});

describe("the image's words and layout", () => {
  const profile = { kind: "profile" as const, id: "p", edit: false };
  const modelFor = (owner: ChartOwner, birth: BirthInputs = SAMPLE_BIRTH, result = sampleResult) =>
    chartImageModel({ result, birth, owner, second: "d9", style: "south", t: en });

  it("the chart's name: the profile's name, 'My chart' without one, 'Sample chart' for the sample", () => {
    expect(modelFor(chartOwner(profile, "Meera", "My chart")).name).toBe("Meera");
    expect(modelFor(chartOwner(profile, "", "My chart")).name).toBe("My chart");
    expect(modelFor(chartOwner(profile, "My chart", "My chart")).name).toBe("My chart");
    expect(modelFor(sample).name).toBe("Sample chart");
    expect(modelFor(sample).brand).toBe("Jathag");
  });

  it("the details line exactly as the details bar: place; 'Near …' or coordinates with the offset for typed coordinates", () => {
    expect(modelFor(sample).details).toBe("14 Aug 1992 · 6:45 AM · Chennai, Tamil Nadu, India");
    const typed = calculateChartResponse({ date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } }, { asOf: ASOF });
    const near: BirthInputs = { ...SAMPLE_BIRTH, where: { kind: "manual", manual: { lat: "13.0878", lng: "80.2785", near: "Chennai, Tamil Nadu, India" } } };
    const plain: BirthInputs = { ...SAMPLE_BIRTH, where: { kind: "manual", manual: { lat: "13.0878", lng: "80.2785", near: null } } };
    const nearLine = modelFor(chartOwner(profile, "Meera", "My chart"), near, typed).details;
    expect(nearLine).toBe("14 Aug 1992 · 6:45 AM · Near Chennai, Tamil Nadu, India · UTC+5:30");
    expect(nearLine).toBe(`${detailsLine(near, en)} · ${typedOffsetLine(typed)}`);
    const plainLine = modelFor(chartOwner(profile, "Meera", "My chart"), plain, typed).details;
    expect(plainLine).toBe(`${detailsLine(plain, en)} · UTC+5:30`);
    expect(plainLine).toMatch(/^14 Aug 1992 · 6:45 AM · 13°.*N · 80°.*E · UTC\+5:30$/);
    expect(plainLine).not.toContain("Near");
  });

  it("index and bottom lines, word for word; the file name", () => {
    const m = modelFor(sample);
    expect(m.index).toBe("La Lagna · Su Sun · Mo Moon · Ma Mars · Me Mercury · Ju Jupiter · Ve Venus · Sa Saturn · Ra Rahu · Ke Ketu · (R) retrograde. Houses count from the Lagna, the 1st house.");
    expect(m.bottom).toBe("jathag.com · Sidereal · Lahiri · Whole-sign houses");
    expect(m.fileName).toBe("jathag_sample_14081992.png");
    const ops = chartImageOps(m);
    expect(tagged(ops, "index:0").length + tagged(ops, "index:1").length).toBeGreaterThanOrEqual(1);
    expect(texts(ops).filter((o) => o.tag?.startsWith("index:")).map((o) => o.text).join(" ")).toBe(m.index);
    expect(tagged(ops, "bottom")[0]!.text).toBe(m.bottom);
  });

  it("sizes and places (board ChartImage): 1080 × 1350, Fraunces 30 / 44, 20 / 16 / 15 px muted, two 480 px charts 24 px apart, all inside", () => {
    const ops = chartImageOps(modelFor(sample));
    expect([IMAGE_WIDTH, IMAGE_HEIGHT]).toEqual([1080, 1350]);
    expect(ops[0]).toEqual({ op: "fillRect", x: 0, y: 0, w: 1080, h: 1350, colour: "bg" });
    const brand = tagged(ops, "brand")[0]!;
    const name = tagged(ops, "name")[0]!;
    expect([brand.font, brand.size, brand.colour, name.font, name.size, name.colour]).toEqual(["display", 30, "accent", "display", 44, "ink"]);
    expect([tagged(ops, "details:0")[0]!.size, tagged(ops, "index:0")[0]!.size, tagged(ops, "bottom")[0]!.size]).toEqual([20, 16, 15]);
    for (const t of ["details:0", "index:0", "bottom"]) expect(tagged(ops, t)[0]!.colour).toBe("muted");
    const translates = ops.filter((o) => o.op === "translate" && o.x === 300) as { y: number }[];
    expect(translates.map((t) => t.y)).toEqual([202, 706]);
    expect(ops.filter((o) => o.op === "scale").map((o) => (o as { k: number }).k)).toEqual([0.25, 1.2, 1.2]);
    expect(tagged(ops, "bottom")[0]!.y).toBeLessThan(IMAGE_HEIGHT - 40);
    for (const o of texts(ops)) if (o.tag && /^(name|details|index|bottom)/.test(o.tag)) expect([o.x, o.align]).toEqual([540, "center"]);
    // A long place takes a second details line and everything moves down, still inside the image.
    const long: BirthInputs = { ...SAMPLE_BIRTH, where: { kind: "place", place: { ...(SAMPLE_BIRTH.where as Extract<BirthInputs["where"], { kind: "place" }>).place, label: "Thiruvananthapuram Cantonment Village Panchayat, Thiruvananthapuram District, Kerala, India" } } };
    const opsLong = chartImageOps(modelFor(sample, long));
    expect(tagged(opsLong, "details:1")).toHaveLength(1);
    expect(tagged(opsLong, "bottom")[0]!.y).toBeLessThan(IMAGE_HEIGHT - 20);
  });

  it("the logo lockup (D-278): the Mark 30 px from lib/logo.ts, then \"Jathag\" Fraunces 30, both accent, centred as a pair, before the name", () => {
    const ops = chartImageOps(modelFor(sample));
    const brand = tagged(ops, "brand")[0]!;
    const markAt = ops.findIndex((o) => o.op === "fillPath" && o.d === MARK_PATH);
    // save · translate · scale · five filled shapes (the star, four dots) · restore, then the word
    expect(ops.slice(markAt - 3, markAt)).toEqual([{ op: "save" }, { op: "translate", x: expect.any(Number), y: expect.any(Number) }, { op: "scale", k: 30 / 120 }]);
    expect(ops.slice(markAt, markAt + 5)).toEqual(markPaths().map((d) => ({ op: "fillPath", d, colour: "accent" })));
    expect(ops[markAt + 5]).toEqual({ op: "restore" });
    expect(ops.indexOf(brand)).toBe(markAt + 6);
    expect(ops.indexOf(brand)).toBeLessThan(ops.indexOf(tagged(ops, "name")[0]!));
    const at = ops[markAt - 2] as { x: number; y: number };
    const w = estimateWidth("Jathag", "display", 30, 400);
    expect(brand).toMatchObject({ font: "display", size: 30, colour: "accent", align: "left", x: at.x + 30 + 10 });
    // Centred as a pair: Mark + gap + word around the middle.
    expect(at.x + (30 + 10 + w) / 2).toBeCloseTo(540, 6);
    // The Mark sits in the word's 36 px line, vertically centred; the watermark is still last.
    expect(at.y).toBe(IMAGE_LAYOUT.top + (36 - 30) / 2);
    expect(texts(ops).at(-1)!.tag).toBe("watermark");
  });

  it("the watermark: last, on top of everything; Fraunces ~330 px, accent at 8 %, along the diagonal bottom left → top right", () => {
    const ops = chartImageOps(modelFor(sample));
    const lastText = texts(ops).at(-1)!;
    expect(lastText).toMatchObject({ tag: "watermark", text: "Jathag", font: "display", size: 330, colour: "accent", align: "center", baseline: "middle", x: 0, y: 0 });
    expect(ops.slice(-6)).toEqual([
      { op: "save" },
      { op: "translate", x: 540, y: 675 },
      { op: "rotate", angle: watermarkAngle() },
      { op: "alpha", value: 0.08 },
      lastText,
      { op: "restore" },
    ]);
    expect((watermarkAngle() * 180) / Math.PI).toBeCloseTo(-51.34, 1);
    expect(IMAGE_LAYOUT.watermark).toEqual({ size: 330, opacity: 0.08 });
  });

  it("the pop-up's line names the second chart shown", () => {
    expect(imageCardLine("d9", en)).toBe("Rasi and Navamsa in one picture, ready to share.");
    expect(imageCardLine("d10", en)).toBe("Rasi and Dasamsa in one picture, ready to share.");
    expect(imageCardLine("transits", en)).toBe("Rasi and Transits (today) in one picture, ready to share.");
    expect(secondChartShortName("d24", en.chart)).toBe("Chaturvimsamsa");
  });
});

// ---- Light theme, painting, fonts, no requests --------------------------------------------------------

const tokens = JSON.parse(readFileSync(join(WEB, "../../docs/design/tokens.json"), "utf8")) as { color: { tokens: { name: string; value: { light: string; dark: string } }[] } };
const token = (name: string) => tokens.color.tokens.find((t) => t.name === name)!.value;

function recordingCtx() {
  const calls: { name: string; args: unknown[] }[] = [];
  const ctx = new Proxy(
    {},
    {
      get: (_, k: string) => (k === "measureText" ? (s: string) => ({ width: s.length * 8 }) : (...args: unknown[]) => void calls.push({ name: k, args })),
      set: (_, k: string, v) => (calls.push({ name: `=${k}`, args: [v] }), true),
    },
  );
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const FAMILIES = { display: "'Fraunces', 'Fraunces Fallback'", body: "'Figtree', 'Figtree Fallback'" };

function fakeEnv(load: FontFaceSet["load"] = async () => [{ status: "loaded" } as FontFace]) {
  const rec = recordingCtx();
  const loads: string[] = [];
  const canvas = { width: 0, height: 0, getContext: () => rec.ctx, toBlob: (cb: (b: Blob | null) => void) => cb(new Blob(["png"], { type: "image/png" })) };
  const env: ImageEnv = {
    createCanvas: () => canvas as unknown as HTMLCanvasElement,
    fonts: { load: async (spec: string, text?: string) => (loads.push(spec), load(spec, text)) },
    families: FAMILIES,
    makePath: (d) => ({ d }) as unknown as Path2D,
  };
  return { env, rec, loads, canvas };
}

describe("always the light theme", () => {
  it("the image's colours are the light design tokens", () => {
    for (const [name, value] of Object.entries(IMAGE_COLOURS)) expect(value, name).toBe(token(name).light);
  });

  it("painting uses only light colours, whatever the site's theme (nothing reads the page's theme or colours)", () => {
    const { rec, env } = fakeEnv();
    for (const style of ["south", "north"] as const) paintOps(rec.ctx, chartImageOps(chartImageModel({ result: sampleResult, birth: SAMPLE_BIRTH, owner: sample, second: "transits", style, t: en })), env);
    const colours = new Set(rec.calls.filter((c) => c.name === "=fillStyle" || c.name === "=strokeStyle").map((c) => c.args[0] as string));
    const light = new Set(Object.values(IMAGE_COLOURS));
    const dark = new Set(tokens.color.tokens.map((t) => t.value.dark));
    for (const c of colours) {
      expect(light.has(c as never), c).toBe(true);
      expect(dark.has(c), c).toBe(false);
    }
    const maker = source("components/chart-image-maker.ts").replace(/\/\/.*$/gm, "");
    expect(maker).not.toMatch(/data-theme|prefers-color-scheme|matchMedia|--card|--ink|--bg|--accent/);
    expect([...maker.matchAll(/getPropertyValue\("([^"]+)"\)/g)].map((m) => m[1])).toEqual(["--font-fraunces", "--font-body"]);
  });

  it("text is painted in Fraunces and Figtree (the page's own families), at the image's sizes", () => {
    const { rec, env } = fakeEnv();
    paintOps(rec.ctx, chartImageOps(chartImageModel({ result: sampleResult, birth: SAMPLE_BIRTH, owner: sample, second: "d9", style: "south", t: en })), env);
    const fonts = new Set(rec.calls.filter((c) => c.name === "=font").map((c) => c.args[0]));
    expect(fonts).toContain(`400 44px ${FAMILIES.display}`);
    expect(fonts).toContain(`400 30px ${FAMILIES.display}`);
    expect(fonts).toContain(`400 330px ${FAMILIES.display}`);
    expect(fonts).toContain(`400 20px ${FAMILIES.body}`);
    expect(fonts).toContain(`500 17px ${FAMILIES.body}`);
    expect(fonts).toContain(`600 17px ${FAMILIES.body}`);
    for (const f of fonts) expect(f).toMatch(/'(Fraunces|Figtree)'/);
  });
});

describe("fonts and making the image", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const build = () => chartImageOps(chartImageModel({ result: sampleResult, birth: SAMPLE_BIRTH, owner: sample, second: "d9", style: "north", t: en }));

  it("every font is loaded by its own name (not the fallback) before painting", async () => {
    const { env, loads } = fakeEnv();
    await loadImageFonts(build(), env);
    expect(primaryFamily(FAMILIES.display)).toBe("'Fraunces'");
    expect(loads.every((l) => !l.includes("Fallback"))).toBe(true);
    expect(loads.some((l) => l.startsWith("400 ") && l.endsWith("'Fraunces'"))).toBe(true);
    for (const w of [400, 500, 600]) expect(loads.some((l) => l.startsWith(`${w} `) && l.endsWith("'Figtree'"))).toBe(true);
    expect(fontsUsed(build()).map((f) => `${f.font} ${f.weight}`).sort()).toEqual(["body 400", "body 500", "body 600", "display 400"]);
  });

  it("a font that cannot be had stops the image (no fallback font, nothing saved)", async () => {
    await expect(loadImageFonts(build(), fakeEnv(async () => []).env)).rejects.toBeInstanceOf(ImageFontError);
    await expect(loadImageFonts(build(), fakeEnv(async () => [{ status: "error" } as FontFace]).env)).rejects.toBeInstanceOf(ImageFontError);
    const { env } = fakeEnv();
    await expect(loadImageFonts(build(), { ...env, families: { ...FAMILIES, body: "" } })).rejects.toBeInstanceOf(ImageFontError);
    const blank = fakeEnv(async () => []);
    await expect(makeChartImage(() => build(), blank.env)).rejects.toBeInstanceOf(ImageFontError);
    expect(blank.rec.calls.some((c) => c.name === "fillText")).toBe(false);
  });

  it("making and saving the image makes NO request (fetch, XMLHttpRequest, sendBeacon, WebSocket, Image)", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.fn();
    const xhr = vi.fn();
    const beacon = vi.fn();
    const ws = vi.fn();
    const img = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubGlobal("XMLHttpRequest", xhr);
    vi.stubGlobal("WebSocket", ws);
    vi.stubGlobal("Image", img);
    vi.stubGlobal("navigator", { sendBeacon: beacon });
    const { env, canvas, rec } = fakeEnv();
    const model = chartImageModel({ result: sampleResult, birth: SAMPLE_BIRTH, owner: sample, second: "d9", style: "south", t: en });
    const blob = await makeChartImage((m) => chartImageOps(model, m), env);
    expect([canvas.width, canvas.height]).toEqual([1080, 1350]);
    expect(rec.calls.filter((c) => c.name === "fillText").length).toBeGreaterThan(40);
    const link = { href: "", download: "", rel: "", style: {} as Record<string, string>, click: vi.fn(), remove: vi.fn() };
    const doc = { createElement: () => link, body: { appendChild: vi.fn() } } as unknown as Document;
    saveBlob(blob, model.fileName, doc);
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.download).toBe("jathag_sample_14081992.png");
    expect(link.href.startsWith("blob:")).toBe(true);
    vi.runAllTimers();
    for (const spy of [fetchSpy, xhr, beacon, ws, img]) expect(spy).not.toHaveBeenCalled();
    // and nothing in the image code can send anything
    for (const f of ["lib/chart-image.ts", "components/chart-image-maker.ts", "app/download-button.tsx", "lib/download-name.ts"]) {
      expect(source(f).replace(/\/\/.*$/gm, ""), f).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Image\(|localStorage|sessionStorage|cookie|browserStore|history\.|https?:\/\//);
    }
  });
});
