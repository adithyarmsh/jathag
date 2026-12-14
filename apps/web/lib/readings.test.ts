// Readings on screen, part 1 (step 0.7.5.3.1, D-250, design spec §6.13, FR-UI-05). Tests:
// 1. all 29 reference births × 12 D1 houses at a fixed date: exactly the right readings, in order (planet in
//    house, in sign, strong or weak, the "Together here" pairs, the house lord, the Mahadasha when it
//    applies), each with its factor line; the selection is re-derived here from the chart data;
//    a house with three or more planets and a Moon in Taurus past 3° (moolatrikona → "Moon at home") included;
// 2. "Your chart in words" for the sample and every reference birth;
// 3. the reading block: folded by default, aria-expanded, "Read more" / "Show less", the one-liner case,
//    the "i" with its factor line and the Sources link; the "the Sun" / "the Moon" wording;
// 4. while loading: the same slots, held empty; failed: no readings, the facts stay;
// 5. Navamsa and divisional cards have no readings;
// 6. no reading text is typed into apps/web;
// 7. widths at 360 / 390 px with everything open, and contrast in both themes.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import * as content from "@jathag/content";
import en from "../messages/en.json";
import { HouseCardBody } from "../app/house-card";
import { ReadingBlock, ReadingGroupLine } from "../components/reading-block";
import { contrast } from "./contrast";
import { houseCardView } from "./house-card";
import { GRAHA_ORDER, listContext, type GrahaCode } from "./list-context";
import { chartWordsView, houseBlocksInOrder, houseReadingsView, type ReadingBlockView, type ReadingSource } from "./readings";

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const WEB = join(import.meta.dirname, "..");
const births: Birth[] = JSON.parse(readFileSync(join(WEB, "../../tests/reference/births.json"), "utf8")).births;
const AS_OF = "2026-12-01T12:00:00Z";
const src: ReadingSource = content;
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");

function responseOf(b: Birth): ChartResponse {
  return calculateChartResponse(
    { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
    { asOf: AS_OF },
  );
}
/** The sample chart (the made-up R01 birth of /chart?sample). */
const sample = calculateChartResponse({ date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } }, { asOf: AS_OF });

const ord = (n: number) => en.chart.southChart.ordinals[n - 1]!;
const sign = (n: number) => en.chart.signs[n - 1]!;
const ref = (g: GrahaCode) => ({ Su: "the Sun", Mo: "the Moon" } as Record<string, string>)[g] ?? en.chart.bodies[g];
const Ref = (g: GrahaCode) => ref(g).charAt(0).toUpperCase() + ref(g).slice(1);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

/** How often each Mahadasha wording came up across the births (all three must). */
const seen = { sits: 0, rules: 0, both: 0 };

