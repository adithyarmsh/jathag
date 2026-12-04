// The transit chart (step 0.6.3.3.2, D-208, spec §6.3, §7.3, §7.5, FR-CH-05): "Transits (today)" in the
// second chart's list, today's planets drawn with the BIRTH Lagna as the 1st house.
// 1. All 29 reference births through the chart API (each at its own calculation moment, so the planets'
//    places and retrograde flags differ from birth to birth): every graha drawn in its
//    `transits.positions` sign, (R) exactly where `retrograde` is true and never on Rahu/Ketu, the Lagna
//    marks on the natal Lagna sign, every house number equal to the D1's and to `houseFromLagna`; South
//    and North. The boxes' buttons start with "Transits"; each box's planets are the D1 house card's
//    "In today's sky" rows of the same house.
// 2. The list (three groups, 20 entries, still opening on Navamsa), the note, the guide sentence, the
//    screen-reader sentence and the wiring that opens the D1 house card at "In today's sky".
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { BirthChartSection, ChartColumnTitle, ChartDrawing } from "../app/birth-chart-section";
import {
  chartAriaLabel,
  chartCentreName,
  chartTitle,
  DEFAULT_SECOND,
  SECOND_CHART_GROUPS,
  signIn,
  transitChart,
  type BodyCode,
  type SecondKind,
} from "./drawn-chart";
import { birthClockFormatter } from "./date-format";
import { boxBodiesText, houseCardView } from "./house-card";
import { GRAHA_ORDER, listContext } from "./list-context";
import { northChartHouses } from "./north-chart";
import { southChartBoxes } from "./south-chart";

