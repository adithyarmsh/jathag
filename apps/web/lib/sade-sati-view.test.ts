// Step 0.6.3.1 (spec §6.7, §9, §9.1, D-186, D-187): the Sade Sati rows, the Sade Sati card, the Sade Sati
// block of the period cards and the sign changes still to come in an Antardasha card, for R01 (the made-up
// sample chart) at a fixed calculation moment (2 Dec 2026), plus a period running at birth, a "None now"
// moment, and the overlap rules (inside one phase, across phases, no overlap).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { PeriodCardBody, PeriodCardHead } from "../app/period-card";
import { SadeSatiCardBody } from "../app/sade-sati-card";
import { SadeSatiSection } from "../app/sade-sati-section";
import { listContext } from "./list-context";
import { periodSadeSati, signChangesToCome } from "./period-sky";
import { periodCardView } from "./period-view";
import { sadeSatiCardView, sadeSatiRows, statusCardTarget } from "./sade-sati-view";

const R01_REQUEST =
  '{"date":"1992-08-14","time":"06:45","place":{"geonameId":1264527,"lat":13.08784,"lng":80.27847,"timeZone":"Asia/Kolkata","countryCode":"IN","admin1Code":"25","admin2Code":"603"}}';
const r01 = (asOf: string) => listContext(calculateChartResponse(JSON.parse(R01_REQUEST), { asOf }), en);
const ctx = r01("2026-12-02T12:00:00Z");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