/** What a house card must show, worked out here from the chart data: [reading id, factor line] in order. */
function expected(res: ChartResponse, house: number): [string, string][] {
  const { chart } = res;
  const out: [string, string][] = [];
  const planets = GRAHA_ORDER.filter((g) => chart.bodies[g].house === house);
  for (const g of planets) {
    const b = chart.bodies[g];
    out.push([content.planetInHouse(g, house)!.id, `${Ref(g)} is in your ${ord(house)} house.`]);
    out.push([content.planetInSign(g, b.sign)!.id, `${Ref(g)} is in ${sign(b.sign)}.`]);
    const d = g === "Ra" || g === "Ke" ? null : b.dignity;
    if (d === "EX") out.push([content.strongOrWeak(g, d)!.id, `${Ref(g)} is exalted in ${sign(b.sign)}.`]);
    if (d === "DB") out.push([content.strongOrWeak(g, d)!.id, `${Ref(g)} is debilitated in ${sign(b.sign)}.`]);
    if (d === "MT" || d === "OS") out.push([content.strongOrWeak(g, d)!.id, `${Ref(g)} is at home in ${sign(b.sign)}.`]);
  }
  for (let i = 0; i < planets.length; i++)
    for (let j = i + 1; j < planets.length; j++)
      out.push([content.together(planets[i]!, planets[j]!)!.id, `${Ref(planets[i]!)} and ${ref(planets[j]!)} share your ${ord(house)} house.`]);
  const lord = chart.houses[house - 1]!.lord as GrahaCode;
  const lordIn = chart.bodies[lord].house;
  out.push([content.houseLordInHouse(house, lordIn)!.id, `${Ref(lord)} rules your ${ord(house)} house and sits in your ${ord(lordIn)} house.`]);
  const md = res.dashas.current.mahadasha?.lord;
  if (md && (md === lord || planets.includes(md))) {
    const mdIn = chart.bodies[md].house;
    const name = en.chart.bodies[md];
    // fix round: three wordings, by whether the Mahadasha planet sits here, rules here, or both
    const why =
      md !== lord
        ? `You are in the ${name} Mahadasha, and ${ref(md)} sits in your ${ord(mdIn)} house.`
        : mdIn === house
          ? `You are in the ${name} Mahadasha, and ${ref(md)} rules and sits in your ${ord(house)} house.`
          : `You are in the ${name} Mahadasha. ${Ref(md)} rules your ${ord(house)} house and sits in your ${ord(mdIn)} house.`;
    out.push([content.mahadashaByHouse(md, mdIn)!.id, why]);
    seen[md !== lord ? "sits" : mdIn === house ? "both" : "rules"]++;
  }
  return out;
}

