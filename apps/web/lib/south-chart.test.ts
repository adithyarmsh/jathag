// The South Indian chart (step 0.5.2, spec §7.1, D-101): fixed sign boxes, house ordinals from the
// chart's Lagna, labels that fit (the shrink rule), the centre (only "Rasi (D1)" / "Navamsa (D9)" since D-154; no Moon
// lines, D-129), no degrees in the boxes (D-108). Replaces the 0.3.2.1 tests of the provisional chart.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { TEXT_BOTTOM, TEXT_TOP, textWidthEm, MIN_FONT, type BodyCode, type BodyLabel } from "./drawn-chart";
import { chartOf } from "./chart-fixtures";
import {
  CELL,
  LAGNA_MARK,
  CENTRE_NAME_FONT,
  CENTRE_NAME_Y,
  CHART_SIZE,
  FONT_SIZES,
  HOUSE_FONT,
  HOUSE_POS,
  LABEL_AREA,
  layoutLabels,
  PLANET_FONT,
  SIGN_CELLS,
  SIGN_FONT,
  SIGN_POS,
  southChartBoxes,
} from "./south-chart";

const t = en.chart;
const CODES: BodyCode[] = ["La", "Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"];

function expectInside(layout: ReturnType<typeof layoutLabels>) {
  for (const l of layout.labels) {
    expect(l.x).toBeGreaterThanOrEqual(LABEL_AREA.x - 1e-9);
    expect(l.x + l.width).toBeLessThanOrEqual(LABEL_AREA.x + LABEL_AREA.width + 1e-9);
    expect(l.y - layout.fontSize * TEXT_TOP).toBeGreaterThanOrEqual(LABEL_AREA.y - 1e-9);
    expect(l.y + layout.fontSize * TEXT_BOTTOM).toBeLessThanOrEqual(LABEL_AREA.y + LABEL_AREA.height + 1e-9);
  }
}

describe("South Indian layout (D-101)", () => {
  it("puts the 12 fixed signs in the classic boxes", () => {
    const at = (col: number, row: number) => Object.entries(SIGN_CELLS).find(([, [c, r]]) => c === col && r === row)?.[0];
    const name = (col: number, row: number) => t.signs[Number(at(col, row)) - 1];
    expect([0, 1, 2, 3].map((c) => name(c, 0))).toEqual(["Pisces", "Aries", "Taurus", "Gemini"]);
    expect([1, 2].map((r) => name(3, r))).toEqual(["Cancer", "Leo"]);
    expect([3, 2, 1, 0].map((c) => name(c, 3))).toEqual(["Virgo", "Libra", "Scorpio", "Sagittarius"]);
    expect([2, 1].map((r) => name(0, r))).toEqual(["Capricorn", "Aquarius"]);
    for (const [c, r] of [[1, 1], [2, 1], [1, 2], [2, 2]]) expect(at(c!, r!)).toBeUndefined();
    expect(Object.keys(SIGN_CELLS)).toHaveLength(12);
  });

  it("400 × 400 units, sizes as the spec (planets 17, sign names 11 since the 0.5.5 fix round, ordinals 10)", () => {
    expect(CHART_SIZE).toBe(400);
    expect(CELL).toBe(100);
    expect([PLANET_FONT, SIGN_FONT, HOUSE_FONT]).toEqual([17, 11, 10]);
    expect(FONT_SIZES[0]).toBe(17);
    expect(FONT_SIZES.at(-1)).toBe(MIN_FONT);
    // Sign name bottom-left, ordinal top-right, the label area between them
    expect(SIGN_POS.y - SIGN_FONT * 0.76).toBeGreaterThanOrEqual(LABEL_AREA.y + LABEL_AREA.height);
    expect(HOUSE_POS.y + HOUSE_FONT * 0.22).toBeLessThanOrEqual(LABEL_AREA.y);
  });

  it("houses run 1–12 clockwise from the Lagna's box, for every Lagna, in D1 and D9", () => {
    const ring = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1]];
    for (let lagna = 1; lagna <= 12; lagna++) {
      for (const kind of ["d1", "d9"] as const) {
        const other = ((lagna + 4) % 12) + 1;
        const chart = chartOf({ La: kind === "d1" ? { d1: lagna, d9: other } : { d1: other, d9: lagna } });
        const boxes = southChartBoxes(chart, t, kind);
        const lagnaBox = boxes.find((b) => b.isLagna)!;
        expect(lagnaBox.sign).toBe(lagna);
        expect(lagnaBox.houseLabel).toBe("1st");
        const cells = ring.map(([c, r]) => boxes.find((b) => b.col === c && b.row === r)!);
        const start = cells.indexOf(lagnaBox);
        for (let i = 0; i < 12; i++) expect(cells[(start + i) % 12]!.house).toBe(i + 1);
        expect(cells[(start + 11) % 12]!.houseLabel).toBe("12th");
      }
    }
  });

  it("no degrees in any box, whatever the chart (D-108)", () => {
    const boxes = southChartBoxes(chartOf(Object.fromEntries(CODES.map((c, i) => [c, { d1: (i % 12) + 1, r: true }]))), t);
    for (const b of boxes) for (const l of b.layout.labels) expect(l.text).not.toMatch(/\d|°/);
  });
});

