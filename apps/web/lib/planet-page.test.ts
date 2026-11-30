// The planet pages (step 0.5.3, D-151): their numbers are the planet table's, their rules, aspects and
// "looked at by" follow chart.houses and chart.aspects, for all 29 reference births and all ten pages;
// R01's timing block equals the chart page's own dasha and transit data; addresses and titles carry no
// birth detail and no name; the in-tab memory and the back-link rule.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { calculateChart } from "@jathag/engine";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { tableRows, TABLE_BODIES } from "./chart-format";
import { cameFromChart, forgetChart, keepChart, KEEP_MS, noteLeftChart, recallChart, sourceKey } from "./chart-memory";
import { SAMPLE_BIRTH } from "./chart-page";
import { mahaRowViews, nextSignChanges, rightNowView } from "./chart-sections";
import { antardashaRows } from "./dasha-view";
import { listContext, type GrahaCode } from "./list-context";
import {
  backLabel,
  chartHrefFor,
  codeOfSlug,
  factTiles,
  lifeAreaRows,
  lookedAtBy,
  PLANET_SLUGS,
  planetHref,
  planetListRows,
  planetSourceFromUrl,
  planetTiming,
  planetTitle,
  slugOf,
  summarySentence,
  type BodyCode,
} from "./planet-page";
import { positionRows } from "./transit-view";

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = JSON.parse(readFileSync(join(import.meta.dirname, "../../../tests/reference/births.json"), "utf8")).births;

function utcOf(b: Birth): string {
  // The TRUE local time and offset from births.json, as tests/reference/web-table.test.ts.
  const [y, mo, d] = b.date.split("-").map(Number);
  const [h, mi, sec = 0] = b.time.split(":").map(Number);
  return new Date(Date.UTC(y!, mo! - 1, d!, h!, mi!, sec) - Math.round(b.utc_offset * 3600) * 1000).toISOString();
}

/** Classical graha drishti, counted inclusively (D-012): written out here, independent of the engine. */
const DRISHTI: Record<GrahaCode, number[]> = { Su: [7], Mo: [7], Ma: [4, 7, 8], Me: [7], Ju: [5, 7, 9], Ve: [7], Sa: [3, 7, 10], Ra: [], Ke: [] };
const GRAHAS = Object.keys(DRISHTI) as GrahaCode[];
/** Sign lords, Aries … Pisces. */
const SIGN_LORD: GrahaCode[] = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"];
const nth = (from: number, n: number) => ((from - 1 + n - 1) % 12) + 1;
const ord = (n: number) => en.chart.southChart.ordinals[n - 1]!;
const sign = (n: number) => en.chart.signs[n - 1]!;
const name = (c: BodyCode) => en.chart.bodies[c];
const tileMap = (code: BodyCode, chart: Parameters<typeof factTiles>[1]) => Object.fromEntries(factTiles(code, chart, en).map((t) => [t.key, t]));