describe("1. the D1 house cards of all 29 reference births: exactly the right readings, in order", () => {
  it("covers 29 births, a house with three or more planets and Mahadasha readings", () => {
    expect(births).toHaveLength(29);
    const crowded = births.flatMap((b) => responseOf(b).chart.houses.filter((h) => h.occupants.length >= 3).map((h) => `${b.id} ${h.house}`));
    expect(crowded.length).toBeGreaterThan(0);
  });

  it.each(births.map((b) => [b.id, b] as const))("%s: 12 houses", (_id, b) => {
    const res = responseOf(b);
    for (let house = 1; house <= 12; house++) {
      const v = houseReadingsView(house, res, src, en);
      const shown = houseBlocksInOrder(v).map((x) => [x.id, x.why]);
      expect(shown, `${b.id} house ${house}`).toEqual(expected(res, house));
      expect(houseBlocksInOrder(v).every((x) => !x.pending && x.title && x.body)).toBe(true);
      // no one-liner categories in the house card: every block has its nutshell
      for (const x of houseBlocksInOrder(v)) expect(x.nutshell).not.toBeNull();
      // three or more planets: one "Together here" reading for every pair (D-250 item 3)
      const n = v.planets.length;
      expect(v.together).toHaveLength((n * (n - 1)) / 2);
      expect(v.reminder).toBe(content.reminderLine());
    }
  });

  it("all three Mahadasha wordings occur across the 29 births (sits here · rules here, sits elsewhere · both)", () => {
    for (const b of births) {
      const res = responseOf(b);
      for (let h = 1; h <= 12; h++) expected(res, h);
    }
    expect(seen.sits).toBeGreaterThan(0);
    expect(seen.rules).toBeGreaterThan(0);
    expect(seen.both).toBeGreaterThan(0);
  });

  it("a crowded house shows every pair, planet-table order (R-births, house with 3+ planets)", () => {
    const hit = births.map((b) => [b, responseOf(b)] as const).flatMap(([b, res]) => res.chart.houses.filter((h) => h.occupants.length >= 3).map((h) => ({ b, res, h })))[0]!;
    const v = houseReadingsView(hit.h.house, hit.res, src, en);
    const ps = GRAHA_ORDER.filter((g) => hit.h.occupants.includes(g));
    expect(v.together.map((x) => x.key)).toEqual(ps.flatMap((a, i) => ps.slice(i + 1).map((c) => `tog-${a}-${c}`)));
  });

  it("the Moon in Taurus past 3° (the engine's moolatrikona) shows \"Moon at home\" with \"The Moon is at home in Taurus.\" (D-245, D-248)", () => {
    // hand-made from R01: the Moon moved to 10° Taurus, dignity as the engine gives it there (MT)
    const res = structuredClone(sample);
    const mo = res.chart.bodies.Mo;
    const house = res.chart.houses.find((h) => h.sign === 2)!.house;
    const from = res.chart.houses[mo.house - 1]!;
    from.occupants = from.occupants.filter((g) => g !== "Mo");
    res.chart.houses[house - 1]!.occupants = [...res.chart.houses[house - 1]!.occupants, "Mo"];
    Object.assign(mo, { sign: 2, lon: 40, house, dignity: "MT" });
    const v = houseReadingsView(house, res, src, en);
    const moon = v.planets.find((p) => p.code === "Mo")!.blocks;
    expect(moon.map((x) => x.why)).toEqual(["The Moon is in your 10th house.", "The Moon is in Taurus.", "The Moon is at home in Taurus."]);
    expect(moon[2]!.title).toBe("Moon at home");
    expect(moon[2]!.body).toContain("Taurus");
    // and 2° Taurus (exalted) shows the exalted reading
    Object.assign(mo, { lon: 32, dignity: "EX" });
    const ex = houseReadingsView(house, res, src, en).planets.find((p) => p.code === "Mo")!.blocks[2]!;
    expect([ex.id, ex.why]).toEqual([content.strongOrWeak("Mo", "EX")!.id, "The Moon is exalted in Taurus."]);
  });

  it("the Mahadasha reading only when the running Mahadasha planet sits in or rules the house (R01 at the fixed date: Jupiter)", () => {
    const md = sample.dashas.current.mahadasha!.lord;
    expect(md).toBe("Ju");
    const withMaha = Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => houseReadingsView(h, sample, src, en).mahadasha);
    const jupiterIn = sample.chart.bodies.Ju.house;
    const rules = sample.chart.houses.filter((h) => h.lord === "Ju").map((h) => h.house);
    expect(withMaha.sort((a, b) => a - b)).toEqual([...new Set([jupiterIn, ...rules])].sort((a, b) => a - b));
    expect(houseReadingsView(jupiterIn, sample, src, en).mahadasha!.why).toBe(`You are in the Jupiter Mahadasha, and Jupiter sits in your ${ord(jupiterIn)} house.`);
    // Jupiter rules the 5th (Sagittarius) and the 8th (Pisces) and sits in the 1st
    expect(houseReadingsView(5, sample, src, en).mahadasha!.why).toBe("You are in the Jupiter Mahadasha. Jupiter rules your 5th house and sits in your 1st house.");
    expect(en.readings.why.mahadashaRules).toBe("You are in the {name} Mahadasha. {Planet} rules your {house} house and sits in your {house2} house.");
    expect(en.readings.why.mahadashaRulesHere).toBe("You are in the {name} Mahadasha, and {planet} rules and sits in your {house} house.");
    // the Mahadasha reading's heading line is the Mahadasha tier colour
    expect(readFileSync(join(WEB, "app/house-card.tsx"), "utf8")).toContain('<ReadingBlock view={rv.mahadasha} t={t} tone="mahadasha" />');
    expect(/\n\.reading-block-mahadasha \{([^}]*)\}/.exec(css)![1]).toContain("--sub-heading-line: var(--tier-1);");
  });

  it("the Sun and the Moon: \"the Sun\" inside a sentence, \"The Sun\" at its start; the lord heading \"Its lord, the Sun\"", () => {
    const h12 = houseReadingsView(12, sample, src, en); // Sun and Mercury in Cancer
    expect(h12.planets[0]!.blocks[0]!.why).toBe("The Sun is in your 12th house.");
    expect(h12.together[0]!.why).toBe("The Sun and Mercury share your 12th house.");
    expect(houseReadingsView(1, sample, src, en).lord!.why).toBe("The Sun rules your 1st house and sits in your 12th house.");
    expect(houseCardView("d1", 1, listContext(sample, en)).lordHeading).toBe("Its lord, the Sun");
    expect(houseCardView("d1", 10, listContext(sample, en)).lordHeading).toBe("Its lord, Venus");
  });
});

