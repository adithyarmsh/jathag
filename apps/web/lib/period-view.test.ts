// The Dasha timeline (step 0.6.2, spec §6.5, §9, D-159, D-179): the nine Mahadasha rows and the period
// cards, from the real chart response. Statuses at fixed calculation moments, ages (the birthday rule),
// the Mahadasha and Antardasha cards for R01 (the made-up sample), Rahu/Ketu, a planet with no life area,
// the wellness line, before-birth periods, every date of all 29 reference births against the API, what the
// Right now tiers open, and the card stack's history rules. Behaviour that needs a real browser (growing,
// focus moving back, Esc, a click outside) was checked in the preview (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { DashaList } from "../app/dasha-list";
import { PeriodCardBody, PeriodCardHead } from "../app/period-card";
import { RightNow } from "../app/right-now";
import { depthOf } from "../app/card-host";
import { loadBirths } from "../../../tests/reference/scripts/parse.mjs";
import { listContext } from "./list-context";
import { fakeResponse } from "./list-fixtures";
import { ageOn, mahaRows, periodAreas, periodCardView, tierRequest } from "./period-view";

const WEB = join(import.meta.dirname, "..");
type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const R01_REQUEST =
  '{"date":"1992-08-14","time":"06:45","place":{"geonameId":1264527,"lat":13.08784,"lng":80.27847,"timeZone":"Asia/Kolkata","countryCode":"IN","admin1Code":"25","admin2Code":"603"}}';
const r01 = (asOf: string) => calculateChartResponse(JSON.parse(R01_REQUEST), { asOf });
const AS_OF = "2026-11-26T12:00:00Z";
const res = r01(AS_OF);
const ctx = listContext(res, en);

