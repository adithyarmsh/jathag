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
import { PeriodCardBody } from "../app/period-card";
import { RightNow } from "../app/right-now";
import { depthOf } from "../app/card-host";
import { loadBirths } from "../../../tests/reference/scripts/parse.mjs";
import { listContext } from "./list-context";
import { fakeResponse } from "./list-fixtures";
import { ageOn, mahaRows, periodAreas, periodCardView, tierRequest } from "./period-view";

const WEB = join(import.meta.dirname, "..");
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

  it("Done rows use the muted token (AA in both themes, tested in shell-contrast/tier tests), never a lighter grey", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).toMatch(/\.maha-row-done \.maha-title,\n\.maha-row-done \.maha-dates \{\n  color: var\(--muted\);\n\}/);
    expect(css).not.toMatch(/\.maha-row-done[^{]*\{[^}]*opacity/);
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

  it("eyebrow, title, the summary with the bar", () => {
    expect(v.eyebrow).toBe("Long-term · Mahadasha · Now");
    expect(html).toContain('<h1 id="p" class="type-h1 house-card-title">Jupiter Mahadasha</h1>');
    expect(v.summary).toBe("11 Oct 2011 – 11 Oct 2027 · 16 years · age 19 to 35");
    expect(words).toContain("95% through · about 10 months left");
    expect(html).toContain("period-summary period-summary-current");
  });

  it("Jupiter in your chart: its nature, sits in the 1st (Leo), rules the 5th (Sagittarius) and 8th (Pisces), each a house link", () => {
    expect(words).toContain("Jupiter in your chart Growth and wisdom: teachers, faith, good counsel and generosity.");
    expect(words).toContain("Sits in your 1st house (Leo) →");
    expect(words).toContain("Rules your 5th (Sagittarius) and 8th (Pisces) →");
    expect(html).toMatch(/class="house-card-link period-house-link text-left" data-house="1">Sits in your 1st house \(Leo\)/);
    expect([...html.matchAll(/class="house-card-link period-house-link text-left" aria-label="([^"]+)" data-house="(\d+)"/g)].map((m) => `${m[2]} ${m[1]}`)).toEqual([
      "5 5th house (Sagittarius)",
      "8 8th house (Pisces)",
    ]);
  });

  it("areas of life with the reason and the wellness line (D-104, through life-area-view)", () => {
    expect(words).toContain(
      "Areas of life this period touches Personality & self · Learning, creativity & children · Health & wellness · Spirituality, rest & letting go Because Jupiter sits in your 1st house and rules your 5th and 8th. General wellness only, not medical advice.",
    );
  });

  it("its nine Antardashas: buttons, done ones marked, Rahu · now", () => {
    expect(html.match(/<button type="button" class="period-row period-row-button/g)).toHaveLength(9);
    expect(html.match(/period-row-done/g)).toHaveLength(8);
    expect(html).toMatch(/class="period-row period-row-button period-row-current tier-2"[^>]*aria-label="Rahu Antardasha, 17 May 2025 to 11 Oct 2027, now"/);
    expect(words).toContain("Rahu · now 17 May 2025 – 11 Oct 2027");
    expect(words).toContain("Tap an Antardasha to open it with its nine short Pratyantardashas.");
  });

  it("What this period means: Coming soon, and nothing else interpretive; the clock note last", () => {
    expect(words).toContain("What this period means Coming soon A plain-language reading of this period comes in a later version of Jathag.");
    expect(words.endsWith("Dates are shown on the clock used at birth (UTC+5:30 for this chart).")).toBe(true);
  });

  it("Done and Later Mahadasha cards: the status in the eyebrow, no bar", () => {
    const done = periodCardView(ctx, [1])!;
    const later = periodCardView(ctx, [6])!;
    expect(done.eyebrow).toBe("Long-term · Mahadasha · Done");
    expect(later.eyebrow).toBe("Long-term · Mahadasha · Later");
    expect(periodCardView(ctx, [3])!.eyebrow).toBe("Long-term · Mahadasha · Next");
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

  it("eyebrow, title, 'in the Jupiter Mahadasha', length in years and months, ages, the bar", () => {
    expect(v.eyebrow).toBe("Medium-term · Antardasha");
    expect(words).toContain("Rahu Antardasha in the Jupiter Mahadasha 17 May 2025 – 11 Oct 2027 · 2 years 5 months · age 32 to 35 64% through · about 10 months left");
  });

  it("Rahu: sits in the 5th, no Rules line; one area, no wellness line", () => {
    expect(words).toContain("Sits in your 5th house (Sagittarius) →");
    expect(html).not.toContain("data-rules");
    expect(words).toContain("Learning, creativity & children Because Rahu sits in your 5th house.");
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
    expect(a.none).toBe("No life area is linked to Jupiter by its houses.");
    expect(a.reason).toBeNull();
    expect(a.healthNote).toBeNull();
  });
  it("Ketu: no Rules line in its Mahadasha card", () => {
    const ke = periodCardView(ctx, [5])!;
    expect(ke.title).toBe("Ketu Mahadasha");
    expect(ke.planet.rules).toEqual([]);
    expect(ke.areas.reason).toMatch(/^Because Ketu sits in your \d+\w\w house\.$/);
  });
});

describe("every date in the cards is the API's own (all 29 reference births, 9 × 9 × 9)", () => {
  type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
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
    expect(frame).toContain("onPointerDown={(e) => (e.preventDefault(), active && onRequestClose())}");
  });
  it("only the top card takes keys; the cards under it are inert and stacked below it", () => {
    expect(frame).toContain("if (!active) return;");
    expect(frame).toContain("inert={!active}");
    expect(frame).toContain("style={{ top, zIndex: 61 + layer * 2 }}");
  });
  it("a house link in a period card opens the D1 house card on top, with the planet's opener where it sits", () => {
    expect(host).toContain('openHouse({ kind: "d1", house: h, planet, origin: "period", source: () => rectOf(el), focusBack: () => el })');
    const card = readFileSync(join(WEB, "app/period-card.tsx"), "utf8");
    expect(card).toMatch(/p\.sits,\n\s+p\.code,\n\s+<>\n\s+\{p\.sitsText\}/); // "Sits in your …" passes the planet
    expect(card).toContain('first: houseLink(p.rules[0]!, null, p.rules[0]!.text, "r1")'); // "Rules your …" opens without one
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
    expect(c.antarHeading).toBe("Its nine Antardashas (medium-term)");
    expect(c.pratyHeading).toBe("Its nine Pratyantardashas (short-term)");
    expect(c.meaningText).toBe("A plain-language reading of this period comes in a later version of Jathag.");
    expect(c.healthNote).toBe("General wellness only, not medical advice.");
  });
});