describe("2. \"Your chart in words\": Lagna, the Moon in its sign, the birth star", () => {
  it.each([["sample", sample] as const, ...births.map((b) => [b.id, responseOf(b)] as const)])("%s", (_id, res) => {
    const { chart } = res;
    const v = chartWordsView(chart, src, en);
    expect(v.reminder).toBe(content.reminderLine());
    expect(v.blocks.map((b) => [b.id, b.why])).toEqual([
      [content.lagna(chart.bodies.La.sign)!.id, `Your Lagna is ${sign(chart.bodies.La.sign)}.`],
      [content.planetInSign("Mo", chart.bodies.Mo.sign)!.id, `Your Moon is in ${sign(chart.bodies.Mo.sign)}.`],
      [content.birthStar(chart.bodies.Mo.nakshatra)!.id, `Your birth star is ${en.chart.nakshatras[chart.bodies.Mo.nakshatra - 1]}.`],
    ]);
  });

  it("the sample: Leo Lagna, the Moon in Aquarius, Dhanishta; under the fact tiles in the Birth chart section", () => {
    expect(chartWordsView(sample.chart, src, en).blocks.map((b) => b.title)).toEqual(["Leo Lagna", "Moon in Aquarius", content.birthStar(23)!.title]);
    const section = readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8");
    expect(section.indexOf("<ChartWords result={result} t={t} />")).toBeGreaterThan(section.indexOf('<ul className="fact-tiles">'));
    // no "i" on these three (D-251): the tiles above already say why
    const html = renderToStaticMarkup(createElement(ReadingBlock, { view: chartWordsView(sample.chart, src, en).blocks[0]!, t: en, info: false }));
    expect(html).not.toContain("info-button");
    expect(readFileSync(join(WEB, "app/chart-words.tsx"), "utf8")).toContain("<ReadingBlock key={b.key} view={b} t={t} info={false} />");
    expect(/\n\.reading-group \{([^}]*)\}/.exec(css)![1]).toContain("max-width: 720px;");
  });
});

describe("3. the reading block", () => {
  const full: ReadingBlockView = { key: "k", id: "x", pending: false, title: "Leo Lagna", nutshell: "Warm.", body: "The whole reading.", why: "Your Lagna is Leo." };
  const html = renderToStaticMarkup(createElement(ReadingBlock, { view: full, t: en }));

  it("folded by default: title, nutshell, the body hidden, \"Read more\" with aria-expanded=false, 44 px tall", () => {
    expect(html).toMatch(/<h3 class="sub-heading reading-title">Leo Lagna<\/h3>/);
    expect(html).toContain('<p class="reading-nutshell">Warm.</p>');
    expect(html).toMatch(/<p id="[^"]+" class="reading-body" hidden="">The whole reading\.<\/p>/);
    expect(html).toMatch(/<button type="button" class="reading-toggle" aria-expanded="false" aria-controls="[^"]+">Read more<\/button>/);
    expect(/\n\.reading-toggle \{([^}]*)\}/.exec(css)![1]).toContain("min-height: 44px;");
    expect(en.readings.showLess).toBe("Show less");
    expect(readFileSync(join(WEB, "components/reading-block.tsx"), "utf8")).toContain("{open ? r.showLess : r.readMore}");
  });

  it("the \"i\": \"Why am I seeing this?\" → \"Why this reading\" and the factor line, nothing else (no Sources link, D-251, D-252); no citations or ids", () => {
    expect(html).toContain('aria-label="Why am I seeing this?"');
    const panel = /<div id="[^"]+-panel" role="dialog"[\s\S]*?<\/div><\/div>/.exec(html)![0];
    expect(text(panel)).toBe("Why this reading Your Lagna is Leo.");
    expect(html).not.toMatch(/<a |Sources and credits/);
    expect(en.readings).not.toHaveProperty("sources");
    expect(html).not.toContain(">x<"); // the reading's id never shows
  });

  it("a one-liner shows its whole line and has no button", () => {
    const one = renderToStaticMarkup(createElement(ReadingBlock, { view: { ...full, nutshell: null }, t: en }));
    expect(one).toContain('<p class="reading-body reading-one-liner">The whole reading.</p>');
    expect(one).not.toContain("reading-toggle");
  });

  it("the whole-chart line is a group line (13/20 muted), never inside a block", () => {
    expect(renderToStaticMarkup(createElement(ReadingGroupLine, { text: content.reminderLine() }))).toBe(`<p class="reading-reminder">${content.reminderLine()}</p>`);
    expect(html).not.toContain(content.reminderLine());
    expect(/\n\.reading-reminder \{([^}]*)\}/.exec(css)![1]).toMatch(/font-size: 13px;\n  line-height: 20px;\n  color: var\(--muted\);/);
  });
});

