// "Periods that touch this area" (step 0.7.5.4, D-255, D-246, spec §6.13 last paragraph, FR-LA-03,
// FR-TIME-07): the D1 house card's list of the Mahadashas and Antardashas whose planet rules the house or
// sits in it, from the calculation moment to the end of the next Mahadasha. For all 29 reference births ×
// 12 houses at the fixed date of the earlier steps, the expected rows are re-derived here from the chart
// data alone (the lord from the sign, the planets in the house from their own houses, the running periods
// from the dates), independently of lib/house-card.ts; plus the hand-made edge cases, the rendered card
// (rows, "Now", the fold on phones, the "i"), the row buttons' wiring to the period cards, and the
// removal of the old now / next block.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { AreaPeriods, HouseCardBody } from "../app/house-card";
import { contrast } from "./contrast";
import { AREA_PERIODS_FOLDED, areaPeriods, areaPeriodsFoldLabel, houseCardView } from "./house-card";
import { listContext, type GrahaCode } from "./list-context";

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = JSON.parse(readFileSync(join(import.meta.dirname, "../../../tests/reference/births.json"), "utf8")).births;
const AS_OF = "2026-11-30T12:00:00Z";

function responseOf(b: Birth, asOf = AS_OF): ChartResponse {
  return calculateChartResponse(
    { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
    { asOf },
  );
}

/** Sign lords, Aries … Pisces, written out here (not the engine's table). */
const SIGN_LORD: GrahaCode[] = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"];
const GRAHAS: GrahaCode[] = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"];
const name = (g: GrahaCode) => en.chart.bodies[g];

interface Expected {
  key: string;
  title: string;
  label: string;
  range: string;
  reasonText: string;
  current: boolean;
}

/** The rows the rules of D-255 give, from the chart data alone. */
function expectedRows(res: ChartResponse, house: number, date: (utc: string) => string): { rows: Expected[]; windowEnd: { lord: GrahaCode; end: string } | null } {
  const { chart, dashas } = res;
  // the house's sign from the Lagna's sign; the lord from the sign; the planets whose own house is this one
  const sign = ((chart.bodies.La.sign - 1 + house - 1) % 12) + 1;
  const lord = SIGN_LORD[sign - 1]!;
  const inHouse = GRAHAS.filter((g) => chart.bodies[g].house === house);
  const t = Date.parse(dashas.asOf);
  const running = (p: { start: string; end: string }) => Date.parse(p.start) <= t && t < Date.parse(p.end);
  const mahas = dashas.vimshottari.mahadashas;
  const mi = mahas.findIndex(running);
  if (mi < 0 || t < Date.parse(dashas.vimshottari.birthUtc)) return { rows: [], windowEnd: null };
  const endMaha = mahas[Math.min(mi + 1, mahas.length - 1)]!;
  const windowEnd = Date.parse(endMaha.end);
  const reason = (g: GrahaCode) => (g === lord && inHouse.includes(g) ? en.houseCard.periods.rulesAndSits : g === lord ? en.houseCard.periods.rules : en.houseCard.periods.sits);
  const linked = (g: GrahaCode) => g === lord || inHouse.includes(g);
  const all: (Expected & { at: number; level: number })[] = [];
  mahas.forEach((m, i) => {
    const inWindow = (p: { start: string; end: string }) => Date.parse(p.end) > t && Date.parse(p.start) < windowEnd;
    if (linked(m.lord) && inWindow(m))
      all.push({ at: Date.parse(m.start), level: 0, key: `${i}`, title: `${name(m.lord)} Mahadasha`, label: "Long-term · Mahadasha", range: `${date(m.start)} – ${date(m.end)}`, reasonText: reason(m.lord), current: running(m) });
    m.antardashas.forEach((a, j) => {
      if (linked(a.lord) && inWindow(a))
        all.push({
          at: Date.parse(a.start),
          level: 1,
          key: `${i}-${j}`,
          title: `${name(a.lord)} Antardasha in the ${name(m.lord)} Mahadasha`,
          label: "Medium-term · Antardasha",
          range: `${date(a.start)} – ${date(a.end)}`,
          reasonText: reason(a.lord),
          current: running(a),
        });
    });
  });
  all.sort((a, b) => a.at - b.at || a.level - b.level);
  const rows = all.map((r) => ({ key: r.key, title: r.title, label: r.label, range: r.range, reasonText: r.reasonText, current: r.current }));
  return { rows, windowEnd: { lord: endMaha.lord, end: endMaha.end } };
}

const R01 = births.find((b) => b.id === "R01")!;
const r01 = responseOf(R01);
const r01ctx = listContext(r01, en);

describe("all 29 reference births × 12 D1 houses at the fixed date: the rows are exactly right and in order", () => {
  it("covers 29 births", () => expect(births).toHaveLength(29));

  it.each(births.map((b) => [b.id, b] as const))("%s", (_id, b) => {
    const res = responseOf(b);
    const ctx = listContext(res, en);
    for (let h = 1; h <= 12; h++) {
      const v = areaPeriods(h, ctx);
      const exp = expectedRows(res, h, ctx.date);
      expect(
        v.rows.map((r) => ({ key: r.key, title: r.title, label: r.label, range: r.range, reasonText: r.reasonText, current: r.current })),
        `house ${h}`,
      ).toEqual(exp.rows);
      if (!exp.windowEnd) {
        // no Mahadasha running at this date (a birth after it, or a life past the 120-year cycle)
        expect(res.dashas.current.mahadasha).toBeNull();
        expect(v).toMatchObject({ window: null, rows: [], none: "No Mahadasha is running at this date." });
        continue;
      }
      expect(v.window).toBe(`From today to ${ctx.date(exp.windowEnd.end)}, the end of the ${name(exp.windowEnd.lord)} Mahadasha.`);
      expect(v.none).toBe(exp.rows.length ? null : en.houseCard.periods.none);
      expect(v.clock).toBe(`Dates use the clock at birth (${ctx.offset}).`);
      for (const r of v.rows) {
        // the path is the timeline position, as the period cards' (Mahadasha [m], Antardasha [m, a])
        expect(r.path.join("-")).toBe(r.key);
        expect(r.level).toBe(r.path.length === 1 ? "mahadasha" : "antardasha");
        // the button's name: period, now (only on the running ones), dates, reason in lower case, open
        const [start, end] = r.range.split(" – ");
        expect(r.ariaLabel).toBe(`${r.title}, ${r.current ? "now, " : ""}${start} to ${end}, ${r.reasonText.charAt(0).toLowerCase()}${r.reasonText.slice(1)}, open`);
      }
      // the card carries the same view
      expect(houseCardView("d1", h, ctx).periods).toEqual(v);
    }
  });

  it("the stretch: the running Mahadasha is always the first Mahadasha in reach, and nothing ends after the window", () => {
    for (const b of births) {
      const res = responseOf(b);
      const ctx = listContext(res, en);
      if (!res.dashas.current.mahadasha) continue;
      const mi = res.dashas.current.mahadasha.path[0]!;
      const last = res.dashas.vimshottari.mahadashas[Math.min(mi + 1, 8)]!;
      for (let h = 1; h <= 12; h++)
        for (const r of areaPeriods(h, ctx).rows) {
          expect(r.path[0]! === mi || r.path[0]! === mi + 1).toBe(true);
          const p = r.path.length === 1 ? res.dashas.vimshottari.mahadashas[r.path[0]!]! : res.dashas.vimshottari.mahadashas[r.path[0]!]!.antardashas[r.path[1]!]!;
          expect(Date.parse(p.end)).toBeGreaterThan(Date.parse(res.dashas.asOf)); // never one that ended
          expect(Date.parse(p.end)).toBeLessThanOrEqual(Date.parse(last.end));
        }
    }
  });

  it("covers the rules' cases somewhere in the 29 births: all three reasons, Antardashas inside unlinked Mahadashas, running rows, more than 5 rows", () => {
    const seen = { rules: 0, sits: 0, rulesAndSits: 0, antarInUnlinked: 0, now: 0, long: 0, noMahadasha: 0 };
    for (const b of births) {
      const res = responseOf(b);
      const ctx = listContext(res, en);
      for (let h = 1; h <= 12; h++) {
        const v = areaPeriods(h, ctx);
        if (v.window === null) seen.noMahadasha++;
        if (v.rows.length > AREA_PERIODS_FOLDED) seen.long++;
        for (const r of v.rows) {
          seen[r.reason]++;
          if (r.current) seen.now++;
          if (r.level === "antardasha" && !v.rows.some((x) => x.key === String(r.path[0]))) seen.antarInUnlinked++;
        }
      }
    }
    for (const [k, n] of Object.entries(seen)) expect(n, k).toBeGreaterThan(0);
  });
});

describe("the sample (R01) by hand", () => {
  it("7th house (Aquarius: lord Saturn, Moon in it): nothing more in the Jupiter Mahadasha; the Saturn Mahadasha, its Saturn and Moon Antardashas", () => {
    const v = areaPeriods(7, r01ctx);
    expect(v.window).toBe("From today to 11 Oct 2046, the end of the Saturn Mahadasha.");
    expect(v.rows.map((r) => [r.title, r.reasonText, r.current])).toEqual([
      ["Saturn Mahadasha", "Rules this house", false],
      ["Saturn Antardasha in the Saturn Mahadasha", "Rules this house", false],
      ["Moon Antardasha in the Saturn Mahadasha", "Sits in this house", false],
    ]);
    // a Mahadasha comes before the Antardasha that starts with it
    expect(v.rows[0]!.range.split(" – ")[0]).toBe(v.rows[1]!.range.split(" – ")[0]);
    expect(v.rows[0]!.ariaLabel).toBe("Saturn Mahadasha, 11 Oct 2027 to 11 Oct 2046, rules this house, open");
  });

  it("1st house (Leo: lord Sun; Jupiter and Venus in it): the running Jupiter Mahadasha is marked now", () => {
    const v = areaPeriods(1, r01ctx);
    expect(v.rows[0]).toMatchObject({ title: "Jupiter Mahadasha", current: true, reasonText: "Sits in this house", range: "11 Oct 2011 – 11 Oct 2027" });
    expect(v.rows[0]!.ariaLabel).toBe("Jupiter Mahadasha, now, 11 Oct 2011 to 11 Oct 2027, sits in this house, open");
    expect(v.rows.slice(1).map((r) => r.title)).toEqual([
      "Venus Antardasha in the Saturn Mahadasha",
      "Sun Antardasha in the Saturn Mahadasha",
      "Jupiter Antardasha in the Saturn Mahadasha",
    ]);
  });

  it("6th house (Capricorn: lord Saturn, Saturn in it): \"Rules this house and sits in it\"", () => {
    expect(areaPeriods(6, r01ctx).rows.map((r) => [r.title, r.reasonText])).toEqual([
      ["Saturn Mahadasha", "Rules this house and sits in it"],
      ["Saturn Antardasha in the Saturn Mahadasha", "Rules this house and sits in it"],
    ]);
  });

  it("5th house (lord Jupiter, Rahu in it): the running Rahu Antardasha (now) inside the running Jupiter Mahadasha (now)", () => {
    const v = areaPeriods(5, r01ctx);
    expect(v.rows.slice(0, 2).map((r) => [r.title, r.current])).toEqual([
      ["Jupiter Mahadasha", true],
      ["Rahu Antardasha in the Jupiter Mahadasha", true],
    ]);
  });
});

describe("hand-made edge cases", () => {
  /** R01 with the calculation moment and the running periods moved by hand. */
  function moved(asOf: string, mi: number | null, ai: number | null): ChartResponse {
    const res = structuredClone(r01);
    const m = mi === null ? null : res.dashas.vimshottari.mahadashas[mi]!;
    const a = m && ai !== null ? m.antardashas[ai]! : null;
    res.dashas.asOf = asOf;
    res.dashas.current = {
      mahadasha: m ? { path: [mi!], lord: m.lord, start: m.start, end: m.end } : null,
      antardasha: a ? { path: [mi!, ai!], lord: a.lord, start: a.start, end: a.end } : null,
      pratyantardasha: null,
    };
    return res;
  }

  it("no Mahadasha running at this date: no window line, no rows, only the plain line", () => {
    const res = moved(r01.dashas.vimshottari.mahadashas[8]!.end, null, null);
    for (let h = 1; h <= 12; h++) {
      const v = areaPeriods(h, listContext(res, en));
      expect(v).toMatchObject({ window: null, rows: [], none: "No Mahadasha is running at this date." });
    }
    const html = renderToStaticMarkup(createElement(AreaPeriods, { view: areaPeriods(1, listContext(res, en)), t: en, titleId: "h" }));
    expect(html).toContain("No Mahadasha is running at this date.");
    expect(html).not.toContain("data-periods-window");
    expect(html).not.toContain("<ol");
    expect(html).not.toContain("data-fold-button");
  });

  it("the last Mahadasha of the cycle: the window ends with it; an empty stretch says so plainly", () => {
    const last = r01.dashas.vimshottari.mahadashas[8]!;
    const lastAntar = last.antardashas[8]!;
    // a moment inside its last Antardasha: only that Antardasha and the Mahadasha itself are left
    const asOf = new Date(Date.parse(lastAntar.start) + 86_400_000).toISOString();
    const res = moved(asOf, 8, 8);
    const ctx = listContext(res, en);
    const touched = new Set([last.lord, lastAntar.lord]);
    let empties = 0;
    for (let h = 1; h <= 12; h++) {
      const v = areaPeriods(h, ctx);
      expect(v.window).toBe(`From today to ${ctx.date(last.end)}, the end of the ${name(last.lord)} Mahadasha.`);
      const linked = [res.chart.houses[h - 1]!.lord, ...res.chart.houses[h - 1]!.occupants] as GrahaCode[];
      if (!linked.some((g) => touched.has(g))) {
        empties++;
        expect(v.rows).toEqual([]);
        expect(v.none).toBe("No period of its lord or of the planets in it falls in this stretch.");
        const html = renderToStaticMarkup(createElement(AreaPeriods, { view: v, t: en, titleId: "h" }));
        expect(html).toContain("data-periods-window");
        expect(html).toContain("No period of its lord or of the planets in it falls in this stretch.");
      } else {
        expect(v.rows.every((r) => r.current)).toBe(true);
      }
    }
    expect(empties).toBeGreaterThan(0);
  });
});

describe("the rendered card", () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const long = (() => {
    for (const b of births) {
      const ctx = listContext(responseOf(b), en);
      for (let h = 1; h <= 12; h++) {
        const v = areaPeriods(h, ctx);
        if (v.rows.length > AREA_PERIODS_FOLDED + 1) return v;
      }
    }
    throw new Error("no long list");
  })();

  it("the heading with its \"i\" (no Sources link), the window line, then one 44 px row button per period", () => {
    const html = renderToStaticMarkup(createElement(AreaPeriods, { view: areaPeriods(1, r01ctx), t: en, titleId: "h" }));
    expect(html).toMatch(/<h3 id="h-periods" class="type-h3">Periods that touch this area<\/h3>/);
    expect(html).toContain('aria-label="What are these periods?"');
    expect(html).not.toMatch(/Sources/);
    const words = text(html);
    expect(words.indexOf("From today to 11 Oct 2046, the end of the Saturn Mahadasha.")).toBeGreaterThan(words.indexOf(en.houseCard.periods.infoBody));
    expect(words.indexOf("From today to 11 Oct 2046")).toBeLessThan(words.indexOf("Long-term · Mahadasha"));
    expect(html.match(/<button type="button" class="period-row period-row-button area-period-row tier-\d/g)).toHaveLength(4);
    // tier colours: Mahadasha gold (tier-1), Antardasha teal (tier-2); the running one highlighted and "· now"
    expect(html).toMatch(/class="period-row period-row-button area-period-row tier-1 period-row-current"[^>]*data-period="2"/);
    expect(html.match(/area-period-row tier-2"/g)).toHaveLength(3);
    expect(html.match(/<span class="period-row-now"> · now<\/span>/g)).toHaveLength(1);
    expect(text(html)).toContain("Long-term · Mahadasha Jupiter Mahadasha · now 11 Oct 2011 – 11 Oct 2027 Sits in this house");
    // the panel's line (rendered when open; here: the words in en.json, exactly)
    expect(en.houseCard.periods.infoBody).toBe("A period shows here when its planet rules this house or sits in it. The list runs from today to the end of the next Mahadasha.");
    // 4 rows: no fold button at all
    expect(html).not.toContain("data-fold-button");
  });

  it(`phones: the first ${AREA_PERIODS_FOLDED} rows, then "Show all <n> periods" (n = all rows); tablets and desktop show all`, () => {
    const n = long.rows.length;
    const html = renderToStaticMarkup(createElement(AreaPeriods, { view: long, t: en, titleId: "h" }));
    const items = [...html.matchAll(/<li( class="([^"]*)")? data-fold="(\w+)"/g)];
    expect(items).toHaveLength(n);
    items.forEach((m, i) => {
      expect(m[3]).toBe(i < AREA_PERIODS_FOLDED ? "shown" : "hidden");
      expect(m[2]).toBe(i < AREA_PERIODS_FOLDED ? undefined : "max-sm:hidden"); // hidden below 640 px only
    });
    expect(html).toMatch(new RegExp(`<button type="button" class="fold-button sm:hidden" aria-expanded="false" aria-controls="[^"]+" data-fold-button="area-periods">Show all ${n} periods</button>`));
    const open = renderToStaticMarkup(createElement(AreaPeriods, { view: long, t: en, titleId: "h", defaultOpen: true }));
    expect(open).not.toContain("max-sm:hidden");
    expect(open).toMatch(/aria-expanded="true"[^>]*>Show fewer periods<\/button>/);
    // the fold button never shows from 640 px (outside Tailwind's layers, globals.css hides it too)
    const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
    expect(css).toMatch(/@media \(width >= 40rem\) \{\n  \.fold-button:not\(\.fold-all-sizes\),\n  \.phone-opener \{\n    display: none;/);
  });

  it("the fold words: none at 5 rows or fewer, \"Show all <n> periods\" above", () => {
    for (let n = 0; n <= AREA_PERIODS_FOLDED; n++) expect(areaPeriodsFoldLabel(n, false, en)).toBeNull();
    expect(AREA_PERIODS_FOLDED).toBe(5);
    expect(areaPeriodsFoldLabel(6, false, en)).toBe("Show all 6 periods");
    expect(areaPeriodsFoldLabel(12, true, en)).toBe("Show fewer periods");
  });

  it("order inside \"Right now\": this card, then the Mahadasha reading's place, then \"In today's sky\"", () => {
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 1, r01ctx), t: en, titleId: "h", onPeriod: () => {} }));
    const now = html.indexOf('data-card-part="now"');
    const list = html.indexOf("data-area-periods");
    expect(now).toBeGreaterThan(0);
    expect(list).toBeGreaterThan(now);
    expect(html.indexOf('data-sky=""')).toBeGreaterThan(list);
    const src = readFileSync(join(import.meta.dirname, "../app/house-card.tsx"), "utf8");
    expect(src.indexOf("<AreaPeriods")).toBeLessThan(src.indexOf("{rv?.mahadasha && ("));
    expect(src.indexOf("{rv?.mahadasha && (")).toBeLessThan(src.indexOf("{view.sky && ("));
  });

  it("no horizontal overflow: the long names wrap inside the row (no fixed widths, no scroll boxes)", () => {
    const html = renderToStaticMarkup(createElement(AreaPeriods, { view: long, t: en, titleId: "h", defaultOpen: true }));
    expect(html).not.toMatch(/(?<![\w-])(?:min-)?w-\[\d/);
    expect(html).not.toMatch(/\bwhitespace-nowrap\b|\boverflow(?:-[xy])?-(?:auto|scroll)\b/);
    const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
    expect(css).toMatch(/\n\.area-period-main \{[^}]*min-width: 0;[^}]*flex: 1 1 auto;/);
    expect(css).toMatch(/\n\.area-period-title \{ overflow-wrap: anywhere; \}/);
    expect(css).toMatch(/\n\.area-period-meta \{[^}]*flex-wrap: wrap;/);
    expect(css).toMatch(/\n\.period-row \{[^}]*min-height: 44px;/);
  });
});

describe("the row buttons open the right period card on top", () => {
  it("each row passes its own path: [m] a Mahadasha card, [m, a] an Antardasha card", () => {
    const view = areaPeriods(1, r01ctx);
    const html = renderToStaticMarkup(createElement(AreaPeriods, { view, t: en, titleId: "h", onPeriod: () => {} }));
    expect([...html.matchAll(/data-period="([\d-]+)" data-level="(\w+)"/g)].map((m) => [m[1], m[2]])).toEqual(
      view.rows.map((r) => [r.key, r.path.length === 1 ? "mahadasha" : "antardasha"]),
    );
    const src = readFileSync(join(import.meta.dirname, "../app/house-card.tsx"), "utf8");
    expect(src).toContain("onClick={(e) => onPeriod?.(r.path, e.currentTarget)}");
    // the host opens it on top of the house card with the row as source and focus target
    const host = readFileSync(join(import.meta.dirname, "../app/card-host.tsx"), "utf8");
    expect(host).toContain("onPeriod={periodOnTop}");
    expect(host).toContain("(path: number[], el: HTMLElement) => openPeriod({ path, onTop: true, source: () => rectOf(el), focusBack: () => el })");
  });
});

describe("the old block is gone; Navamsa and divisional cards unchanged", () => {
  it("no \"When this house is active\" or its words anywhere in the web app", () => {
    const all = JSON.stringify(en);
    expect(all).not.toContain("When this house is active");
    expect(all).not.toContain("Through the periods of its lord");
    expect(all).not.toContain("Not active now");
    expect(all).not.toContain("No further period of these planets");
    expect("active" in en.houseCard).toBe(false);
    for (const f of ["app/house-card.tsx", "lib/house-card.ts", "app/globals.css"]) {
      const src = readFileSync(join(import.meta.dirname, "..", f), "utf8");
      expect(src, f).not.toMatch(/When this house is active|houseActive|house-card-active|house-card-when|house-card-tier/);
    }
  });

  it("the Navamsa and the vargas have no list", () => {
    for (const k of ["d9", "d10", "d60"] as const) {
      const v = houseCardView(k, 1, r01ctx);
      expect(v.periods).toBeNull();
      const html = renderToStaticMarkup(createElement(HouseCardBody, { view: v, t: en, titleId: "h" }));
      expect(html).not.toContain("data-area-periods");
      expect(html).not.toContain("Periods that touch this area");
    }
  });
});

describe("contrast (AA, both themes)", () => {
  const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
  const token = (name: string) => {
    const v = [...css.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`, "g"))].map((m) => m[1]!);
    return [v[0]!, v[1]!] as const;
  };
  it.each([
    ["tier-1", "card", "the Mahadasha label"],
    ["tier-2", "card", "the Antardasha label"],
    ["tier-1", "accent-soft", "the running Mahadasha's label"],
    ["tier-2", "accent-soft", "the running Antardasha's label"],
    ["muted", "card", "the dates, the reason, the window line"],
    ["muted", "accent-soft", "the running row's reason"],
    ["ink", "accent-soft", "the running row's period and dates"],
  ])("%s on %s (%s): 4.5:1 in both themes", (fg, bg) => {
    for (const i of [0, 1]) expect(contrast(token(fg)[i]!, token(bg)[i]!), `${fg} on ${bg}, theme ${i}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the fact tiles' value on phones (D-255)", () => {
  const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
  it("phones (< 640 px): 16 to 19 px, smaller only for a word that would not fit (0.9.7a); never broken inside a word", () => {
    const phone = /@media \(width < 40rem\) \{[\s\S]*?\n {2}\.fact-tile-value \{([^}]*)\}/.exec(css)![1]!;
    expect(phone).toContain("font-size: max(12px, min(clamp(16px, 4.4vw, 19px), calc((100cqi - 4px) / var(--word-em, 1))));"); // never under 12 px (D-309)
    expect(phone).toContain("overflow-wrap: normal;");
    expect(phone).toContain("hyphens: manual;");
    // 4.4vw: 16 px at 360 px, 17.16 px at 390 px
    expect(Math.max(16, Math.min(19, 0.044 * 360))).toBe(16);
    expect(Math.max(16, Math.min(19, 0.044 * 390))).toBeCloseTo(17.16, 2);
  });
  it("tablets and desktop keep the old size (Fraunces 20 / 28 from the component)", () => {
    const src = readFileSync(join(import.meta.dirname, "../app/birth-chart-section.tsx"), "utf8");
    expect(src).toMatch(/<p\s+className="fact-tile-value mt-1 font-display text-\[20px\] leading-7"/);
    // the only .fact-tile-value font rule outside the phone block is none (the component's classes apply)
    const outside = css.replace(/@media \(width < 40rem\) \{[\s\S]*?\n\}/g, "");
    expect(outside).not.toMatch(/\.fact-tile-value \{[^}]*font-size/);
  });
});