describe("ten slugs, Lagna first, in the planet table's order", () => {
  it("each slug maps to its body and back; anything else is no page", () => {
    expect(PLANET_SLUGS).toEqual(["lagna", "sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]);
    PLANET_SLUGS.forEach((s, i) => {
      expect(codeOfSlug(s)).toBe(TABLE_BODIES[i]);
      expect(slugOf(TABLE_BODIES[i]!)).toBe(s);
    });
    for (const bad of ["", "Saturn", "pluto", "sa", "../chart", "lagna/x"]) expect(codeOfSlug(bad)).toBeNull();
  });
});

describe("every page's numbers for all 29 reference births (D-151 test 1)", () => {
  it("covers 29 births", () => expect(births).toHaveLength(29));

  it.each(births.map((b) => [b.id, b] as const))("%s", (id, b) => {
    const chart = calculateChart({ utc: utcOf(b), lat: b.lat, lng: b.lng });
    const rows = tableRows(chart, en.chart);
    for (const code of TABLE_BODIES) {
      const row = rows.find((r) => r.code === code)!;
      const body = chart.bodies[code];
      const t = tileMap(code, chart);
      const at = `${id} ${code}`;
      const node = code === "Ra" || code === "Ke";

      // Sign + dignity in the table's words; degree; nakshatra · pada with its lord; Navamsa sign
      expect(t.sign!.value, at).toBe(row.sign);
      expect(t.sign!.sub, at).toBe(code === "La" || node ? null : row.dignity);
      expect(t.degree!.value, at).toBe(row.degree);
      expect(t.nakshatra!.value, at).toBe(`${row.nakshatra} · pada ${row.pada}`);
      expect(t.nakshatra!.sub, at).toBe(`Lord: ${name(body.nakshatraLord)}`);
      expect(t.navamsa!.value, at).toBe(sign(body.navamsaSign));

      if (code === "La") {
        // Lagna page: sign, degree, nakshatra, Navamsa, the Lagna lord (a link to its page), looked at by
        expect(Object.keys(t), at).toEqual(["sign", "degree", "nakshatra", "navamsa", "lagna-lord", "looked-at-by"]);
        const lord = SIGN_LORD[body.sign - 1]!;
        expect(t["lagna-lord"]!.link, at).toBe(lord);
        expect(t["lagna-lord"]!.value, at).toBe(`${name(lord)}, in the ${ord(chart.bodies[lord].house)} house (${sign(chart.bodies[lord].sign)})`);
        const on1 = GRAHAS.filter((g) => DRISHTI[g].some((n) => nth(chart.bodies[g].house, n) === 1));
        expect(t["looked-at-by"]!.value, at).toBe(on1.length ? on1.map(name).join(", ") : "None");
        continue;
      }

      const g = code as GrahaCode;
      expect(Object.keys(t), at).toEqual(["sign", "degree", "nakshatra", "house", "retrograde", "navamsa", "rules", "looks-at", "looked-at-by"]);
      // House + its one-line meaning
      expect(t.house!.value, at).toBe(ord(Number(row.house)));
      expect(t.house!.sub, at).toBe(en.planetPage.houseMeanings[body.house - 1]);
      // Retrograde (the table's "R"), Sun/Moon never, Rahu/Ketu not marked; combust as the table
      const retro = code === "Su" || code === "Mo" ? "Never retrograde" : node ? "Not marked for Rahu and Ketu" : row.retrograde === "R" ? "Yes" : "No";
      expect(t.retrograde!.value, at).toBe(retro);
      expect(t.retrograde!.sub2, at).toBe(row.combust === "Combust" ? "Combust: close to the Sun" : null);
      // Rules = chart.houses lords, checked against the sign lords written out above
      const ruled = chart.houses.filter((h) => SIGN_LORD[h.sign - 1] === code);
      expect(ruled.map((h) => h.lord), at).toEqual(ruled.map(() => code));
      expect(chart.houses.filter((h) => h.lord === code), at).toEqual(ruled);
      expect(t.rules!.value, at).toBe(node ? "No sign of their own in Jathag's method" : ruled.map((h) => `${ord(h.house)} (${sign(h.sign)})`).join(" · "));
      if (code === "Su" || code === "Mo") expect(ruled, at).toHaveLength(1);
      // Looks at = chart.aspects = the inclusive count from its house; the planets sitting there
      const looks = DRISHTI[g].map((n) => nth(body.house, n)).sort((a, b) => a - b);
      expect(chart.aspects[g].houses, at).toEqual(looks);
      if (node) expect(t["looks-at"]!.value, at).toBe("No aspects in Jathag's method (classical graha drishti)");
      else {
        expect(t["looks-at"]!.value, at).toBe(looks.map(ord).join(" · "));
        const there = GRAHAS.filter((o) => o !== g && looks.includes(chart.bodies[o].house));
        expect(t["looks-at"]!.sub, at).toBe(there.length ? `Planets there: ${there.map(name).join(", ")}` : "No planets there");
      }
      // Looked at by = every other graha whose aspect falls on this house
      const by = GRAHAS.filter((o) => o !== g && DRISHTI[o].some((n) => nth(chart.bodies[o].house, n) === body.house));
      expect(lookedAtBy(chart, body.house, code), at).toEqual(by);
      expect(t["looked-at-by"]!.value, at).toBe(by.length ? by.map(name).join(", ") : "None");
    }
    // The planet list beside the chart: the same D1 facts, Lagna first; the short form only swaps the sign
    const list = planetListRows(chart, en);
    expect(list.map((r) => r.text), id).toEqual(rows.map((r) => `${r.name} · ${r.sign} · ${ord(Number(r.house))}${r.retrograde === "R" ? " (R)" : ""}`));
    expect(list.map((r) => r.short), id).toEqual(
      rows.map((r) => `${r.name} · ${en.chart.signsShort[chart.bodies[r.code].sign - 1]} · ${ord(Number(r.house))}${r.retrograde === "R" ? " (R)" : ""}`),
    );
  });
});

// R01 (the sample), through the real chart API logic, as on the chart page.
const AS_OF = "2026-11-30T12:00:00Z";
const res = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: AS_OF },
);
const ctx = listContext(res, en);
const SAMPLE = { kind: "sample" } as const;