describe("the nine Mahadasha rows (spec §6.5, FR-TM-01)", () => {
  it("R01 today: Done, Done, Now, Next, Later …; only the current row has a bar", () => {
    const rows = mahaRows(ctx);
    expect(rows.map((r) => r.lordName)).toEqual(["Mars", "Rahu", "Jupiter", "Saturn", "Mercury", "Ketu", "Venus", "Sun", "Moon"]);
    expect(rows.map((r) => r.statusText)).toEqual(["Done", "Done", "Now", "Next", "Later", "Later", "Later", "Later", "Later"]);
    expect(rows.filter((r) => r.progress).map((r) => r.lordName)).toEqual(["Jupiter"]);
    expect(rows[2]!.progress!.text).toBe("95% through · about 10 months left");
    expect(rows[2]!.ages).toBe("age 19 to 35");
    expect(rows[2]!.length).toBe("16 years");
  });

  it("before birth (D-113): the first row keeps its true start and full length, 'began before birth · to age 1'", () => {
    const first = mahaRows(ctx)[0]!;
    expect(first.range).toBe("11 Oct 1986 – 10 Oct 1993");
    expect(first.length).toBe("7 years");
    expect(first.ages).toBe("began before birth · to age 1");
    expect(first.beganBeforeBirth).toBe(true);
  });

  it("today inside the first Mahadasha: it is Now, the second Next, the rest Later", () => {
    const rows = mahaRows(listContext(r01("1993-01-01T00:00:00Z"), en));
    expect(rows.map((r) => r.status)).toEqual(["now", "next", "later", "later", "later", "later", "later", "later", "later"]);
    expect(rows[0]!.progress).not.toBeNull();
    expect(rows[0]!.ages).toBe("began before birth · to age 1");
    expect(rows.filter((r) => r.progress)).toHaveLength(1);
  });

  it("today in the last Mahadasha: eight Done, the last Now, no Next", () => {
    const rows = mahaRows(listContext(r01("2100-01-01T00:00:00Z"), en));
    expect(rows.map((r) => r.status)).toEqual(["done", "done", "done", "done", "done", "done", "done", "done", "now"]);
    expect(rows.filter((r) => r.progress).map((r) => r.lordName)).toEqual(["Moon"]);
  });

  it("after the 120-year cycle: all Done, no bar", () => {
    const rows = mahaRows(listContext(r01("2110-01-01T00:00:00Z"), en));
    expect(rows.every((r) => r.status === "done" && !r.progress)).toBe(true);
  });

  it("the rendered section: buttons with full names, Done rows marked for the muted style, the bar only once", () => {
    const html = renderToStaticMarkup(createElement(DashaList, { ctx }));
    expect(html.match(/<button type="button" class="maha-row maha-row-/g)).toHaveLength(9);
    expect(html.match(/maha-row-done/g)).toHaveLength(2);
    expect(html.match(/maha-row-now/g)).toHaveLength(1);
    expect(html.match(/class="bar bar-1"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Saturn Mahadasha, 11 Oct 2027 to 11 Oct 2046, next"');
    expect(html).toContain('aria-label="Mars Mahadasha, 11 Oct 1986 to 10 Oct 1993, done"');
  });

  it("Done rows use the muted token, and since 0.6.2.A the whole row at --done-opacity (AA kept: done-row.test.ts)", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).toMatch(/\.maha-row-done \.maha-title,\n\.maha-row-done \.maha-dates \{\n  color: var\(--muted\);\n\}/);
    expect(css).toContain(".maha-row-done { opacity: var(--done-opacity); }");
    expect(css).toMatch(/\.maha-row-now \{\n  background-color: var\(--accent-soft\);\n  border-color: var\(--accent\);\n\}/);
    expect(css).toMatch(/\.maha-row-now \.maha-status \{ color: var\(--accent-text\); \}/);
  });
});

describe("ages: whole years on the birth-place calendar, one less before the birthday", () => {
  it("R01 (born 14 Aug 1992, IST): 13 Aug 2000 → 7, 14 Aug 2000 → 8", () => {
    expect(ageOn("2000-08-13T12:00:00Z", ctx)).toBe(7);
    expect(ageOn("2000-08-14T00:00:00Z", ctx)).toBe(8);
    // 19:00 UTC on 13 Aug is already 14 Aug on the clock at birth (UTC+5:30)
    expect(ageOn("2000-08-13T19:00:00Z", ctx)).toBe(8);
  });
  it("a 29 Feb birthday counts as reached on 1 Mar in other years", () => {
    const leap = listContext(fakeResponse({ birthUtc: "2000-02-29T06:00:00Z", asOf: AS_OF, cycleStart: "1995-01-01T00:00:00Z", offsetSeconds: 0 }), en);
    expect(ageOn("2001-02-28T12:00:00Z", leap)).toBe(0);
    expect(ageOn("2001-03-01T00:00:00Z", leap)).toBe(1);
  });
});

describe("the Mahadasha card (spec §9, FR-TM-02): R01's Jupiter Mahadasha", () => {
  const v = periodCardView(ctx, [2])!;
  const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: v, t: en, titleId: "p", onPeriod: () => {}, onHouse: () => {} }));
  const words = text(html);
  // What is read out: without the arrows that are only drawn (aria-hidden; the phone-only ones are hidden by CSS too).
  const spoken = text(html.replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, ""));

  it("the fixed row's title and NOW chip (no eyebrow, step 0.6.3.3.1), the summary with the bar", () => {
    expect([v.status, v.chip, v.dialogLabel]).toEqual(["now", "Now", "Jupiter Mahadasha, now"]);
    const head = renderToStaticMarkup(createElement(PeriodCardHead, { view: v, titleId: "p" }));
    expect(head).toBe('<h1 id="p" class="card-head-title">Jupiter Mahadasha</h1><span class="status-chip" data-status-chip="">Now</span>');
    expect(html).not.toContain("<h1");
    expect(words).not.toMatch(/long-term|medium-term|short-term/i);
    expect(v.summary).toBe("11 Oct 2011 – 11 Oct 2027 · 16 years · age 19 to 35");
    expect(words).toContain("95% through · about 10 months left");
    expect(html).toContain("period-summary period-summary-current");
  });

  it("Jupiter in your chart: its nature, sits in the 1st (Leo), rules the 5th (Sagittarius) and 8th (Pisces), each a house link", () => {
    expect(words).toContain("Jupiter in your chart Growth and wisdom: teachers, faith, good counsel and generosity.");
    expect(words).toContain("Sits in your 1st house (Leo) →");
    expect(spoken).toContain("Rules your 5th (Sagittarius) and 8th (Pisces)");
    expect(html).toMatch(/<span class="period-rules-lead">Rules your <\/span>/);
    expect(html).toMatch(/<span class="period-rules-join"> and <\/span>/);
    expect(html).toMatch(/class="house-card-link period-house-link text-left" data-house="1">Sits in your 1st house \(Leo\)/);
    expect([...html.matchAll(/class="house-card-link period-house-link text-left" aria-label="([^"]+)" data-house="(\d+)"/g)].map((m) => `${m[2]} ${m[1]}`)).toEqual([
      "5 5th house (Sagittarius)",
      "8 8th house (Pisces)",
    ]);
  });

  it("areas of life as chips, one per linked house in house order, then the reason (D-104, step 0.6.3.3)", () => {
    expect(words).toContain("Areas of life this period touches 1st · Self 5th · Education 8th · Transformation Because Jupiter sits in your 1st house and rules your 5th and 8th.");
    expect(v.areas.chips.map((c) => c.label)).toEqual(["1st · Self", "5th · Education", "8th · Transformation"]);
    expect([...html.matchAll(/<button type="button" class="area-chip" data-area-chip="(\d+)"><span><span class="area-chip-house">(\w+)<\/span> · (\w+)<\/span><\/button>/g)].map((m) => `${m[1]} ${m[2]} ${m[3]}`)).toEqual([
      "1 1st Self",
      "5 5th Education",
      "8 8th Transformation",
    ]);
    expect(words).not.toContain("General wellness only"); // the 6th is not among them
  });

  it("each chip opens that house card on top (the card's onHouse, which the card host turns into a house card on top)", () => {
    const card = readFileSync(join(import.meta.dirname, "../app/period-card.tsx"), "utf8");
    expect(card).toMatch(/className="area-chip"[\s\S]*?onClick=\{\(e\) => onHouse\?\.\(ch\.house, null, e\.currentTarget\)\}/);
    const host = readFileSync(join(import.meta.dirname, "../app/card-host.tsx"), "utf8");
    expect(host).toMatch(/onHouse=\{\(h, planet, el\) =>\s*openHouse\(\{ kind: "d1", house: h, planet, origin: "period"/);
  });

  it("its nine Antardashas: buttons, done ones marked, Rahu · now", () => {
    expect(html.match(/<button type="button" class="period-row period-row-button/g)).toHaveLength(9);
    expect(html.match(/period-row-done/g)).toHaveLength(8);
    expect(html).toMatch(/class="period-row period-row-button period-row-current tier-2"[^>]*aria-label="Rahu Antardasha, 17 May 2025 to 11 Oct 2027, now"/);
    expect(words).toContain("Rahu · now 17 May 2025 – 11 Oct 2027");
    expect(words).toContain("Tap an Antardasha to open it with its nine short Pratyantardashas.");
  });

  // Step 0.7.5.3.2 (D-253): the Coming soon box is gone; the readings are tested in lib/readings-rest.test.ts
  // (rendered here without the chart response: the facts only).
  it("What this period means: no Coming soon box any more; without the chart response no readings; the clock note last", () => {
    expect(words).not.toContain("Coming soon");
    expect(words).not.toContain("What this period means");
    expect(words.endsWith("Dates are shown on the clock used at birth (UTC+5:30 for this chart).")).toBe(true);
  });

  it("Done and Later Mahadasha cards: the status in the chip, no bar", () => {
    const done = periodCardView(ctx, [1])!;
    const later = periodCardView(ctx, [6])!;
    expect([done.chip, done.dialogLabel]).toEqual(["Done", "Rahu Mahadasha, done"]);
    expect(later.chip).toBe("Later");
    expect(periodCardView(ctx, [3])!.chip).toBe("Next");
    expect(done.progress).toBeNull();
    expect(later.progress).toBeNull();
    expect(later.rows.some((r) => r.done || r.current)).toBe(false);
    expect(done.rows.every((r) => r.done)).toBe(true);
  });
});

describe("the Antardasha card: R01's Rahu Antardasha in the Jupiter Mahadasha", () => {
  const v = periodCardView(ctx, [2, 8])!;
  const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: v, t: en, titleId: "p", onPeriod: () => {}, onHouse: () => {} }));
  const words = text(html);

  it("chip, 'in the Jupiter Mahadasha' first under the fixed row, length in years and months, ages, the bar", () => {
    expect([v.status, v.chip, v.title, v.dialogLabel]).toEqual(["now", "Now", "Rahu Antardasha", "Rahu Antardasha, now"]);
    expect(words.startsWith("in the Jupiter Mahadasha")).toBe(true);
    expect(words).not.toMatch(/long-term|medium-term|short-term/i);
    expect(words).toContain("in the Jupiter Mahadasha 17 May 2025 – 11 Oct 2027 · 2 years 5 months · age 32 to 35 64% through · about 10 months left");
  });

  it("Rahu: sits in the 5th, no Rules line; one area, no wellness line", () => {
    expect(words).toContain("Sits in your 5th house (Sagittarius) →");
    expect(html).not.toContain("data-rules");
    expect(words).toContain("Areas of life this period touches 5th · Education Because Rahu sits in your 5th house.");
    expect(v.areas.chips.map((c) => c.house)).toEqual([5]); // by occupation only (D-104)
    expect(words).not.toContain("General wellness only");
  });

  it("its nine Pratyantardashas: a plain list (no buttons), Ketu · now with the days left", () => {
    const list = /<ol class="period-rows mt-3">([\s\S]*?)<\/ol>/.exec(html)![1]!;
    expect(list.match(/<li /g)).toHaveLength(9);
    expect(list).not.toContain("<button");
    expect(list).toMatch(/<li class="period-row period-row-current tier-3" data-period="2-8-4">/);
    expect(text(list)).toMatch(/Ketu · now 11 Oct 2026 – 1 Dec 2026 · \d+ days left/);
    expect(list.match(/period-row-done/g)).toHaveLength(4);
  });

  it("months under 2 years: Jupiter's Mars Antardasha is '11 months'", () => {
    expect(periodCardView(ctx, [2, 7])!.summary).toBe("10 Jun 2024 – 17 May 2025 · 11 months · age 31 to 32");
  });

  it("before birth: Mars's Antardashas that ended before birth are shown with their dates and marked Done", () => {
    const mars = periodCardView(ctx, [0])!;
    expect(mars.rows).toHaveLength(9);
    const ended = mars.rows.filter((r) => r.endedBeforeBirth);
    expect(ended.length).toBeGreaterThan(0);
    expect(ended.every((r) => r.done)).toBe(true);
    const old = periodCardView(ctx, ended[0]!.path)!;
    expect(old.summary).toMatch(/· before birth$/);
    expect(old.rows.every((r) => r.done)).toBe(true);
  });
});