describe("the shrink rule (D-143 item 7)", () => {
  const label = (code: BodyCode, r = false): BodyLabel => ({ code, retrograde: r, text: r ? `${code} (R)` : code });
  // Widest real labels: (R) on every graha that can be retrograde (never Su, Mo; never shown on Ra, Ke)
  const worst = CODES.map((c) => label(c, ["Ma", "Me", "Ju", "Ve", "Sa"].includes(c)));

  it("one or two planets keep the full 17 units, two per line; La on its own first line", () => {
    expect(layoutLabels([label("Su")]).fontSize).toBe(17);
    const two = layoutLabels([label("Su"), label("Me")]);
    expect(two.fontSize).toBe(17);
    expect(two.rows).toBe(1);
    const lagna = layoutLabels([label("La"), label("Ju"), label("Ve")]);
    expect(lagna.fontSize).toBe(17);
    expect(lagna.rows).toBe(2);
    expect(lagna.labels[0]!.code).toBe("La");
    expect(lagna.labels[1]!.y).toBeGreaterThan(lagna.labels[0]!.y);
    expectInside(lagna);
  });

  it("fits every count from 1 to 10 (even impossible ones), shrinking only as needed, never below 9.5", () => {
    let previous = Infinity;
    for (let n = 1; n <= 10; n++) {
      const layout = layoutLabels(worst.slice(0, n));
      expect(layout.labels).toHaveLength(n);
      expectInside(layout);
      expect(layout.fontSize).toBeLessThanOrEqual(previous);
      expect(layout.fontSize).toBeGreaterThanOrEqual(MIN_FONT);
      previous = layout.fontSize;
    }
  });

  it("labels of one row never overlap", () => {
    const layout = layoutLabels(worst);
    const byRow = new Map<number, typeof layout.labels>();
    for (const l of layout.labels) byRow.set(l.y, [...(byRow.get(l.y) ?? []), l]);
    for (const row of byRow.values()) for (let i = 1; i < row.length; i++) expect(row[i]!.x).toBeGreaterThanOrEqual(row[i - 1]!.x + row[i - 1]!.width);
  });
});

describe("the centre (spec §7.1, amended by D-148 item 3)", () => {
  it("only the chart's name, larger, on the middle of the chart", () => {
    expect(CENTRE_NAME_FONT).toBeGreaterThan(16); // was 16 for "Rasi chart (D-1)"
    expect(CENTRE_NAME_Y).toBeGreaterThan(CHART_SIZE / 2);
    expect(CENTRE_NAME_Y - CENTRE_NAME_FONT).toBeGreaterThan(CELL); // inside the centre block
    for (const name of [t.drawing.centreD1, t.drawing.centreD9]) expect(textWidthEm(name) * CENTRE_NAME_FONT).toBeLessThanOrEqual(2 * CELL - 16);
  });
});

// Step 0.5.5 fix round (founder's choice A, after D-161): the full sign names one step bigger, 11 units
// (9.0 px at 360 px, 9.8 px at 390 px; were 8.2 / 9.0). For all 29 reference births, D1 and D9, every box:
// the name stays inside its box and clear of the house ordinal, the Lagna diagonal and every planet label
// (estimated text boxes with the 10% width margin of drawn-chart.ts; real glyphs checked in the browser).
describe("full sign names at 11 units: room in every box of all 29 reference births (0.5.5 fix round)", () => {
  type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
  const births: Birth[] = JSON.parse(readFileSync(join(import.meta.dirname, "../../../tests/reference/births.json"), "utf8")).births;
  const overlap = (a: number[], b: number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!;
  const signRect = (name: string) => [SIGN_POS.x, SIGN_POS.y - SIGN_FONT * TEXT_TOP, SIGN_POS.x + textWidthEm(name) * SIGN_FONT, SIGN_POS.y + SIGN_FONT * TEXT_BOTTOM];

  it("rendered size: at least 9 px on a 360 px phone (328 px chart), about 9.8 px at 390 px", () => {
    expect((SIGN_FONT * 328) / CHART_SIZE).toBeGreaterThanOrEqual(9);
    expect(Math.round(((SIGN_FONT * 358) / CHART_SIZE) * 100) / 100).toBe(9.85);
  });

  it("every name inside its box with 4 units to spare, below the Lagna diagonal and the ordinal", () => {
    for (const name of t.signs) {
      const r = signRect(name);
      expect(r[2], name).toBeLessThanOrEqual(CELL - 4);
      expect(r[3], name).toBeLessThanOrEqual(CELL - 4);
      expect(r[0] + r[1], name).toBeGreaterThan(LAGNA_MARK); // the diagonal is x + y = LAGNA_MARK
    }
    for (const ord of t.southChart.ordinals) {
      const o = [HOUSE_POS.x - textWidthEm(ord) * HOUSE_FONT, HOUSE_POS.y - HOUSE_FONT * TEXT_TOP, HOUSE_POS.x, HOUSE_POS.y + HOUSE_FONT * TEXT_BOTTOM];
      for (const name of t.signs) expect(overlap(signRect(name), o), `${name} / ${ord}`).toBe(false);
    }
  });

  it.each(births.map((b) => [b.id, b] as const))("%s: no planet label touches the sign name (D1 and D9)", (_id, b) => {
    const res = calculateChartResponse(
      { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
      { asOf: "2026-11-30T12:00:00Z" },
    );
    for (const kind of ["d1", "d9"] as const) {
      for (const box of southChartBoxes(res.chart, t, kind)) {
        const sign = signRect(box.signName);
        for (const l of box.layout.labels) {
          const lr = [l.x, l.y - box.layout.fontSize * TEXT_TOP, l.x + l.width, l.y + box.layout.fontSize * TEXT_BOTTOM];
          expect(overlap(sign, lr), `${kind} ${box.signName} ${l.text}`).toBe(false);
          expect(sign[1]! - lr[3]!, `${kind} ${box.signName} ${l.text}: gap`).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });
});
