// Readings on screen, part 2 (step 0.7.5.3.2, D-253, design spec §6.13 last paragraph, FR-UI-05,
// FR-CONT-01). Tests:
// 1. while loading: every group holds its slots (no texts), and nothing says "Coming soon";
// 2. all 29 reference births at the fixed date of part 1: Right now (the Mahadasha reading, its planet's
//    house reading, the Antardasha one-liner, each with its factor line; none without a Mahadasha), the Sade
//    Sati section (the running phase or nothing), the four slow planets from the Moon; the reading ids
//    re-derived here from the chart data;
// 3. every Mahadasha and Antardasha period card, every Sade Sati card (three phases, "Now" only on the
//    running phase of the running Sade Sati) and every transit card (nine planets) of every birth;
// 4. the house card's "Open this Mahadasha →" opens the running Mahadasha card on top, focus back to it;
// 5. the blocks: folded by default with aria-expanded, one-liners without a button, the whole-chart line
//    only above groups with a full or short reading, the term "i" beside each group heading;
// 6. a failed load leaves the facts only; the loader's parts and what each screen asks for;
// 7. widths at 360 / 390 px with everything open, the Antardasha colour's contrast in both themes;
// 8. the About page's "Does Jathag explain …" anchor and the home page's list.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import * as content from "@jathag/content";
import en from "../messages/en.json";
import { HouseCardBody } from "../app/house-card";
import { PeriodCardBody } from "../app/period-card";
import { SadeSatiCardBody } from "../app/sade-sati-card";
import { RightNowReadings, SadeSatiNowReadings, SlowTransitReadings } from "../app/section-readings";
import { TransitCardBody } from "../app/transit-card";
import { faqIds, questionFromHash } from "./about";
import { contrast } from "./contrast";
import { houseCardView } from "./house-card";
import { GRAHA_ORDER, listContext, type GrahaCode } from "./list-context";
import { periodCardView } from "./period-view";
import {
  periodCardReadingsView,
  rightNowReadingsView,
  sadeSatiCardReadingsView,
  sadeSatiNowReadingsView,
  slowTransitReadings,
  transitReading,
  type ReadingSource,
} from "./readings";
import { CHART_WORDS, HOUSE_CARD, loadReadings, PERIODS, SADE_SATI, TRANSITS } from "./readings-loader";
import { sadeSatiCardView } from "./sade-sati-view";
import { transitCardView } from "./transit-card";

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const WEB = join(import.meta.dirname, "..");
const births: Birth[] = JSON.parse(readFileSync(join(WEB, "../../tests/reference/births.json"), "utf8")).births;
const AS_OF = "2026-12-01T12:00:00Z"; // the fixed date of part 1 (lib/readings.test.ts)
const src: ReadingSource = content;
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const read = (f: string) => readFileSync(join(WEB, f), "utf8");

const requestOf = (b: Birth) => ({
  date: b.date,
  time: b.time.length === 5 ? b.time : b.time.slice(0, 8),
  manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) },
});
const responses: [string, ChartResponse][] = births.map((b) => [b.id, calculateChartResponse(requestOf(b), { asOf: AS_OF })]);
/** The sample chart (the made-up R01 birth of /chart?sample). */
const sample = calculateChartResponse({ date: "1992-08-14", time: "06:45", manual: { lat: 13.0878, lng: 80.2785, utcOffsetSeconds: 19800 } }, { asOf: AS_OF });

const ord = (n: number) => en.chart.southChart.ordinals[n - 1]!;
const sign = (n: number) => en.chart.signs[n - 1]!;
const name = (g: GrahaCode) => en.chart.bodies[g];
const ref = (g: GrahaCode) => ({ Su: "the Sun", Mo: "the Moon" } as Record<string, string>)[g] ?? name(g);
const Ref = (g: GrahaCode) => ref(g).charAt(0).toUpperCase() + ref(g).slice(1);
const lc = (g: GrahaCode) => g.toLowerCase();
const pad = (n: number) => String(n).padStart(2, "0");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const ids = (html: string) => [...html.matchAll(/data-reading="([^"]+)"/g)].map((m) => m[1]);
const html = (el: ReactElement) => renderToStaticMarkup(el);
/** The house counted from the Moon sign, worked out here (1 = the Moon sign itself). */
const fromMoon = (s: number, moon: number) => ((s - moon + 12) % 12) + 1;
const TERM = { mahadasha: "What is a Mahadasha?", antardasha: "What is an Antardasha?", sade_sati: "What is Sade Sati?" };
/** Since 0.9.7a (D-299, spec §6.13): the whole-chart line is never shown in these groups; it is the last
 *  paragraph of the group's term "i", exactly once. */
