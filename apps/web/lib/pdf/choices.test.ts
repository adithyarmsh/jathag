// The download pop-up's PDF choices (step 0.8.4.2, spec §13.2, D-260, D-261): what is ticked on opening,
// the three-state box, the chips, Select all / Clear, the Mahadasha default and the rows' words.
import { describe, expect, it } from "vitest";
import type { ChartResponse } from "@jathag/api";
import en from "../../messages/en.json";
import type { Messages } from "../i18n";
import {
  ALL_HOUSES,
  ALL_MAHAS,
  ariaChecked,
  boxState,
  defaultMahas,
  initialChoices,
  mahaChips,
  pagesText,
  pressBox,
  sadeSatiDetail,
  selectAllOrClear,
  toggleChip,
  type PdfChoices,
} from "./choices";
import { BIRTHS, responseOf, sampleResult } from "./test-env";

const t = en as unknown as Messages;
const all = BIRTHS.map(responseOf);
const running = all.find((r) => r.transits.sadeSati.status.phase !== "none")!;
const notRunning = all.find((r) => r.transits.sadeSati.status.phase === "none")!;

/** The same chart with the calculation moment moved, so a different Mahadasha (or none) is running. */
function atMaha(r: ChartResponse, index: number | "after" | "before"): ChartResponse {
  const list = r.dashas.vimshottari.mahadashas;
  if (index === "after") return { ...r, dashas: { ...r.dashas, asOf: "2399-01-01T00:00:00Z", current: { ...r.dashas.current, mahadasha: null } } };
  if (index === "before") return { ...r, dashas: { ...r.dashas, asOf: "1800-01-01T00:00:00Z", current: { ...r.dashas.current, mahadasha: null } } };
  const m = list[index]!;
  return { ...r, dashas: { ...r.dashas, current: { ...r.dashas.current, mahadasha: { ...r.dashas.current.mahadasha!, lord: m.lord, path: [index] } } } } as ChartResponse;
}

describe("ticked when the pop-up opens", () => {
  it("Your chart in words always; Sade Sati only while one is running; nothing else, no chips", () => {
    expect(initialChoices(running)).toEqual({ readings: true, charts: [], on: { words: true, sadeSati: true, transits: false, panchanga: false, positions: false }, houses: [], dashas: [] });
    expect(initialChoices(notRunning).on.sadeSati).toBe(false);
    expect(initialChoices(notRunning).on.words).toBe(true);
  });

  it("the Sade Sati line: running 'Now: <phase> phase, until <date>'; none running 'Not running now · next from <year>'", () => {
    const a = sadeSatiDetail(running, t);
    expect(a.running).toBe(true);
    expect(a.text).toMatch(/^Now: (rising|peak|setting) phase, until \d{1,2} [A-Z][a-z]{2} \d{4}$/);
    const b = sadeSatiDetail(notRunning, t);
    expect(b.running).toBe(false);
    expect(b.text).toMatch(/^Not running now · next from \d{4}$/);
  });
});

describe("the three-state box (D-261)", () => {
  const start = initialChoices(sampleResult);
  it("Houses: empty → all 12 (the default) → none; partly chosen → all", () => {
    expect(boxState(start, "houses")).toBe("none");
    expect(ariaChecked("none")).toBe("false");
    const one = pressBox(start, "houses", sampleResult);
    expect(one.houses).toEqual(ALL_HOUSES);
    expect(boxState(one, "houses")).toBe("all");
    expect(ariaChecked("all")).toBe("true");
    const some = toggleChip(one, "houses", 5);
    expect(boxState(some, "houses")).toBe("some");
    expect(ariaChecked("some")).toBe("mixed");
    expect(pressBox(some, "houses", sampleResult).houses).toEqual(ALL_HOUSES);
    expect(pressBox(one, "houses", sampleResult).houses).toEqual([]);
  });

  it("Dasha periods: empty → the current Mahadasha and the next two (partly) → all → none", () => {
    const one = pressBox(start, "dashas", sampleResult);
    const cur = sampleResult.dashas.current.mahadasha!.path[0]!;
    expect(one.dashas).toEqual([cur, cur + 1, cur + 2]);
    expect(boxState(one, "dashas")).toBe("some");
    const two = pressBox(one, "dashas", sampleResult);
    expect(two.dashas).toEqual(ALL_MAHAS);
    expect(pressBox(two, "dashas", sampleResult).dashas).toEqual([]);
  });

  it("simple rows switch on and off; chips keep house / time order", () => {
    expect(pressBox(start, "transits", sampleResult).on.transits).toBe(true);
    expect(pressBox(pressBox(start, "transits", sampleResult), "transits", sampleResult).on.transits).toBe(false);
    let c: PdfChoices = start;
    for (const h of [9, 2, 7]) c = toggleChip(c, "houses", h);
    expect(c.houses).toEqual([2, 7, 9]);
    expect(toggleChip(c, "houses", 7).houses).toEqual([2, 9]);
  });

  it("one 'Select all' / 'Clear' button: Select all when not all are chosen, Clear when all are", () => {
    expect(selectAllOrClear(start, "houses")).toEqual({ label: "selectAll", next: { ...start, houses: ALL_HOUSES } });
    const full = { ...start, dashas: [...ALL_MAHAS] };
    expect(selectAllOrClear(full, "dashas")).toEqual({ label: "clear", next: { ...start, dashas: [] } });
    expect(en.chartPage.download.pdf.selectAll).toBe("Select all");
    expect(en.chartPage.download.pdf.clear).toBe("Clear");
  });
});

describe("the Mahadasha default and chips", () => {
  it("the current and the next two; fewer at the end of the cycle; the nearest three with none running", () => {
    for (const r of all) {
      const cur = r.dashas.current.mahadasha?.path[0];
      if (cur !== undefined) expect(defaultMahas(r)).toEqual([cur, cur + 1, cur + 2].filter((i) => i < 9));
    }
    expect(defaultMahas(atMaha(sampleResult, 7))).toEqual([7, 8]);
    expect(defaultMahas(atMaha(sampleResult, 8))).toEqual([8]);
    expect(defaultMahas(atMaha(sampleResult, "after"))).toEqual([6, 7, 8]);
    expect(defaultMahas(atMaha(sampleResult, "before"))).toEqual([0, 1, 2]);
  });

  it("nine chips in time order: the planet and '<start>–<end>' + ' · done' / ' · now' / ' · next'", () => {
    const chips = mahaChips(sampleResult, t);
    expect(chips.map((c) => c.index)).toEqual(ALL_MAHAS);
    expect(chips.map((c) => `${c.name} ${c.sub}`)).toEqual([
      "Mars 1986–1993 · done",
      "Rahu 1993–2011 · done",
      "Jupiter 2011–2027 · now",
      "Saturn 2027–2046 · next",
      "Mercury 2046–2063",
      "Ketu 2063–2070",
      "Venus 2070–2090",
      "Sun 2090–2096",
      "Moon 2096–2106",
    ]);
  });
});

describe("the page count line", () => {
  it('"<n> pages", "1 page", "Counting pages…"', () => {
    expect(pagesText(18, t)).toBe("18 pages");
    expect(pagesText(1, t)).toBe("1 page");
    expect(en.chartPage.download.pdf.counting).toBe("Counting pages…");
  });
});