describe("life areas: none, and Ketu (by occupation only)", () => {
  it("a planet linked to no area: the plain line, no reason, no wellness line", () => {
    const fake = structuredClone(res) as ChartResponse;
    fake.lifeAreas.Ju = [];
    const a = periodAreas("Ju", listContext(fake, en));
    expect(a.none).toBe("No house is linked to Jupiter.");
    expect(a.chips).toEqual([]);
    expect(a.reason).toBeNull();
    expect(a.healthNote).toBeNull();
  });
  it("Saturn (rules and sits in the 6th, rules the 7th): chips 6th · Health and 7th · Relationships, with the wellness line", () => {
    const sa = periodAreas("Sa", ctx);
    expect(sa.chips.map((c) => c.label)).toEqual(["6th · Health", "7th · Relationships"]);
    expect(sa.healthNote).toBe("General wellness only, not medical advice.");
  });
  it("Ketu: no Rules line in its Mahadasha card; one chip, by occupation", () => {
    expect(periodAreas("Ke", ctx).chips.map((c) => c.label)).toEqual(["11th · Gains"]);
    const ke = periodCardView(ctx, [5])!;
    expect(ke.title).toBe("Ketu Mahadasha");
    expect(ke.planet.rules).toEqual([]);
    expect(ke.areas.reason).toMatch(/^Because Ketu sits in your \d+\w\w house\.$/);
  });
});