const WEB = join(import.meta.dirname, "..");
const REF = join(WEB, "../../tests/reference");
type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = JSON.parse(readFileSync(join(REF, "births.json"), "utf8")).births;
const DAY = 86_400_000;
/** A different calculation moment per birth (every 41 days from 30 Nov 2026), so retrograde varies. */
const asOfFor = (i: number) => new Date(Date.parse("2026-11-30T12:00:00Z") + i * 41 * DAY).toISOString();
const responseOf = (b: Birth, i: number): ChartResponse =>
  calculateChartResponse(
    { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
    { asOf: asOfFor(i) },
  );
const R = en.chart.southChart.retrogradeMark;
const skyDateOf = (res: ChartResponse) => birthClockFormatter(res.clock.utcOffsetSeconds, en.lists.monthsShort)(res.transits.asOf);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("all 29 reference births: the transit chart = transits.positions over the birth houses (test 1)", () => {
  const all = births.map((b, i) => [b.id, responseOf(b, i)] as const);
  let retroSeen = 0;

  it("covers 29 births", () => expect(births).toHaveLength(29));

  it.each(all)("%s", (id, res) => {
    const sky = transitChart(res);
    const pos = res.transits.positions;
    const natalLagna = res.chart.bodies.La.sign;
    // the birth chart itself is untouched: the Lagna is the same object, the grahas are new copies
    expect(sky.bodies.La).toBe(res.chart.bodies.La);
    for (const g of GRAHA_ORDER) expect(sky.bodies[g]).not.toBe(res.chart.bodies[g]);
    for (const style of ["south", "north"] as const) {
      const boxes =
        style === "south"
          ? southChartBoxes(sky, en.chart, "transits").map((b) => ({ sign: b.sign, house: b.house, isLagna: b.isLagna, bodies: b.bodies }))
          : northChartHouses(sky, en.chart, "transits").map((h) => ({ sign: h.sign, house: h.house, isLagna: h.isLagna, bodies: h.bodies }));
      const d1 =
        style === "south"
          ? southChartBoxes(res.chart, en.chart, "d1").map((b) => [b.sign, b.house])
          : northChartHouses(res.chart, en.chart, "d1").map((h) => [h.sign, h.house]);
      // every ordinal equals the D1's (same sign in the same place, same house number)
      expect(boxes.map((b) => [b.sign, b.house]), `${id} ${style} houses`).toEqual(d1);
      // the Lagna marks on the natal Lagna sign, and "La" only there
      expect(boxes.filter((b) => b.isLagna).map((b) => b.sign), `${id} ${style} lagna`).toEqual([natalLagna]);
      expect(boxes.filter((b) => b.bodies.some((x) => x.code === "La")).map((b) => b.sign)).toEqual([natalLagna]);
      for (const g of GRAHA_ORDER) {
        const box = boxes.find((b) => b.bodies.some((x) => x.code === g))!;
        expect(box.sign, `${id} ${style} ${g} sign`).toBe(pos[g].sign);
        expect(box.house, `${id} ${style} ${g} house`).toBe(pos[g].houseFromLagna);
        const label = box.bodies.find((x) => x.code === g)!;
        const wantR = pos[g].retrograde && g !== "Ra" && g !== "Ke";
        expect(label.retrograde, `${id} ${style} ${g} (R)`).toBe(wantR);
        expect(label.text).toBe(wantR ? `${en.chart.abbreviations[g]} ${R}` : en.chart.abbreviations[g]);
        if (wantR && style === "south") retroSeen++;
      }
      // nothing else in the boxes: ten bodies, each once
      expect(boxes.flatMap((b) => b.bodies.map((x) => x.code)).sort()).toEqual([...(["La", ...GRAHA_ORDER] as BodyCode[])].sort());
    }
    // Rahu and Ketu are always retrograde in the data but never marked
    expect(pos.Ra.retrograde && pos.Ke.retrograde).toBe(true);
    // signIn for "transits" reads the transit chart
    for (const g of GRAHA_ORDER) expect(signIn(sky, g, "transits")).toBe(pos[g].sign);
    expect(signIn(sky, "La", "transits")).toBe(natalLagna);

    // the hidden house buttons: "Transits 1st house, Leo: Lagna, Jupiter"; the D1 house card's "In today's
    // sky" lists the same planets as the box
    const ctx = listContext(res, en);
    for (let h = 1; h <= 12; h++) {
      const name = boxBodiesText(sky, "transits", h, en);
      expect(name).toMatch(new RegExp(`^Transits ${en.chart.southChart.ordinals[h - 1]} house, `));
      const inBox = GRAHA_ORDER.filter((g) => pos[g].houseFromLagna === h);
      const card = houseCardView("d1", h, ctx);
      expect(card.sky!.rows.map((r) => r.code), `${id} house ${h} sky`).toEqual(inBox);
    }
  });

  it("the births' calculation moments include retrograde planets, so (R) is really tested", () => {
    expect(retroSeen).toBeGreaterThan(10);
  });
});

describe("the list, the note, the guide and the screen-reader sentence (test 2)", () => {
  const res = responseOf(births[0]!, 0);
  const BIRTH = { dateTime: "14 Aug 1992, 6:45 AM", place: "Chennai, Tamil Nadu, India" };
  const html = renderToStaticMarkup(createElement(BirthChartSection, { result: res, birth: BIRTH, heading: "Sample chart", place: "Chennai", t: en }));
  const date = skyDateOf(res);

  it("three groups in order, 20 entries, Today's sky with Transits (today) first (D-211); still opening on Navamsa", () => {
    expect(SECOND_CHART_GROUPS.map((g) => g.id)).toEqual(["sky", "shodashavarga", "additional"]);
    expect(SECOND_CHART_GROUPS.flatMap((g) => g.kinds)).toHaveLength(20);
    expect(SECOND_CHART_GROUPS[0]!.kinds).toEqual(["transits"]);
    expect(DEFAULT_SECOND).toBe("d9");
    expect(chartTitle("transits", en.chart)).toBe("Transits (today)");
    expect(chartCentreName("transits", en.chart)).toBe("Transits");
    expect(en.chartPage.chart.titles.groupSky).toBe("Today's sky");
    // both lists (wide title, phone ▾) start with the group; the Navamsa is selected in both
    expect(html.match(/<select[^>]*><optgroup label="Today&#x27;s sky"><option value="transits">Transits \(today\)<\/option><\/optgroup>/g)).toHaveLength(2);
    expect(html.match(/<option value="d9" selected="">/g)).toHaveLength(2);
    expect(html).not.toMatch(/value="transits" selected/);
    // the right column shows the Navamsa, not the transit chart
    expect(html).toMatch(/data-chart="d9" data-column="second"/);
  });

  it("the muted text beside the wide dropdown: \"today's sky over your houses\" for Transits, \"read alongside your main chart\" for every other chart (D-209)", () => {
    const sub = (k: SecondKind) => {
      const col = renderToStaticMarkup(createElement(ChartColumnTitle, { kind: k, t: en }));
      return /<span id="[^"]+" class="chart-col-sub pair-only">([^<]*)<\/span>/.exec(col)![1]!.replace(/&#x27;/g, "'");
    };
    expect(sub("transits")).toBe("today's sky over your houses");
    for (const k of SECOND_CHART_GROUPS.flatMap((g) => g.kinds).filter((k) => k !== "transits")) expect(sub(k), k).toBe("read alongside your main chart");
    // the page opens on Navamsa, so the rendered section shows the usual text
    expect(html).toContain('class="chart-col-sub pair-only">read alongside your main chart</span>');
  });

  it("the gold note, with the calculation date on the clock at birth, one more note in each stack", () => {
    expect(date).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
    const note = `Transits (today). Where the planets are on ${date}, laid over your houses: the 1st house is your birth Lagna. The slow planets, Saturn, Jupiter, Rahu and Ketu, shape the longer stretches.`;
    expect(text(html).split(note)).toHaveLength(4); // three stacks
    expect(html).toContain(`<strong class="font-semibold">Transits (today).</strong> Where the planets are on ${date},`);
    expect(en.chartPage.chart.transitsNotice).toBe(
      "[Transits (today).] Where the planets are on {date}, laid over your houses: the 1st house is your birth Lagna. The slow planets, Saturn, Jupiter, Rahu and Ketu, shape the longer stretches.",
    );
  });

  it("the guide card's two wordings of \"The switches\" end with the Transits sentence", () => {
    const s = " Transits (today), in the same list, shows where the planets are today, with your birth Lagna as the 1st house.";
    expect(en.guide.sections.switches.text.endsWith(s)).toBe(true);
    expect(en.guide.sections.switches.textWide.endsWith(s)).toBe(true);
  });

  it("the screen-reader sentence names today's sky with the date, the birth Lagna as the 1st house", () => {
    const sky = transitChart(res);
    for (const style of ["south", "north"] as const) {
      const label = chartAriaLabel(sky, "transits", style, BIRTH, en.chart, date);
      expect(label.startsWith(`${style === "south" ? "South Indian" : "North Indian"} chart of today's sky, ${date}: where the planets are on that day, with your birth Lagna as the 1st house. Lagna in ${en.chart.signs[res.chart.bodies.La.sign - 1]}, the 1st house`)).toBe(true);
      expect(label.endsWith("The Transits section below lists today's positions in words.")).toBe(true);
      expect(label).not.toContain(BIRTH.dateTime);
      const drawn = renderToStaticMarkup(createElement(ChartDrawing, { chart: sky, kind: "transits", style, birth: BIRTH, t: en, skyDate: date }));
      expect(drawn).toContain(`chart of today&#x27;s sky, ${date}`);
      if (style === "south") expect(drawn).toContain(">Transits</text>");
    }
  });

  it("a box opens the D1 house card of the same house, with \"In today's sky\" scrolled into view (no card kind of its own)", () => {
    const boxes = readFileSync(join(WEB, "app/chart-boxes.tsx"), "utf8");
    expect(boxes).toMatch(/const sky = kind === "transits";\s+host\.openHouse\(\{\s+kind: sky \? "d1" : kind,\s+drawn: kind,\s+sky,\s+house,\s+origin: "box",/);
    // the lifted box is the one of the drawing it was opened from
    expect(boxes).toContain('host.opened.drawn === kind');
    const host = readFileSync(join(WEB, "app/card-host.tsx"), "utf8");
    expect(host).toContain("drawn: req.drawn ?? req.kind, sky: req.sky ?? false");
    expect(host).toContain("focusSky={l.sky}");
    expect(host).not.toMatch(/what: "transitChart"|what: "sky"/);
    const card = readFileSync(join(WEB, "app/house-card.tsx"), "utf8");
    expect(card).toMatch(/if \(initialSky && skyRef\.current\) scrollIntoCard\(skyRef\.current\);/);
    expect(card).toContain('<section ref={skyRef} className="card-inner house-card-box house-card-sky');
  });

  it("nothing about the choice is stored or put in the address", () => {
    const section = readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8");
    expect(section).not.toMatch(/localStorage|browserStore|searchParams|pushState|replaceState/);
  });
});