describe("R01: the summary sentence and the life areas", () => {
  it("Saturn: own sign and retrograde; Rahu: never dignity or retrograde; the Lagna", () => {
    expect(summarySentence("Sa", res.chart, { kind: "named", name: "Meera" }, en)).toBe(
      "In Meera's chart Saturn is in [Capricorn], its own sign, in the [6th house], and it was [retrograde] at birth.",
    );
    expect(summarySentence("Sa", res.chart, { kind: "own" }, en)).toMatch(/^In your chart Saturn is in/);
    expect(summarySentence("Ra", res.chart, SAMPLE, en)).toBe("In the sample chart Rahu is in [Sagittarius], in the [5th house].");
    expect(summarySentence("La", res.chart, SAMPLE, en)).toBe("In the sample chart the Lagna is [Leo], in the nakshatra [Magha], and its lord Sun sits in the [12th house].");
  });

  it("only exalted, debilitated, moolatrikona or own sign is named", () => {
    for (const code of TABLE_BODIES) {
      const d = res.chart.bodies[code].dignity;
      const s = summarySentence(code, res.chart, SAMPLE, en);
      const named = ["its own sign", "exalted", "debilitated", "moolatrikona"].some((w) => s.includes(w));
      expect(named, code).toBe(d === "OS" || d === "EX" || d === "DB" || d === "MT");
    }
  });

  it("the chart page's wording, without the planet; Health keeps its line; none for the Lagna", () => {
    expect(lifeAreaRows("Sa", ctx)).toEqual([
      { area: "health", name: "Health & wellness", reason: "rules and sits in the 6th", note: "General wellness only, not medical advice." },
      { area: "relationships", name: "Relationships & marriage", reason: "rules the 7th", note: null },
      { area: "career", name: "Career & work", reason: "rules and sits in the 6th", note: null },
    ]);
    expect(lifeAreaRows("La", ctx)).toEqual([]);
    // Rahu and Ketu: occupation only (as in the data)
    for (const g of ["Ra", "Ke"] as const) for (const r of lifeAreaRows(g, ctx)) expect(r.reason).toMatch(/^sits in the /);
  });
});