describe("every date in the cards is the API's own (all 29 reference births, 9 × 9 × 9)", () => {
  const births: Birth[] = loadBirths();
  it.each(births.map((b) => [b.id, b] as const))("%s", (_id, b) => {
    const r = calculateChartResponse(
      { date: b.date, time: b.time, manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
      { asOf: AS_OF },
    );
    const c = listContext(r, en);
    const tl = r.dashas.vimshottari;
    const same = (row: { startUtc: string; endUtc: string; range: string }, p: { start: string; end: string }) => {
      expect(row.startUtc).toBe(p.start);
      expect(row.endUtc).toBe(p.end);
      expect(row.range).toBe(`${c.date(p.start)} – ${c.date(p.end)}`);
    };
    const rows = mahaRows(c);
    expect(rows).toHaveLength(9);
    let n = 0;
    tl.mahadashas.forEach((m, i) => {
      same(rows[i]!, m);
      const card = periodCardView(c, [i])!;
      same(card.period, m);
      expect(card.rows).toHaveLength(9);
      m.antardashas.forEach((a, j) => {
        same(card.rows[j]!, a);
        const ac = periodCardView(c, [i, j])!;
        same(ac.period, a);
        expect(ac.rows).toHaveLength(9);
        a.pratyantardashas.forEach((p, k) => {
          same(ac.rows[k]!, p);
          n++;
        });
      });
    });
    expect(n).toBe(729);
    // exactly one current at each level while a period runs, and it is the API's
    for (const level of ["mahadasha", "antardasha", "pratyantardasha"] as const) {
      const cur = r.dashas.current[level];
      if (!cur) continue;
      const path = cur.path;
      const card = periodCardView(c, path.slice(0, Math.max(1, path.length - 1)))!;
      const list = level === "mahadasha" ? rows : card.rows;
      expect(list.filter((x) => x.current).map((x) => x.key)).toEqual([path.join("-")]);
    }
  });
});

describe("Right now: each tier opens the matching card (spec §6.4)", () => {
  it("long-term → the Mahadasha card; medium-term → its Antardasha card; short-term → that card with the Pratyantardasha in view", () => {
    expect(tierRequest("mahadasha", [2])).toEqual({ path: [2], focus: null });
    expect(tierRequest("antardasha", [2, 8])).toEqual({ path: [2, 8], focus: null });
    expect(tierRequest("pratyantardasha", [2, 8, 4])).toEqual({ path: [2, 8], focus: [2, 8, 4] });
  });
  it("the tiers are buttons named like the rows", () => {
    const html = renderToStaticMarkup(createElement(RightNow, { ctx }));
    expect(html.match(/<button type="button" class="tier tier-button tier-\d"/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Jupiter Mahadasha, 11 Oct 2011 to 11 Oct 2027, now, 95 percent"');
    expect(html).toContain('aria-label="Rahu Antardasha, 17 May 2025 to 11 Oct 2027, now, 64 percent"');
    expect(html).toMatch(/aria-label="Ketu Pratyantardasha, 11 Oct 2026 to 1 Dec 2026, now, 9\d percent"/);
    expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[\s\S])*<div/); // no block elements inside the buttons
  });
});

describe("the card stack (app/card-host.tsx): Back / ✕ / Esc / outside click go back one card", () => {
  const host = readFileSync(join(WEB, "app/card-host.tsx"), "utf8");
  const frame = readFileSync(join(WEB, "app/card-frame.tsx"), "utf8");
  it("each card has its own history entry holding the depth; old single-card entries count as one", () => {
    expect(depthOf(null)).toBe(0);
    expect(depthOf({ other: 1 })).toBe(0);
    expect(depthOf({ jathagHouseCard: true })).toBe(1);
    expect(depthOf({ jathagHouseCard: 3 })).toBe(3);
    expect(host).toContain("window.history.pushState({ ...window.history.state, [CARD_STATE]: base.length + i + 1 }, \"\")");
  });
  it("Back closes the cards above the entry's depth; ✕, Esc and a click outside are a Back step", () => {
    expect(host).toContain("update((ls) => ls.map((l, i) => (i >= depth && !l.closing ? { ...l, closing: true } : l)));");
    expect(host).toContain("if (pushed.current >= ls.length) window.history.back();");
    expect(frame).toContain("onPointerDown={(e) => (e.preventDefault(), active && closeOnOutside && onRequestClose())}");
    expect(frame).toContain("closeOnOutside = true,"); // every card closes on an outside click unless it says not to
  });
  it("only the top card takes keys; the cards under it are inert and stacked below it", () => {
    expect(frame).toContain("if (!active) return;");
    expect(frame).toContain("inert={!active}");
    // since 0.9.5 the place comes from cardPlace (the About page's `fit` pop-ups, D-227); same z-index rule
    expect(frame).toContain("style={cardPlace(top, layer, fit)}");
    expect(frame).toContain("const zIndex = 61 + layer * 2;");
  });
  it("a house link in a period card opens the D1 house card on top, with the planet's opener where it sits", () => {
    expect(host).toContain('openHouse({ kind: "d1", house: h, planet, origin: "period", source: () => rectOf(el), focusBack: () => el })');
    const card = readFileSync(join(WEB, "app/period-card.tsx"), "utf8");
    expect(card).toMatch(/p\.sits,\n\s+p\.code,\n\s+<>\n\s+\{p\.sitsText\}/); // "Sits in your …" passes the planet
    expect(card).toContain('first: houseLink(p.rules[0]!, null, ruleText(p.rules[0]!.text), "r1")'); // "Rules your …" opens without one
  });
  it("the address never changes: no URL in any pushState, nothing about the period in it", () => {
    expect(host).not.toMatch(/pushState\([^)]*,\s*"",\s*["'`]/);
  });
});

describe("words (en.json periodCard)", () => {
  it("the spec's wording", () => {
    const c = en.periodCard;
    expect(en.chartPage.dashas.oneLinerTap).toBe("The Vimshottari cycle: 120 years of planetary periods, starting from the Moon's birth star. Tap a period to open it.");
    expect(en.chartPage.dashas.oneLinerClick).toBe("The Vimshottari cycle: 120 years of planetary periods, starting from the Moon's birth star. Click a period to open it.");
    expect(c.areasHeading).toBe("Areas of life this period touches");
    // step 0.6.3.3.1 (D-197): long-term / medium-term / short-term leave the cards
    expect(c.antarHeading).toBe("Its nine Antardashas");
    expect(c.pratyHeading).toBe("Its nine Pratyantardashas");
    expect(c.meaningHeading).toBe("What this period means");
    expect(c).not.toHaveProperty("meaningText"); // step 0.7.5.3.2: the Coming soon line is gone
    expect(c.healthNote).toBe("General wellness only, not medical advice.");
  });
});

// ---------------------------------------------------------------- step 0.6.2.A (D-181)

describe("0.6.2.A: Right now cards open on their own, with a link up to the Mahadasha", () => {
  const host = readFileSync(join(WEB, "app/card-host.tsx"), "utf8");

  it("every request pushes ONE card (one history entry); an Antardasha card not opened on top links up", () => {
    // no more two-card push from a tier: the Mahadasha card is never put underneath unasked
    expect(host).not.toMatch(/push\(\[\s*\{[^\]]*\},\s*\{/);
    expect(host).toContain("upLink: req.path.length === 2 && !req.onTop,");
    // the link opens the Mahadasha card ON TOP (closing it returns to the Antardasha card)
    expect(host).toContain("openPeriod({ path: l.path.slice(0, 1), onTop: true, source: () => rectOf(el), focusBack: () => el })");
    // rows and the Antardasha list inside a card open on top, so their stack is unchanged
    // (step 0.6.3.1: one shared callback for every "on top" period link: the Antardasha rows, the Sade Sati card's dasha links)
    expect(host).toContain("(path: number[], el: HTMLElement) => openPeriod({ path, onTop: true, source: () => rectOf(el), focusBack: () => el }),");
    expect(host).toContain("onPeriod={periodOnTop}");
    expect(readFileSync(join(WEB, "app/dasha-list.tsx"), "utf8")).toContain("host?.openPeriod({ path: r.path, source: () => rectOf(el), focusBack: () => el });");
  });

  it("the Right now tiers ask for the card alone (focus goes back to the tier)", () => {
    const rn = readFileSync(join(WEB, "app/right-now.tsx"), "utf8");
    expect(rn).toContain("host?.openPeriod({ ...req, source: () => rectOf(el), focusBack: () => el });");
    expect(rn).not.toContain("onTop");
  });

  const antar = periodCardView(ctx, [2, 8])!;
  it("the Antardasha card from a tier: 'in the Jupiter Mahadasha' is a link (a button) …", () => {
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: antar, t: en, titleId: "a", onMaha: () => {} }));
    expect(html).toMatch(/<p[^>]*data-in-maha=""><button type="button" class="house-card-link period-up-link text-left">in the Jupiter Mahadasha <span aria-hidden="true">→<\/span><\/button><\/p>/);
  });

  it("… and from the rows (no onMaha) it stays plain text", () => {
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: antar, t: en, titleId: "a" }));
    expect(html).toMatch(/<p[^>]*data-in-maha="">in the Jupiter Mahadasha<\/p>/);
    expect(html).not.toContain("period-up-link");
  });

  it("the short-term tier: the Antardasha card with the current Pratyantardasha highlighted and in view", () => {
    const r = tierRequest("pratyantardasha", res.dashas.current.pratyantardasha!.path);
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: periodCardView(ctx, r.path)!, t: en, titleId: "a", focus: r.focus }));
    expect(html.match(/period-row-current tier-3/g)).toHaveLength(1);
    expect(html).toMatch(new RegExp(`period-row-current tier-3[^"]*" data-period="${r.focus!.join("-")}"`));
  });
});