describe("Sade Sati rows (test 1, spec §6.7)", () => {
  const rows = sadeSatiRows(ctx);
  it("five rows: Done / Now / Next / Later / Later with their years, dates and ages", () => {
    expect(rows.map((r) => r.statusText)).toEqual(["Done", "Now", "Next", "Later", "Later"]);
    expect(rows.map((r) => r.years)).toEqual(["1990 – 1998", "2020 – 2028", "2049 – 2057", "2079 – 2087", "2108 – 2116"]);
    expect(rows.map((r) => r.ages)).toEqual(["running at birth · to age 5", "age 27 to 35", "age 56 to 64", "age 86 to 94", "age 115 to 123"]);
    expect(rows[0]!.range).toBe("21 Mar 1990 – 17 Apr 1998");
    expect(rows[1]!.range).toBe("24 Jan 2020 – 23 Feb 2028");
    expect(rows[1]!.length).toBe("about 8 years");
  });

  it("only the current row has a bar, in the Right now wording; full button names", () => {
    expect(rows.filter((r) => r.progress).map((r) => r.years)).toEqual(["2020 – 2028"]);
    expect(rows[1]!.progress!.text).toMatch(/^85% through · about 1[45] months left$/);
    expect(rows[1]!.label).toBe(`Sade Sati 2020 to 2028, now, ${rows[1]!.progress!.percent} percent`);
    expect(rows[0]!.label).toBe("Sade Sati 1990 to 1998, done");
    expect(rows[2]!.label).toBe("Sade Sati 2049 to 2057, next");
  });

  it("the rendered section: a status card button opening the running period, five row buttons in the Dasha-row look", () => {
    const html = renderToStaticMarkup(createElement(SadeSatiSection, { ctx }));
    expect(html).toMatch(/<button type="button" class="ss-status ss-status-current mt-6" aria-label="Setting phase, until 23 Feb 2028\. Open this Sade Sati: 2020 – 2028" data-sade-sati="1">/);
    expect(html.match(/<button type="button" class="maha-row maha-row-/g)).toHaveLength(5);
    expect(html.match(/maha-row-done/g)).toHaveLength(1);
    expect(html.match(/class="bar bar-1"/g)).toHaveLength(1);
    expect(text(html)).toContain("Every Sade Sati, birth to 120 years: 5 periods");
    expect(text(html)).toContain("Tap a period to open it.");
    expect(text(html)).toContain("Click a period to open it.");
    // the old openers are gone (the phases are in the card)
    expect(html).not.toContain("opener-button");
    // the only aria-expanded: the section's "i" and the phones' fold button (0.7.5.1, spec §6.13)
    expect([...html.matchAll(/aria-expanded/g)]).toHaveLength(2);
    expect(html).toContain('data-fold-button="sade-sati"');
  });

  it("'None now' (2035): the status card names and opens the next period", () => {
    const none = r01("2035-01-01T00:00:00Z");
    expect(statusCardTarget(none)).toBe(2);
    const html = renderToStaticMarkup(createElement(SadeSatiSection, { ctx: none }));
    expect(text(html)).toContain("No Sade Sati now");
    expect(text(html)).toContain("Open the next Sade Sati");
    expect(html).toContain('class="ss-status mt-6"');
    expect(sadeSatiRows(none).map((r) => r.status)).toEqual(["done", "done", "next", "later", "later"]);
  });
});

describe("the Sade Sati card (test 2, spec §9.1)", () => {
  const v = sadeSatiCardView(ctx, 1)!;
  it("title and NOW chip in the fixed row (no eyebrow, step 0.6.3.3.1), summary with the bar", () => {
    expect([v.chip, v.dialogLabel]).toEqual(["Now", "Sade Sati 2020 – 2028, now"]);
    expect(v.title).toBe("Sade Sati 2020 – 2028");
    expect(v.summaryDates).toBe("24 Jan 2020 – 23 Feb 2028");
    expect(v.summaryRest).toBe("about 8 years · age 27 to 35");
    expect(v.progress).not.toBeNull();
    expect(v.bar.today).not.toBeNull();
  });

  it("the three phases: Capricorn 6th, Aquarius 7th, Pisces 8th with their dates; setting is now", () => {
    expect(v.phases.map((p) => [p.name, p.from, p.current, p.text, p.houseText])).toEqual([
      ["Rising", "24 Jan 2020", false, "Saturn in Capricorn, the sign before your Moon sign.", "Your 6th house (Capricorn)"],
      ["Peak", "29 Apr 2022", false, "Saturn in Aquarius, your Moon sign.", "Your 7th house (Aquarius)"],
      ["Setting", "29 Mar 2025", true, "Saturn in Pisces, the sign after your Moon sign.", "Your 8th house (Pisces)"],
    ]);
    expect(v.bar.segments.map((s) => s.current)).toEqual([false, false, true]);
    expect(v.barText).toBe("Rising from 24 Jan 2020; Peak from 29 Apr 2022; Setting from 29 Mar 2025, running now.");
  });

  it("Saturn's moves: one line per sign, ending with Aries (enters for good 23 Feb 2028), and the end line", () => {
    const nb = (s: string) => s.replace(/ /g, " ");
    expect(v.moves.map((m) => nb(m.text))).toEqual([
      "Capricorn: enters 24 Jan 2020",
      "Aquarius: enters 29 Apr 2022 · moves back 12 Jul 2022 · enters for good 17 Jan 2023",
      "Pisces: enters 29 Mar 2025",
      "Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028",
    ]);
    expect(v.endLine).toBe("When Saturn enters Aries for good, this Sade Sati ends.");
  });

  it("dasha periods: Jupiter Mahadasha (Venus, Sun, Moon, Mars, Rahu) and Saturn Mahadasha (Saturn)", () => {
    expect(v.dashas.map((m) => [m.name, m.when, m.current])).toEqual([
      ["Jupiter Mahadasha", "until 11 Oct 2027", true],
      ["Saturn Mahadasha", "from 11 Oct 2027", false],
    ]);
    expect(v.dashas[0]!.antars.map((a) => [a.name, a.current])).toEqual([
      ["Venus", false],
      ["Sun", false],
      ["Moon", false],
      ["Mars", false],
      ["Rahu", true],
    ]);
    expect(v.dashas[0]!.antarLabel).toBe("Antardashas inside it:");
    expect(v.dashas[1]!.antars.map((a) => a.name)).toEqual(["Saturn"]);
    expect(v.dashas[1]!.antarLabel).toBe("Antardasha inside it:");
    expect(v.dashas[0]!.antars[4]!.label).toBe("Rahu Antardasha in the Jupiter Mahadasha, 17 May 2025 to 11 Oct 2027, now");
  });

  it("the rendered card: house links, dasha buttons, the bar hidden from screen readers with its facts in words, no Coming soon (0.7.5.3.2), clock note", () => {
    const html = renderToStaticMarkup(createElement(SadeSatiCardBody, { view: v, t: en, titleId: "s", onHouse: () => {}, onPeriod: () => {} }));
    expect(html).not.toContain("<h1");
    expect(renderToStaticMarkup(createElement(PeriodCardHead, { view: v, titleId: "s" }))).toBe(
      '<h1 id="s" class="card-head-title">Sade Sati 2020 – 2028</h1><span class="status-chip" data-status-chip="">Now</span>',
    );
    expect(html.match(/data-house="(\d+)"/g)).toEqual(['data-house="6"', 'data-house="7"', 'data-house="8"']);
    expect(html).toContain('<span class="ss-bar-wrap block" aria-hidden="true" data-phase-bar="">');
    expect(html).toContain('<p class="sr-only">Rising from 24 Jan 2020; Peak from 29 Apr 2022; Setting from 29 Mar 2025, running now.</p>');
    expect(html).toContain("ss-antar-link ss-antar-now");
    expect(text(html)).toContain("Rahu (now)");
    expect(text(html)).not.toContain("Coming soon");
    expect(text(html)).toContain("Dates are shown on the clock used at birth (UTC+5:30 for this chart).");
  });

  it("a period running at birth (today in 2026: Done, 'Running at birth'); the same period while it runs (1993: Now)", () => {
    const first = sadeSatiCardView(ctx, 0)!;
    expect([first.chip, first.dialogLabel]).toEqual(["Running at birth", "Sade Sati 1990 – 1998, running at birth"]);
    expect(first.summaryRest).toBe("about 8 years · running at birth · to age 5");
    expect(first.bar.today).toBeNull();
    expect(first.phases.every((p) => !p.current)).toBe(true);
    expect(first.progress).toBeNull();
    const young = sadeSatiCardView(r01("1993-01-01T00:00:00Z"), 0)!;
    expect(young.chip).toBe("Now");
    expect(young.phases.map((p) => p.current)).toEqual([true, false, false]);
    expect(young.dashas.map((m) => m.name)).toEqual(["Mars Mahadasha", "Rahu Mahadasha"]);
  });

  it("'None now': the next period's card says Next, no bar, no Today marker", () => {
    const next = sadeSatiCardView(r01("2035-01-01T00:00:00Z"), 2)!;
    expect(next.chip).toBe("Next");
    expect(next.progress).toBeNull();
    expect(next.bar.today).toBeNull();
  });

  it("no fear-based words anywhere (D-031)", () => {
    const words = JSON.stringify([en.sadeSatiCard, en.transitCard, en.periodCard.sadeSati, en.periodCard.toCome, en.houseCard.sky]).toLowerCase();
    for (const w of ["danger", "bad", "fear", "malefic", "suffer", "misfortune", "warning", "beware"]) expect(words).not.toContain(w);
  });
});

describe("Sade Sati in the period cards (test 3, spec §9)", () => {
  it("a period inside one phase: the Rahu Antardasha, setting all through", () => {
    const v = periodCardView(ctx, [2, 8])!;
    expect(v.title).toBe("Rahu Antardasha");
    expect(v.sadeSati).toEqual([
      { index: 1, text: "Setting phase all through this period: Saturn in Pisces, your 8th house.", link: "Open the Sade Sati of 2020 – 2028" },
    ]);
  });

  it("a period across several phases: the Jupiter Mahadasha, rising, peak and setting", () => {
    expect(periodCardView(ctx, [2])!.sadeSati.map((s) => s.text)).toEqual(["24 Jan 2020 – 11 Oct 2027: rising, peak and setting phases"]);
    // the Saturn Mahadasha starts in the setting phase of 2020 – 2028 and holds no other Sade Sati
    expect(periodCardView(ctx, [3])!.sadeSati.map((s) => s.text)).toEqual(["11 Oct 2027 – 23 Feb 2028: setting phase"]);
    // the Rahu Mahadasha (1993 – 2011) meets the Sade Sati running at birth in its peak and setting phases
    expect(periodCardView(ctx, [1])!.sadeSati.map((s) => s.text)).toEqual(["10 Oct 1993 – 17 Apr 1998: peak and setting phases"]);
  });

  it("no overlap: no block (the Ketu Mahadasha, 2063 – 2070)", () => {
    const v = periodCardView(ctx, [5])!;
    expect(v.title).toBe("Ketu Mahadasha");
    expect(v.sadeSati).toEqual([]);
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: v, t: en, titleId: "k" }));
    expect(html).not.toContain("data-period-sade-sati");
  });

  it("touching ends do not count as an overlap", () => {
    const p = ctx.result.transits.sadeSati.periods[1]!;
    expect(periodSadeSati(ctx, "2010-01-01T00:00:00Z", p.start!)).toEqual([]);
    expect(periodSadeSati(ctx, p.end!, "2030-01-01T00:00:00Z")).toEqual([]);
  });

  it("sign changes still to come in the Rahu Antardasha: after the test clock, before its end", () => {
    const v = periodCardView(ctx, [2, 8])!;
    expect(v.toCome.map((r) => [r.date, r.text])).toEqual([
      ["5 Dec 2026", "Rahu into Capricorn, Ketu into Cancer"],
      ["25 Jan 2027", "Jupiter moves back into Cancer"],
      ["3 Jun 2027", "Saturn enters Aries"],
      ["26 Jun 2027", "Jupiter enters Leo for good"],
    ]);
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: v, t: en, titleId: "a", onSadeSati: () => {} }));
    expect(text(html)).toContain("Sign changes still to come in this period");
    expect(text(html)).toContain("From today on, for Saturn, Jupiter, Rahu and Ketu.");
    expect(html).toContain('data-sade-sati="1"');
  });

  it("never earlier changes, never Mahadasha cards; a period already over has none", () => {
    expect(periodCardView(ctx, [2])!.toCome).toEqual([]);
    const now = Date.parse(ctx.result.transits.asOf);
    const all = signChangesToCome(ctx, ctx.result.transits.asOf, "2040-01-01T00:00:00Z");
    // every change in the data after now, Rahu and Ketu sharing a row
    const slow = (["Sa", "Ju", "Ra"] as const).flatMap((p) => ctx.result.transits.signChanges[p]).filter((c) => Date.parse(c.utc) > now && Date.parse(c.utc) < Date.parse("2040-01-01T00:00:00Z"));
    expect(all).toHaveLength(slow.length);
    expect(periodCardView(ctx, [2, 7])!.toCome).toEqual([]); // Mars Antardasha, ended 17 May 2025
    expect(periodCardView(ctx, [2, 7])!.toComeNote).toBeNull();
    expect(periodCardView(ctx, [2])!.toComeNote).toBeNull();
  });

  // O-017 (0.9.7a, D-299, spec §9): only the changes inside the Antardasha.
  it("O-017: a future Antardasha lists only the changes between its own start and end, with the future note", () => {
    const v = periodCardView(ctx, [3, 0])!; // Saturn Antardasha of the Jupiter Mahadasha, 11 Oct 2027 – 14 Oct 2030
    expect([v.title, v.status, v.summaryDates]).toEqual(["Saturn Antardasha", "next", "11 Oct 2027 – 14 Oct 2030"]);
    expect(v.toCome.map((r) => [r.date, r.text])).toEqual([
      ["20 Oct 2027", "Saturn moves back into Pisces"],
      ["26 Nov 2027", "Jupiter enters Virgo"],
      ["23 Feb 2028", "Saturn enters Aries for good"],
      ["28 Feb 2028", "Jupiter moves back into Leo"],
      ["24 Jun 2028", "Rahu into Sagittarius, Ketu into Gemini"],
      ["24 Jul 2028", "Jupiter enters Virgo for good"],
      ["26 Dec 2028", "Jupiter enters Libra"],
      ["29 Mar 2029", "Jupiter moves back into Virgo"],
      ["8 Aug 2029", "Saturn enters Taurus"],
      ["25 Aug 2029", "Jupiter enters Libra for good"],
      ["5 Oct 2029", "Saturn moves back into Aries"],
      ["11 Jan 2030", "Rahu into Scorpio, Ketu into Taurus"],
      ["25 Jan 2030", "Jupiter enters Scorpio"],
      ["17 Apr 2030", "Saturn enters Taurus for good"],
      ["1 May 2030", "Jupiter moves back into Libra"],
      ["23 Sep 2030", "Jupiter enters Scorpio for good"],
    ]);
    // Nothing from before its start (before 0.9.7a the list began with the Rahu-Ketu change of 5 Dec 2026)
    expect(v.toCome.map((r) => r.date)).not.toContain("5 Dec 2026");
    expect(v.toComeNote).toBe("For Saturn, Jupiter, Rahu and Ketu.");
    const html = text(renderToStaticMarkup(createElement(PeriodCardBody, { view: v, t: en, titleId: "f", onSadeSati: () => {} })));
    expect(html).toContain("Sign changes still to come in this period");
    expect(html).toContain("For Saturn, Jupiter, Rahu and Ketu.");
    expect(html).not.toContain("From today on");
  });

  it("O-017: the running Antardasha is unchanged (from today on, to its end)", () => {
    const v = periodCardView(ctx, [2, 8])!; // Rahu Antardasha, 17 May 2025 – 11 Oct 2027
    expect([v.status, v.summaryDates]).toEqual(["now", "17 May 2025 – 11 Oct 2027"]);
    expect(v.toCome).toEqual(signChangesToCome(ctx, ctx.result.transits.asOf, v.period.endUtc));
    expect(v.toComeNote).toBe("From today on, for Saturn, Jupiter, Rahu and Ketu.");
  });

  it("O-017: the start bound only drops rows; every row's words are those of the full list (\"for good\", \"again\", \"moves back\")", () => {
    const full = signChangesToCome(ctx, ctx.result.transits.asOf, "2100-01-01T00:00:00Z");
    const words = new Map(full.map((r) => [r.key, r.text]));
    const at = (key: string) => Date.parse(key.slice(key.indexOf("-") + 1));
    let checked = 0;
    ctx.result.dashas.vimshottari.mahadashas.forEach((maha, m) =>
      maha.antardashas.forEach((_, a) => {
        const v = periodCardView(ctx, [m, a])!;
        if (v.status !== "next" && v.status !== "later") return;
        const s = Date.parse(v.period.startUtc);
        const e = Date.parse(v.period.endUtc);
        // exactly the full list's rows inside [start, end), with the full list's words
        expect(v.toCome).toEqual(full.filter((r) => at(r.key) >= s && at(r.key) < e));
        for (const r of v.toCome) expect(r.text).toBe(words.get(r.key));
        checked += v.toCome.length;
      }),
    );
    expect(checked).toBeGreaterThan(20);
    // A "for good" row whose first entry lies before the period: still "for good" (Saturn into Aries,
    // first on 3 Jun 2027, inside the Rahu Antardasha; for good on 23 Feb 2028, inside the Saturn one).
    const saturn = periodCardView(ctx, [3, 0])!.toCome;
    expect(saturn.some((r) => r.text === "Saturn enters Aries")).toBe(false);
    expect(saturn.find((r) => r.date === "23 Feb 2028")!.text).toBe("Saturn enters Aries for good");
  });
});