describe("R01: '<Planet> and your timing' equals the chart page's data (D-151 test 2)", () => {
  const mahas = mahaRowViews(ctx);
  const current = mahas.find((m) => m.row.current)!;

  it("its Mahadasha: running now, next or past, with the chart page's dates", () => {
    for (const g of ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"] as const) {
      const m = planetTiming(g, ctx)!.maha!;
      const row = mahas.find((x) => x.row.lord === g);
      if (g === current.row.lord) {
        expect(m.state).toBe("now");
        expect(m.text).toBe(`Running now, until ${current.row.end}`);
      } else if (row && Date.parse(row.row.startUtc) > Date.parse(AS_OF)) {
        expect(m.state).toBe("next");
        expect(m.text).toMatch(new RegExp(`^Starts ${row.row.start}, lasts \\d+ years$`));
      } else {
        expect(m.state).toBe("past");
        if (row) expect(m.text).toBe(`Ran ${row.years.replace(" – ", " – ")}`);
      }
    }
    expect(current.row.lord).toBe("Ju");
    expect(planetTiming("Ju", ctx)!.maha!.text).toBe("Running now, until 11 Oct 2027");
    expect(planetTiming("Sa", ctx)!.maha).toMatchObject({ state: "next", text: "Starts 11 Oct 2027, lasts 19 years" });
    expect(planetTiming("Ra", ctx)!.maha).toMatchObject({ state: "past", text: "Ran 1993 – 2011" });
    expect(planetTiming("Ma", ctx)!.maha).toMatchObject({ state: "past", text: "Ran 1986 – 1993", beganBeforeBirth: true });
  });

  it("its Antardasha inside the current Mahadasha, with the chart page's dates; 'now' on the running one", () => {
    const antars = antardashaRows(ctx, current.row.path[0]!);
    for (const g of ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"] as const) {
      const a = planetTiming(g, ctx)!.antar!;
      const row = antars.find((x) => x.lord === g)!;
      expect(a.name).toBe(`${name(g)} Antardasha in the Jupiter Mahadasha`);
      expect(a.text).toBe(row.range);
      expect(a.now).toBe(row.current);
    }
    expect(planetTiming("Sa", ctx)!.antar!.text).toBe("28 Nov 2013 – 10 Jun 2016");
    expect(planetTiming("Ra", ctx)!.antar!.now).toBe(true);
  });

  it("today in the sky = the transit table; (R) never on Rahu/Ketu", () => {
    for (const p of positionRows(ctx)) {
      const sky = planetTiming(p.code, ctx)!.sky;
      expect(sky).toBe(`${p.sign}${p.retrograde === "R" ? " (R)" : ""} · ${ord(Number(p.fromMoon))} from the Moon · ${ord(Number(p.fromLagna))} from the Lagna`);
    }
    expect(planetTiming("Sa", ctx)!.sky).toBe("Pisces (R) · 2nd from the Moon · 8th from the Lagna");
    expect(planetTiming("Ra", ctx)!.sky).not.toContain("(R)");
  });

  it("Saturn only: the Sade Sati line, worded as 'Right now'", () => {
    expect(planetTiming("Sa", ctx)!.sadeSati).toBe(rightNowView(ctx).sadeSatiLink);
    expect(planetTiming("Sa", ctx)!.sadeSati).toBe("Sade Sati: setting phase, until 23 Feb 2028");
    for (const g of ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Ra", "Ke"] as const) expect(planetTiming(g, ctx)!.sadeSati).toBeNull();
  });

  it("Jupiter, Saturn, Rahu and Ketu: the next sign change, worded as 'Next sign changes'", () => {
    const next = nextSignChanges(ctx, 50);
    for (const g of ["Ju", "Sa", "Ra", "Ke"] as const) {
      const c = planetTiming(g, ctx)!.nextChange;
      expect(c, g).not.toBeNull();
      expect(c, g).not.toBe("none");
      const { date, text } = c as { date: string; text: string };
      expect(next.some((n) => n.date === date && n.text.split(", ").includes(text)), `${g}: ${date} ${text}`).toBe(true);
    }
    expect(planetTiming("Ra", ctx)!.nextChange).toEqual({ date: "5 Dec 2026", text: "Rahu enters Capricorn" });
    for (const g of ["Su", "Mo", "Ma", "Me", "Ve"] as const) expect(planetTiming(g, ctx)!.nextChange).toBeNull();
  });

  it("no timing block for the Lagna", () => {
    expect(planetTiming("La", ctx)).toBeNull();
  });
});

describe("addresses and titles (D-151 test 3)", () => {
  it("only the slug and the profile id or 'sample'", () => {
    expect(planetHref("Sa", SAMPLE)).toBe("/planet/saturn?sample");
    expect(planetHref("La", { kind: "profile", id: "3f2a-9c" })).toBe("/planet/lagna?profile=3f2a-9c");
    expect(chartHrefFor({ kind: "profile", id: "3f2a-9c" }, "sade-sati")).toBe("/chart?profile=3f2a-9c#sade-sati");
    expect(chartHrefFor(SAMPLE)).toBe("/chart?sample");
    expect(planetSourceFromUrl("?profile=abc&edit")).toEqual({ kind: "profile", id: "abc", edit: false });
    expect(planetSourceFromUrl("?sample=")).toEqual({ kind: "sample" });
    expect(planetSourceFromUrl("?profile=../x")).toBeNull();
    expect(planetSourceFromUrl("")).toBeNull();
  });

  it("titles carry neither the name nor a birth detail", () => {
    for (const code of TABLE_BODIES) {
      for (const sample of [false, true]) {
        const title = planetTitle(code, sample, en);
        expect(title).toBe(`${name(code)} in ${sample ? "the sample" : "your"} chart · Jathag`);
        expect(title).not.toMatch(/\d|Chennai|Meera/);
      }
    }
  });

  it("the back link names the chart it returns to", () => {
    expect(backLabel({ kind: "named", name: "Meera" }, en)).toBe("Meera's chart");
    expect(backLabel({ kind: "own" }, en)).toBe("Your chart");
    expect(backLabel(SAMPLE, en)).toBe("Sample chart");
  });
});

describe("the result kept in this tab (no new request) and the back-link rule", () => {
  it("the same birth within 30 minutes is reused; another birth, another id or an old result is not", () => {
    forgetChart();
    keepChart("sample", SAMPLE_BIRTH, res, 1_000);
    expect(recallChart("sample", SAMPLE_BIRTH, 1_000 + KEEP_MS)).toBe(res);
    expect(recallChart("sample", SAMPLE_BIRTH, 1_000 + KEEP_MS + 1)).toBeNull();
    expect(recallChart("profile:a", SAMPLE_BIRTH, 2_000)).toBeNull();
    expect(recallChart("sample", { ...SAMPLE_BIRTH, date: "1992-08-15" }, 2_000)).toBeNull();
    forgetChart();
    expect(recallChart("sample", SAMPLE_BIRTH, 2_000)).toBeNull();
  });

  it("the back link steps back only when this tab came from the chart page of the same birth", () => {
    forgetChart();
    expect(cameFromChart(sourceKey(SAMPLE))).toBe(false);
    noteLeftChart(sourceKey({ kind: "profile", id: "a" }));
    expect(cameFromChart(sourceKey(SAMPLE))).toBe(false);
    expect(cameFromChart("profile:a")).toBe(true);
    forgetChart();
  });
});