const reminderInI = (out: string) => {
  expect(out).not.toContain("reading-reminder");
  expect(out.split(content.reminderLine()).length - 1).toBe(1);
  expect(out).toContain(`<p class="info-panel-more" data-reminder="">${content.reminderLine()}</p></div></div></span>`);
};

// ---------------------------------------------------------------- 1. before anything is loaded

describe("1. while loading: the slots hold their place, no texts, no Coming soon", () => {
  it("the section groups and the cards render placeholders (aria-busy) before their categories arrive", () => {
    const page = [
      html(createElement(RightNowReadings, { result: sample, t: en })),
      html(createElement(SadeSatiNowReadings, { result: sample, t: en })),
      html(createElement(SlowTransitReadings, { result: sample, t: en })),
    ];
    // Right now: the group title, three slots (no whole-chart line here since 0.9.7a); transits: four slots
    expect(page[0]).toContain('aria-busy="true"');
    expect(page[0]).toContain("What this period may bring");
    expect(page[0].match(/reading-block-wait/g)).toHaveLength(3);
    for (const h of page) expect(h).not.toContain("reading-reminder");
    expect(page[2].match(/reading-block-wait/g)).toHaveLength(4);
    expect(page[2]).not.toContain("reading-reminder");
    const ctx = listContext(sample, en);
    const cards = [
      html(createElement(PeriodCardBody, { view: periodCardView(ctx, [0])!, result: sample, t: en, titleId: "p" })),
      html(createElement(SadeSatiCardBody, { view: sadeSatiCardView(ctx, 1)!, result: sample, t: en, titleId: "s" })),
      html(createElement(TransitCardBody, { view: transitCardView(ctx, "Sa"), result: sample, t: en, titleId: "t" })),
    ];
    expect(cards[0].match(/reading-block-wait/g)).toHaveLength(2);
    expect(cards[1].match(/reading-block-wait/g)).toHaveLength(3);
    expect(cards[2].match(/reading-block-wait/g)).toHaveLength(1);
    for (const h of [...page, ...cards]) {
      expect(h).not.toContain("Coming soon");
      expect(h).not.toMatch(/data-reading="/); // no reading text yet
    }
    // and the facts around them are all there
    expect(text(cards[0])).toContain("Its nine Antardashas");
    expect(text(cards[2])).toContain("Where it passes for you");
  });

  it("the view with nothing loaded: the same slots (keys) as when loaded", () => {
    const [, res] = responses[0]!;
    expect(rightNowReadingsView(res, null, en)!.mahadasha.blocks.map((b) => [b.key, b.pending])).toEqual([["maha", true], ["maha-house", true]]);
    expect(rightNowReadingsView(res, src, en)!.mahadasha.blocks.map((b) => [b.key, b.pending])).toEqual([["maha", false], ["maha-house", false]]);
    expect(slowTransitReadings(res, null, en).map((b) => b.key)).toEqual(slowTransitReadings(res, src, en).map((b) => b.key));
    expect(sadeSatiCardReadingsView(res, 0, null, en).blocks.map((b) => b.key)).toEqual(["ss-rising", "ss-peak", "ss-setting"]);
  });
});

// ---------------------------------------------------------------- 2. the chart page, all 29 births

describe("2. the chart page's lower sections for all 29 reference births", () => {
  beforeAll(() => loadReadings([...PERIODS, ...SADE_SATI, ...TRANSITS]));
  const seen = { maha: 0, noMaha: 0, noAntar: 0, sadeSati: 0, noSadeSati: 0 };

  it("covers 29 births", () => expect(responses).toHaveLength(29));

  it.each(responses)("%s: Right now shows the Mahadasha, its planet's house and the Antardasha, in order", (_, res) => {
    const md = res.dashas.current.mahadasha?.lord as GrahaCode | undefined;
    const out = html(createElement(RightNowReadings, { result: res, t: en }));
    if (!md) {
      seen.noMaha++;
      expect(out).toBe("");
      return;
    }
    seen.maha++;
    const mdIn = res.chart.bodies[md].house;
    const ad = res.dashas.current.antardasha?.lord as GrahaCode | undefined;
    const want = [`maha_${lc(md)}`, `maha_house_${lc(md)}_${pad(mdIn)}`, ...(ad ? [`antar_${lc(md)}_${lc(ad)}`] : [])];
    if (!ad) seen.noAntar++;
    expect(ids(out)).toEqual(want);
    const v = rightNowReadingsView(res, src, en)!;
    expect(v.mahadasha.blocks.map((b) => b.why)).toEqual([
      `You are in the ${name(md)} Mahadasha.`,
      `You are in the ${name(md)} Mahadasha, and ${ref(md)} sits in your ${ord(mdIn)} house.`,
    ]);
    if (ad) expect(v.antardasha!.blocks[0]!.why).toBe(`You are in the ${name(ad)} Antardasha of the ${name(md)} Mahadasha.`);
    // group → "Mahadasha" (term i, the whole-chart line its last paragraph) → "Antardasha" (term i)
    const t = text(out);
    expect(t.startsWith("What this period may bring Mahadasha")).toBe(true);
    reminderInI(out);
    expect(out.indexOf(content.reminderLine())).toBeLessThan(out.indexOf('data-subgroup="antardasha"') >>> 0); // in the Mahadasha "i"
    expect(out).toContain(`aria-label="${TERM.mahadasha}"`);
    if (ad) expect(out).toContain(`aria-label="${TERM.antardasha}"`);
    // the readings' heading lines in their tier colours
    expect(out.match(/reading-block reading-block-mahadasha/g)).toHaveLength(2);
    expect(out.match(/reading-block reading-block-antardasha/g) ?? []).toHaveLength(ad ? 1 : 0);
  });

  it("no Mahadasha running (before birth, or after the 120-year cycle): no group at all", () => {
    const b = births[0]!;
    for (const asOf of ["1800-06-01T00:00:00Z", "2300-01-01T00:00:00Z"]) {
      const res = calculateChartResponse(requestOf(b), { asOf });
      expect(res.dashas.current.mahadasha).toBeNull();
      expect(rightNowReadingsView(res, src, en)).toBeNull();
      expect(html(createElement(RightNowReadings, { result: res, t: en }))).toBe("");
    }
  });

  it.each(responses)("%s: the Sade Sati section shows the running phase, or nothing", (_, res) => {
    const phase = res.transits.sadeSati.status.phase;
    const out = html(createElement(SadeSatiNowReadings, { result: res, t: en }));
    if (phase === "none") {
      seen.noSadeSati++;
      expect(out).toBe("");
      expect(sadeSatiNowReadingsView(res, src, en)).toBeNull();
      return;
    }
    seen.sadeSati++;
    expect(ids(out)).toEqual([`sadesati_${phase}`]);
    expect(text(out).startsWith("What this phase may bring")).toBe(true);
    expect(out).toMatch(/<h3 id="[^"]+" class="sub-heading reading-group-title">What this phase may bring<\/h3><span class="reading-group-term">/);
    expect(out).toContain(`aria-label="${TERM.sade_sati}"`);
    reminderInI(out);
  });

  it.each(responses)("%s: Transits shows Saturn, Jupiter, Rahu, Ketu from the Moon sign (the table's number), one-liners", (_, res) => {
    const moon = res.chart.bodies.Mo.sign;
    const want = (["Sa", "Ju", "Ra", "Ke"] as const).map((g) => {
      const h = fromMoon(res.transits.positions[g].sign, moon);
      expect(h).toBe(res.transits.positions[g].houseFromMoon); // the same number as the "From Moon" column
      return `transit_${lc(g)}_${pad(h)}`;
    });
    const out = html(createElement(SlowTransitReadings, { result: res, t: en }));
    expect(ids(out)).toEqual(want);
    expect(out).not.toContain("reading-reminder"); // one-liners only: no whole-chart line
    expect(out).not.toContain("reading-toggle"); // no "Read more"
    expect(out).not.toContain("info-trigger-term"); // no term "i" on this group
    expect(text(out).startsWith("The slow planets, from your Moon")).toBe(true);
    for (const g of ["Su", "Mo", "Ma", "Me", "Ve"]) expect(out).not.toContain(`transit_${g.toLowerCase()}_`);
  });

  it("all cases came up: a Mahadasha running or not (births whose 120-year cycle has ended), Sade Sati running or not", () => {
    expect(seen.maha + seen.noMaha).toBe(29);
    expect(seen.maha).toBeGreaterThan(20);
    expect(seen.noMaha).toBeGreaterThan(0);
    expect(seen.sadeSati).toBeGreaterThan(0);
    expect(seen.noSadeSati).toBeGreaterThan(0);
  });

  it("the transit readings' titles say they are counted from the Moon (FR-CONT-01)", () => {
    for (const g of GRAHA_ORDER) for (let h = 1; h <= 12; h++) expect(content.transitFromMoon(g, h)!.title).toMatch(/from your Moon/);
  });
});

// ---------------------------------------------------------------- 3. every card of every birth

describe("3. the period, Sade Sati and transit cards of every birth", () => {
  beforeAll(() => loadReadings([...PERIODS, ...SADE_SATI, ...TRANSITS]));

  it.each(responses)("%s: every Mahadasha card (whole-chart line, Mahadasha, its house) and every Antardasha card (the one-liner)", (_, res) => {
    const ctx = listContext(res, en);
    let antars = 0;
    res.dashas.vimshottari.mahadashas.forEach((m, i) => {
      const md = m.lord as GrahaCode;
      const mdIn = res.chart.bodies[md].house;
      const out = html(createElement(PeriodCardBody, { view: periodCardView(ctx, [i])!, result: res, t: en, titleId: "p" }));
      expect(ids(out), `maha ${i}`).toEqual([`maha_${lc(md)}`, `maha_house_${lc(md)}_${pad(mdIn)}`]);
      expect(text(out)).toContain("What this period means");
      expect(out).toContain(`aria-label="${TERM.mahadasha}"`);
      reminderInI(out);
      expect(out).not.toContain("Coming soon");
      const v = periodCardReadingsView(res, [i], src, en)!;
      expect(v.blocks.map((b) => b.why)).toEqual([`This is the ${name(md)} Mahadasha.`, `${Ref(md)} is in your ${ord(mdIn)} house.`]);
      m.antardashas.forEach((a, j) => {
        const ad = a.lord as GrahaCode;
        const card = html(createElement(PeriodCardBody, { view: periodCardView(ctx, [i, j])!, result: res, t: en, titleId: "a" }));
        expect(ids(card)).toEqual([`antar_${lc(md)}_${lc(ad)}`]);
        expect(card).toContain(`aria-label="${TERM.antardasha}"`);
        expect(card).not.toContain("reading-reminder"); // a one-liner only: no whole-chart line, not even in the "i"
        expect(card).not.toContain(content.reminderLine());
        expect(card).not.toContain("reading-toggle");
        expect(card).toContain("reading-block reading-block-antardasha");
        expect(periodCardReadingsView(res, [i, j], src, en)!.blocks[0]!.why).toBe(`This is the ${name(ad)} Antardasha of the ${name(md)} Mahadasha.`);
        antars++;
      });
    });
    expect(antars).toBe(81);
    // there is no Pratyantardasha card, and no reading for that level
    expect(periodCardReadingsView(res, [0, 0, 0], src, en)).toBeNull();
  });

  it.each(responses)("%s: every Sade Sati card shows rising, peak, setting; \"Now\" only on today's phase of the running one", (_, res) => {
    const ctx = listContext(res, en);
    const st = res.transits.sadeSati.status;
    res.transits.sadeSati.periods.forEach((_p, i) => {
      const out = html(createElement(SadeSatiCardBody, { view: sadeSatiCardView(ctx, i)!, result: res, t: en, titleId: "s" }));
      expect(ids(out)).toEqual(["sadesati_rising", "sadesati_peak", "sadesati_setting"]);
      expect(out).toContain(`aria-label="${TERM.sade_sati}"`);
      reminderInI(out);
      expect(out).not.toContain("Coming soon");
      const running = st.current?.index === i && st.phase !== "none";
      const marks = [...out.matchAll(/data-reading="(sadesati_\w+)"[\s\S]*?(?=data-reading=|$)/g)].filter((m) => m[0].includes("data-reading-mark")).map((m) => m[1]);
      expect(marks).toEqual(running ? [`sadesati_${st.phase}`] : []);
      if (running) expect(out).toMatch(/<span class="status-chip reading-mark" data-reading-mark="">Now<\/span>/);
      // the factor lines: the phase's own sentence with this chart's signs
      const signs = res.transits.sadeSati.signs;
      expect(sadeSatiCardReadingsView(res, i, src, en).blocks.map((b) => b.why)).toEqual([
        `Saturn in ${sign(signs.rising)}, the sign before your Moon sign.`,
        `Saturn in ${sign(signs.peak)}, your Moon sign.`,
        `Saturn in ${sign(signs.setting)}, the sign after your Moon sign.`,
      ]);
    });
  });

  it.each(responses)("%s: every transit card of the nine planets shows its one-liner, from the Moon", (_, res) => {
    const ctx = listContext(res, en);
    const moon = res.chart.bodies.Mo.sign;
    for (const g of GRAHA_ORDER) {
      const pos = res.transits.positions[g];
      const h = fromMoon(pos.sign, moon);
      const view = transitCardView(ctx, g);
      // the card's own line says the same number
      expect(view.moonText.startsWith(`The ${ord(h)} sign from your Moon sign`)).toBe(true);
      const out = html(createElement(TransitCardBody, { view, result: res, t: en, titleId: "t" }));
      expect(ids(out)).toEqual([`transit_${lc(g)}_${pad(h)}`]);
      expect(text(out)).toContain(`What this transit means ${content.transitFromMoon(g, h)!.title}`);
      expect(out).not.toContain("reading-reminder");
      expect(out).not.toContain(content.reminderLine()); // no "i" to carry it
      expect(out).not.toContain("What is"); // no term "i"
      expect(out).not.toContain("Coming soon");
      expect(transitReading(res, g, src, en)!.why).toBe(`${Ref(g)} is in ${sign(pos.sign)} today, the ${ord(h)} sign from your Moon sign.`);
    }
  });
});

// ---------------------------------------------------------------- 4. the house card's link

describe("4. the house card: \"Open this Mahadasha →\" under the Mahadasha-by-house reading", () => {
  it("shows with the reading only, and calls the opener with the link itself", () => {
    const ctx = listContext(sample, en);
    let withLink = 0;
    for (let h = 1; h <= 12; h++) {
      const calls: HTMLElement[] = [];
      const out = html(
        createElement(HouseCardBody, {
          view: houseCardView("d1", h, ctx),
          result: sample,
          readings: { status: "ready", src },
          t: en,
          titleId: "h",
          onMahadasha: (el: HTMLElement) => calls.push(el),
        }),
      );
      const hasReading = /data-reading="maha_house_/.test(out);
      expect(out.includes("data-open-mahadasha"), `house ${h}`).toBe(hasReading);
      if (hasReading) {
        withLink++;
        expect(out).toMatch(/<p class="text-\[15px\] leading-6" data-open-mahadasha=""><button type="button" class="house-card-link text-left">Open this Mahadasha <span aria-hidden="true">→<\/span><\/button><\/p>/);
        // right after the reading, inside "Right now"
        expect(out.indexOf("data-open-mahadasha")).toBeGreaterThan(out.indexOf('data-reading="maha_house_'));
      }
    }
    expect(withLink).toBeGreaterThan(0);
  });

  it("the card host opens the running Mahadasha's card ON TOP, growing from the link, focus back to it", () => {
    const host = read("app/card-host.tsx");
    expect(host).toMatch(/onMahadasha=\{\(el\) => \{\s*const path = result\.dashas\.current\.mahadasha\?\.path;\s*if \(path\) periodOnTop\(\[\.\.\.path\], el\);/);
    // periodOnTop = the same opener the other card links use (on top; source and focus = the link)
    expect(host).toMatch(/const periodOnTop = useCallback\(\s*\(path: number\[\], el: HTMLElement\) => openPeriod\(\{ path, onTop: true, source: \(\) => rectOf\(el\), focusBack: \(\) => el \}\)/);
  });

  it("no link while the reading is still loading", () => {
    const out = html(
      createElement(HouseCardBody, {
        view: houseCardView("d1", sample.chart.bodies[sample.dashas.current.mahadasha!.lord as GrahaCode].house, listContext(sample, en)),
        result: sample,
        readings: { status: "loading", src: null },
        t: en,
        titleId: "h",
        onMahadasha: () => {},
      }),
    );
    expect(out).not.toContain("data-open-mahadasha");
  });
});

// ---------------------------------------------------------------- 5. the blocks and the groups

describe("5. the blocks and the groups", () => {
  beforeAll(() => loadReadings([...PERIODS, ...SADE_SATI, ...TRANSITS]));

  it("full and short readings fold to their nutshell (aria-expanded=false, body hidden); one-liners show whole with no button", () => {
    const out = html(createElement(RightNowReadings, { result: sample, t: en }));
    const blocks = out.split("<article").slice(1);
    expect(blocks).toHaveLength(3);
    for (const b of blocks.slice(0, 2)) {
      expect(b).toContain('class="reading-nutshell"');
      expect(b).toMatch(/<p id="[^"]+" class="reading-body" hidden="">/);
      expect(b).toMatch(/<button type="button" class="reading-toggle" aria-expanded="false" aria-controls="[^"]+">Read more<\/button>/);
    }
    expect(blocks[2]).toContain('class="reading-body reading-one-liner"');
    expect(blocks[2]).not.toContain("reading-toggle");
    // every block keeps its "Why am I seeing this?" (FR-UI-05)
    expect(out.match(/aria-label="Why am I seeing this\?"/g)).toHaveLength(3);
  });

  it("each term \"i\" sits beside its group heading (one row), with the package's texts", () => {
    const out = html(createElement(RightNowReadings, { result: sample, t: en }));
    for (const [word, id] of [["Mahadasha", "mahadasha"], ["Antardasha", "antardasha"]] as const) {
      const re = new RegExp(`<div class="reading-group-head"><h4 class="sub-heading reading-subgroup-title">${word}</h4><span class="reading-group-term">[\\s\\S]*?aria-label="${TERM[id].replace("?", "\\?")}"`);
      expect(out).toMatch(re);
      expect(content.term(id)!.label).toBe(TERM[id]);
    }
    const ss = html(createElement(SadeSatiCardBody, { view: sadeSatiCardView(listContext(sample, en), 1)!, result: sample, t: en, titleId: "s" }));
    expect(ss).toMatch(/<div class="reading-group-head"><h2 id="s-meaning" class="type-h3">What this Sade Sati means<\/h2><span class="reading-group-term">/);
  });

  it("the groups sit in the 720 px centred column, below each section's own layout", () => {
    expect(/\n\.reading-group \{([^}]*)\}/.exec(css)![1]).toMatch(/max-width: 720px;[\s\S]*margin-inline: auto;/);
    // the last thing in each section
    expect(read("app/right-now.tsx")).toMatch(/<\/div>\s*<\/div>\s*<RightNowReadings result=\{ctx\.result\} t=\{t\} \/>\s*<\/ChartSection>/);
    expect(read("app/transit-list.tsx")).toMatch(/<\/PhoneOpener>\s*<\/div>\s*<SlowTransitReadings result=\{ctx\.result\} t=\{ctx\.t\} \/>\s*<\/ChartSection>/);
    // Sade Sati: under the status card, above "All … Sade Sati periods"
    const ss = read("app/sade-sati-section.tsx");
    expect(ss.indexOf("<SadeSatiNowReadings")).toBeGreaterThan(ss.indexOf('className={card.phase === "none" ? "ss-status mt-6"'));
    expect(ss.indexOf("<SadeSatiNowReadings")).toBeLessThan(ss.indexOf('data-fold-button="sade-sati"'));
    // the transit group is not inside the phone fold: shown whether or not the table is folded
    expect(read("app/transit-list.tsx").indexOf("<SlowTransitReadings")).toBeGreaterThan(read("app/transit-list.tsx").indexOf("</tbody>"));
  });

  it("the new words, exactly as in the handoff; the Coming soon lines are gone", () => {
    const r = en.readings;
    expect([r.periodGroup, r.mahadashaGroup, r.antardashaGroup, r.phaseGroup, r.slowGroup, r.openMahadasha]).toEqual([
      "What this period may bring",
      "Mahadasha",
      "Antardasha",
      "What this phase may bring",
      "The slow planets, from your Moon",
      "Open this Mahadasha",
    ]);
    expect([en.periodCard.meaningHeading, en.sadeSatiCard.meaningHeading, en.transitCard.meaningHeading]).toEqual([
      "What this period means",
      "What this Sade Sati means",
      "What this transit means",
    ]);
    for (const k of ["periodCard", "sadeSatiCard", "transitCard"] as const) expect(en[k]).not.toHaveProperty("meaningText");
    for (const f of ["app/period-card.tsx", "app/sade-sati-card.tsx", "app/transit-card.tsx"]) expect(read(f)).not.toMatch(/Tag kind="soon"|meaningText/);
  });
});

// ---------------------------------------------------------------- 6. failure and loading parts

describe("6. a failed load leaves the facts only; what each screen loads", () => {
  it("every group returns nothing when its categories fail to load (the facts around it stay)", () => {
    const s = read("app/section-readings.tsx");
    expect(s.match(/state\.status === "failed"\) return null;/g)).toHaveLength(6);
    // the cards draw their facts whatever happens to the readings (the group is a separate component)
    for (const f of ["app/period-card.tsx", "app/sade-sati-card.tsx", "app/transit-card.tsx"]) expect(read(f)).toMatch(/\{result && <\w+Readings? result=\{result\}/);
  });

  it("the parts: the chart page's sections ask for theirs on start, the cards the same sets", () => {
    expect(PERIODS).toEqual(["mahadasha", "mahadashaByHouse", "antardasha", "onScreen"]);
    expect(SADE_SATI).toEqual(["sadeSati", "onScreen"]);
    expect(TRANSITS).toEqual(["transitFromMoon"]);
    // the categories that existed before stay as they were
    expect(CHART_WORDS).toEqual(["lagna", "planetInSign", "birthStar", "onScreen"]);
    expect(HOUSE_CARD).toContain("mahadashaByHouse");
    const loader = read("lib/readings-loader.ts");
    for (const f of ["mahadasha", "antardasha", "sade-sati", "transit-from-moon"]) expect(loader).toContain(`import("@jathag/content/readings/${f}")`);
    const s = read("app/section-readings.tsx");
    expect(s.match(/useReadings\(PERIODS\)/g)).toHaveLength(2);
    expect(s.match(/useReadings\(SADE_SATI\)/g)).toHaveLength(2);
    expect(s.match(/useReadings\(TRANSITS\)/g)).toHaveLength(2);
  });

  it("the subpath files exist in the package (the imports above resolve)", async () => {
    const m = await import("@jathag/content/readings/transit-from-moon");
    expect(m.transitFromMoon("Sa", 1)!.id).toBe("transit_sa_01");
  });
});

// ---------------------------------------------------------------- 7. widths and contrast

describe("7. widths on 360 / 390 px phones and contrast", () => {
  beforeAll(() => loadReadings([...PERIODS, ...SADE_SATI, ...TRANSITS]));

  it("the sections' groups and the three cards with everything open: no fixed widths, no scroll box, titles wrap", () => {
    const ctx = listContext(sample, en);
    const outs = [
      html(createElement(RightNowReadings, { result: sample, t: en })),
      html(createElement(SadeSatiNowReadings, { result: sample, t: en })),
      html(createElement(SlowTransitReadings, { result: sample, t: en })),
      ...sample.dashas.vimshottari.mahadashas.map((_, i) => html(createElement(PeriodCardBody, { view: periodCardView(ctx, [i])!, result: sample, t: en, titleId: "p" }))),
      ...sample.transits.sadeSati.periods.map((_, i) => html(createElement(SadeSatiCardBody, { view: sadeSatiCardView(ctx, i)!, result: sample, t: en, titleId: "s" }))),
      ...GRAHA_ORDER.map((g) => html(createElement(TransitCardBody, { view: transitCardView(ctx, g), result: sample, t: en, titleId: "t" }))),
    ];
    for (const o of outs) {
      // "everything open" is only a hidden attribute away: the body is in the markup either way
      expect(o).not.toMatch(/(?<![\w-])(?:min-)?w-\[\d/);
      expect(o).not.toMatch(/\boverflow(?:-[xy])?-(?:auto|scroll)\b/);
    }
    for (const rule of ["reading-title"]) expect(new RegExp(`\\n\\.${rule} \\{[^}]*overflow-wrap: anywhere;`).test(css), rule).toBe(true);
    // the heading row: the heading may shrink and wrap, the "i" keeps its 44 px
    expect(css).toMatch(/\n\.reading-group-head > :first-child \{\s*min-width: 0;/);
    expect(css).toMatch(/\n\.reading-group-term \{\s*flex: none;/);
  });

  const token = (name: string) => {
    const v = [...css.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`, "g"))].map((m) => m[1]!);
    return [v[0]!, v[1]!] as const;
  };
  it.each([
    ["tier-2", "card", "the Antardasha reading's and sub-group's heading line (3:1 needed, 4.5 held)"],
    ["tier-1", "card", "the Mahadasha reading's and sub-group's heading line"],
    ["accent-text", "accent-soft", "the Sade Sati card's \"Now\" mark (the status chip's colours)"],
  ])("%s on %s (%s): 4.5:1 in both themes", (fg, bg) => {
    for (const i of [0, 1]) expect(contrast(token(fg)[i]!, token(bg)[i]!)).toBeGreaterThanOrEqual(4.5);
  });
});

// ---------------------------------------------------------------- 8. About and home

describe("8. the About page's FAQ anchor and the home page's list", () => {
  it("#faq-meanings still names \"Does Jathag explain what my chart means?\", at the same place in the list", () => {
    expect(questionFromHash("#faq-meanings")).toBe("faq-meanings");
    const about = JSON.parse(read("messages/en-about.json")) as { faq: { groups: { questions: { id: string; question: string }[] }[] } };
    const q = about.faq.groups.flatMap((g) => g.questions).find((x) => x.id === "faq-meanings")!;
    expect(q.question).toBe("Does Jathag explain what my chart means?");
    expect(faqIds().indexOf("faq-meanings")).toBe(faqIds().indexOf("faq-panchanga") + 1);
  });

  it("no screen says the readings are coming (the Navamsa and divisional notes stay: still true)", () => {
    const all = JSON.stringify(en);
    expect(all).not.toMatch(/reading of this (period|Sade Sati|transit) comes/);
    expect(all.match(/come with the readings in a later version/g)).toHaveLength(2); // navamsaNote, vargaNote
    // the home page's three items are gone since 0.9.8 (D-292); the feature cards carry no tag
    expect(JSON.stringify(en.home)).not.toContain("soon");
  });
});