describe("0.6.2.A: 'Before birth' instead of 'Done' for periods that ended before birth", () => {
  const mars = periodCardView(ctx, [0])!; // R01's first Mahadasha began in 1986, birth 1992

  it("Antardasha rows (R01, Mars Mahadasha): named 'before birth', shown with ' · before birth', never 'done'", () => {
    const before = mars.rows.filter((r) => r.endedBeforeBirth);
    expect(before.length).toBeGreaterThan(0);
    for (const r of before) {
      expect(r.label.endsWith(", before birth")).toBe(true);
      expect(r.label).not.toContain("done");
    }
    // the ones after birth that are over are still Done
    expect(mars.rows.filter((r) => !r.endedBeforeBirth && r.done).every((r) => r.label.endsWith(", done"))).toBe(true);
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: mars, t: en, titleId: "m", onPeriod: () => {} }));
    expect(html.match(/<span class="period-row-before"> · before birth<\/span>/g)).toHaveLength(before.length);
    // the look stays the Done look
    for (const r of before) expect(html).toMatch(new RegExp(`period-row-done" aria-label="[^"]*" data-period="${r.key}"`));
  });

  it("Pratyantardasha rows: 'before birth' for the screen reader instead of 'done'", () => {
    const first = periodCardView(ctx, [0, 0])!;
    const before = first.rows.filter((r) => r.endedBeforeBirth);
    expect(before.length).toBe(9); // Mars–Mars ended long before 1992
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: first, t: en, titleId: "x" }));
    expect(html.match(/<span class="period-row-before"> · before birth<\/span>/g)).toHaveLength(9);
    expect(html).not.toMatch(/sr-only">, done/);
  });

  it("every reference birth: a period is 'before birth' exactly when the API says it ended before birth", () => {
    const all: Birth[] = loadBirths();
    expect(all).toHaveLength(29);
    for (const b of all) {
      const r = calculateChartResponse(
        { date: b.date, time: b.time, manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
        { asOf: AS_OF },
      );
      const c = listContext(r, en);
      for (const [m, maha] of r.dashas.vimshottari.mahadashas.entries()) {
        const card = periodCardView(c, [m])!;
        card.rows.forEach((row, a) => {
          expect(row.endedBeforeBirth).toBe(maha.antardashas[a]!.endedBeforeBirth);
          expect(row.label.endsWith(", before birth")).toBe(maha.antardashas[a]!.endedBeforeBirth && !row.current);
        });
      }
    }
  });

  it("a Mahadasha row that ended before birth (if any) says Before birth, with the Done look", () => {
    const copy = structuredClone(res) as ChartResponse;
    copy.dashas.vimshottari.mahadashas[0]!.endedBeforeBirth = true;
    const c = listContext(copy, en);
    const rows = mahaRows(c);
    expect(rows[0]!.status).toBe("beforeBirth");
    expect(rows[0]!.statusText).toBe("Before birth");
    expect(rows[0]!.label).toBe("Mars Mahadasha, 11 Oct 1986 to 10 Oct 1993, before birth");
    const html = renderToStaticMarkup(createElement(DashaList, { ctx: c }));
    expect(html).toContain('class="maha-row maha-row-beforeBirth maha-row-done"');
    // the real ones: none of R01's Mahadashas ended before birth, so no row says it
    expect(mahaRows(ctx).some((r) => r.status === "beforeBirth")).toBe(false);
  });
});