describe("4. loading and failure", () => {
  it("while loading, the same slots as when loaded, held empty (no texts); failed, the facts only", () => {
    for (let h = 1; h <= 12; h++) {
      const loaded = houseBlocksInOrder(houseReadingsView(h, sample, src, en)).map((x) => x.key);
      const waiting = houseBlocksInOrder(houseReadingsView(h, sample, null, en));
      expect(waiting.map((x) => x.key)).toEqual(loaded);
      expect(waiting.every((x) => x.pending && x.body === "")).toBe(true);
    }
    const ctx = listContext(sample, en);
    const wait = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 1, ctx), result: sample, readings: { status: "loading", src: null }, t: en, titleId: "h" }));
    expect(wait).toContain('class="reading-block reading-block-wait" aria-hidden="true"');
    const failed = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 1, ctx), result: sample, readings: { status: "failed", src: null }, t: en, titleId: "h" }));
    expect(failed).not.toContain("reading-block");
    expect(failed).toContain("Planets in this house");
  });

  it("the page's first load holds no readings: only the loader imports the package, and only with import()", () => {
    const files = walk(WEB).filter((f) => /\.(tsx?|mjs)$/.test(f) && !f.endsWith(".test.ts"));
    const users = files.filter((f) => /@jathag\/content/.test(readFileSync(f, "utf8")));
    for (const f of users) {
      const s = readFileSync(f, "utf8");
      const statics = [...s.matchAll(/^import (?!type )[^;]*from "@jathag\/content[^"]*";/gm)];
      expect(statics, f).toHaveLength(0);
    }
    const loader = readFileSync(join(WEB, "lib/readings-loader.ts"), "utf8");
    expect(loader.match(/import\("@jathag\/content\/[^"]+"\)/g)).toHaveLength(13); // 9 in part 1 + mahadasha, antardasha, sade-sati, transit-from-moon (0.7.5.3.2)
  });
});

describe("5. Navamsa and divisional cards: unchanged, no readings", () => {
  it.each(["d9", "d10", "d60"] as const)("%s", (kind) => {
    const ctx = listContext(sample, en);
    for (let h = 1; h <= 12; h++) {
      const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView(kind, h, ctx), result: sample, readings: { status: "ready", src }, t: en, titleId: "h" }));
      expect(html).not.toMatch(/reading-|data-card-part|house-tiles|Together here/);
      expect(html).toContain("house-card-grid house-card-grid-d9");
    }
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    if (f === "node_modules" || f.startsWith(".")) return [];
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe("6. no reading text is typed into apps/web (all of it comes from @jathag/content)", () => {
  const files = walk(WEB).filter((f) => /\.(tsx?|json|css|md)$/.test(f));
  const sources = files.map((f) => readFileSync(f, "utf8"));
  const dataDir = join(WEB, "../../packages/content/data/en");
  const texts = readdirSync(dataDir).flatMap((f) => {
    const d = JSON.parse(readFileSync(join(dataDir, f), "utf8"));
    if (d.readings) return (d.readings as { body: string; nutshell: string | null }[]).flatMap((r) => [r.body, ...(r.nutshell ? [r.nutshell] : [])]);
    // the pop-ups' explanations and the whole-chart line (their short question labels, such as
    // "What is Sade Sati?", may also be FAQ questions on the About page)
    return Object.values(d.texts as Record<string, Record<string, string>>).flatMap((x) => [x.body!, ...(x.more ? [x.more] : [])]);
  });
  it("checks every body, nutshell and on-screen text (764 readings)", () => expect(texts.length).toBeGreaterThan(764));
  it("none of them appears in any file", () => {
    for (const t of texts) {
      // a long enough piece to be the reading's own (the short pop-up "more" lines included)
      const probe = t.length > 40 ? t.slice(0, 40) : t;
      for (let i = 0; i < sources.length; i++) expect(sources[i]!.includes(probe), `${files[i]}: ${probe}`).toBe(false);
    }
  });
});

describe("7. widths on 360 / 390 px phones and contrast", () => {
  const ctx = listContext(sample, en);
  it("every D1 house card with all its readings: no fixed widths, no scroll box; long titles and names wrap", () => {
    for (let h = 1; h <= 12; h++) {
      const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", h, ctx), result: sample, readings: { status: "ready", src }, t: en, titleId: "h" }));
      expect(html).not.toMatch(/(?<![\w-])(?:min-)?w-\[\d/);
      expect(html).not.toMatch(/\boverflow(?:-[xy])?-(?:auto|scroll)\b/);
    }
    for (const rule of ["reading-title", "house-part-title", "house-card-title"]) expect(new RegExp(`\\n\\.${rule} \\{[^}]*overflow-wrap: anywhere;`).test(css), rule).toBe(true);
    // the SIGN · LORD · PLANETS values shrink to fit their widest word instead of breaking it (0.9.7a, D-251)
    expect(/\n\.house-tile-value \{([^}]*)\}/.exec(css)![1]).toContain("font-size: max(12px, min(18px, calc(100cqi / var(--word-em, 1))));");
    expect(/\n\.house-tile-value \{([^}]*)\}/.exec(css)![1]).toContain("overflow-wrap: normal;");
    expect(/\n\.house-tile \{([^}]*)\}/.exec(css)![1]).toContain("container-type: inline-size;");
    // the three tiles share the width; the column is at most 720 px and centred
    expect(/\n\.house-tiles \{([^}]*)\}/.exec(css)![1]).toContain("flex-wrap: wrap;"); // three in a row; one column only below --stack-at (D-309)
    expect(/\n\.house-tile \{([^}]*)\}/.exec(css)![1]).toContain("min-width: 0;");
    // the jump chips scroll sideways inside the card's top row, never the page
    expect(/\n\.card-jump-list \{([^}]*)\}/.exec(css)![1]).toContain("overflow-x: auto;");
    expect(css).toMatch(/@media \(width >= 40rem\) \{\n  \.card-jump \{\n    display: none;/);
  });

  it("\"Planets today\" fits 360 px on phones: narrower cells and two-line \"From\" headings (D-247)", () => {
    const block = /@media \(width < 40rem\) \{\n  \.data-table\.transit-table th,[\s\S]*?\n\}/.exec(css)![0];
    expect(block).toContain("padding-left: 8px;");
    expect(block).toContain("padding-right: 8px;");
    expect(block).toMatch(/\.data-table\.transit-table thead th \{\n    white-space: normal;/);
    expect(readFileSync(join(WEB, "app/transit-list.tsx"), "utf8")).toContain('className="data-table transit-table w-full');
  });

  const token = (name: string) => {
    const v = [...css.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`, "g"))].map((m) => m[1]!);
    return [v[0]!, v[1]!] as const;
  };
  it.each([
    ["ink", "card", "titles, nutshells, bodies"],
    ["muted", "card", "the whole-chart line, tile labels"],
    ["accent-text", "card", "Read more / Show less, the Sources link"],
    ["on-accent", "accent", "the current jump chip"],
    ["tier-1", "card", "the Mahadasha reading's heading line (3:1 needed, 4.5 held)"],
  ])("%s on %s (%s): 4.5:1 in both themes", (fg, bg) => {
    for (const i of [0, 1]) expect(contrast(token(fg)[i]!, token(bg)[i]!)).toBeGreaterThanOrEqual(4.5);
  });
});