describe("0.6.2.A: rows and summaries on phones and desktop", () => {
  const css = readFileSync(join(WEB, "app/globals.css"), "utf8");

  it("desktop: a fixed name column (18.5rem) and a fixed dates column (14.375rem = 230 px since 0.6.3.1, D-187), so dates and ages line up in all nine rows", () => {
    expect(css).toMatch(/@media \(width >= 48rem\) \{\s*\.maha-row \{\s*grid-template-columns: 18\.5rem minmax\(0, 1fr\) 7rem;/);
    expect(css).toMatch(/\.maha-when \{\s*display: grid;\s*grid-template-columns: 14\.375rem minmax\(0, 1fr\);/);
  });

  it("phones: the dates and ages 12 px (never below 12)", () => {
    expect(css).toMatch(/@media \(width < 48rem\) \{\s*\.maha-when \{ font-size: 12px; line-height: 18px; \}/);
  });

  it("card summary: two parts (dates; length · ages), two lines and 14 px on phones", () => {
    const v = periodCardView(ctx, [2])!;
    expect(v.summaryDates).toBe("11 Oct 2011 – 11 Oct 2027");
    expect(v.summaryRest).toBe("16 years · age 19 to 35");
    expect(`${v.summaryDates} · ${v.summaryRest}`).toBe(v.summary);
    const html = renderToStaticMarkup(createElement(PeriodCardBody, { view: v, t: en, titleId: "p" }));
    expect(html).toContain(
      '<p class="period-summary-text tabular-nums"><span class="period-summary-dates">11 Oct 2011 – 11 Oct 2027</span><span class="period-summary-sep"> · </span><span class="period-summary-rest">16 years · age 19 to 35</span></p>',
    );
    expect(css).toMatch(/\.period-summary-text \{ font-size: 14px; line-height: 22px; \}\s*\.period-summary-dates,\s*\.period-summary-rest \{ display: block; \}\s*\.period-summary-sep \{ display: none; \}/);
  });

  it("phones: 'Rules your' on its own line, each house link its own 44 px row (no 'and'), so nothing pushes lines apart", () => {
    expect(css).toMatch(/\.period-rules > span \{ display: block; \}\s*\.period-rules \.period-rules-join,\s*\.period-rules \.period-rules-arrow \{ display: none; \}\s*\.period-rules \.period-house-link \{ display: block; \}/);
    expect(css).toMatch(/\.period-house-link \{\s*min-height: 44px;/);
  });
});
