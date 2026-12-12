// Step 0.6.3.1 (spec §6.8, §7.4, §9.2, D-186 Q2/Q3, L7 A): the transit cards, the "Planets today" rows
// that open them, the house card's "In today's sky", and how the new cards stack in the card host. R01
// (the made-up sample chart) at a fixed calculation moment (2 Dec 2026, 12:00 UTC). Behaviour that needs a
// real browser (growing, focus moving back, Esc, Back, a click outside) was checked in the preview (PR
// report); the host's wiring is checked here from its source, as the 0.6.2 tests do.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { HouseCardBody } from "../app/house-card";
import { TransitCardBody, TransitCardHead } from "../app/transit-card";
import { TransitList } from "../app/transit-list";
import { houseCardView } from "./house-card";
import { planetOpener } from "./planet-opener";
import { GRAHA_ORDER, listContext } from "./list-context";
import { houseSky, transitCardView } from "./transit-card";

const WEB = join(import.meta.dirname, "..");
const R01_REQUEST =
  '{"date":"1992-08-14","time":"06:45","place":{"geonameId":1264527,"lat":13.08784,"lng":80.27847,"timeZone":"Asia/Kolkata","countryCode":"IN","admin1Code":"25","admin2Code":"603"}}';
const r01 = (asOf: string) => listContext(calculateChartResponse(JSON.parse(R01_REQUEST), { asOf }), en);
const ctx = r01("2026-12-02T12:00:00Z");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const nb = (s: string) => s.replace(/ /g, " ");

describe("transit cards (test 4, spec §9.2)", () => {
  it("Saturn in Pisces: since 29 Mar 2025, moves 3 Jun 2027, (R) as in the response, Sade Sati link, birth house", () => {
    const v = transitCardView(ctx, "Sa");
    expect(v.onDate).toBe("On 2 Dec 2026");
    expect(v.title).toBe("Saturn in Pisces");
    expect(ctx.result.transits.positions.Sa.retrograde).toBe(true);
    expect(v.retrograde).toBe("(R) Seems to move backwards in the sky right now.");
    expect(v.summary).toEqual({ since: "In Pisces since 29 Mar 2025", moves: "Moves into Aries on 3 Jun 2027" });
    expect(v.sadeSati).toEqual({ index: 1, text: "Setting phase, until 23 Feb 2028" });
    expect(v.houseText).toBe("Your 8th house (Pisces), counted from your Lagna");
    expect(v.house).toBe(8);
    expect(v.moonText).toBe("The 2nd sign from your Moon sign (Aquarius).");
    expect(v.alsoIn).toEqual([]);
    expect(v.next!.lines.map(nb)).toEqual([
      "Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028",
      "Taurus: enters 8 Aug 2029 · moves back 5 Oct 2029 · enters for good 17 Apr 2030",
      "Gemini: enters 31 May 2032",
    ]);
    expect(v.next!.note).toBe("All of Saturn's changes for the next 10 years are under Transits.");
    expect(v.birthHeading).toBe("Saturn in your birth chart");
    expect(v.birthText).toBe("Sits in your 6th house (Capricorn) (R)");
    expect(v.birthHouse).toBe(6);
    expect(v.fastNote).toBeNull();
    expect(v.clock).toBe("Dates are shown on the clock used at birth (UTC+5:30 for this chart).");
  });

  it("'Part of your Sade Sati' shows the end of the whole Sade Sati, not of the phase (rising and peak phases)", () => {
    // R01 on 1 Jan 2021: rising phase (ends 29 Apr 2022); on 1 Jun 2023: peak phase (ends 29 Mar 2025);
    // the Sade Sati itself ends on 23 Feb 2028, the date the status card, Right now and the opener show.
    const rising = r01("2021-01-01T12:00:00Z");
    expect(rising.result.transits.sadeSati.status.phase).toBe("rising");
    expect(rising.date(rising.result.transits.sadeSati.status.current!.phases.rising.end!)).toBe("29 Apr 2022");
    expect(transitCardView(rising, "Sa").sadeSati).toEqual({ index: 1, text: "Rising phase, until 23 Feb 2028" });
    const peak = r01("2023-06-01T12:00:00Z");
    expect(peak.result.transits.sadeSati.status.phase).toBe("peak");
    expect(peak.date(peak.result.transits.sadeSati.status.current!.phases.peak.end!)).toBe("29 Mar 2025");
    expect(transitCardView(peak, "Sa").sadeSati).toEqual({ index: 1, text: "Peak phase, until 23 Feb 2028" });
    expect(planetOpener("Sa", peak).sadeSati).toBe("Peak phase, until 23 Feb 2028");
  });

  it("Jupiter in Leo: moves back into Cancer on 25 Jan 2027; its next lines start with the sign it is in", () => {
    const v = transitCardView(ctx, "Ju");
    expect(v.summary).toEqual({ since: "In Leo since 31 Oct 2026", moves: "Moves back into Cancer on 25 Jan 2027" });
    expect(nb(v.next!.lines[0]!)).toBe("Leo: enters 31 Oct 2026 · moves back 25 Jan 2027 · enters for good 26 Jun 2027");
    expect(v.sadeSati).toBeNull();
    expect(v.alsoIn.map((p) => p.name)).toEqual(["Mars", "Ketu"]);
  });

  it("Rahu and Ketu: dates and node lines, never (R)", () => {
    const ra = transitCardView(ctx, "Ra");
    const ke = transitCardView(ctx, "Ke");
    expect(ctx.result.transits.positions.Ra.retrograde).toBe(true);
    expect(ra.retrograde).toBeNull();
    expect(ke.retrograde).toBeNull();
    expect(ra.summary).toEqual({ since: "In Aquarius since 18 May 2025", moves: "Moves into Capricorn on 5 Dec 2026" });
    expect(ke.summary).toEqual({ since: "In Leo since 18 May 2025", moves: "Moves into Cancer on 5 Dec 2026" });
    expect(nb(ra.next!.lines[0]!)).toBe("Rahu into Capricorn, Ketu into Cancer: 5 Dec 2026");
    expect(ra.next!.lines).toHaveLength(3);
    expect(ra.birthText).toBe("Sits in your 5th house (Sagittarius)");
    expect(ke.next!.note).toBe("All of Ketu's changes for the next 10 years are under Transits.");
  });

  it("a fast planet: Mars in Leo, no dates (L7 A), the plain line, 'Also in Leo today: Jupiter · Ketu'", () => {
    const v = transitCardView(ctx, "Ma");
    expect(v.title).toBe("Mars in Leo");
    expect(v.summary).toBeNull();
    expect(v.next).toBeNull();
    expect(v.sadeSati).toBeNull();
    expect(v.clock).toBeNull();
    expect(v.fastNote).toBe("Mars moves through a sign in a few weeks, so Jathag gives sign-change dates only for the slow planets: Saturn, Jupiter, Rahu and Ketu.");
    expect(v.houseText).toBe("Your 1st house (Leo), counted from your Lagna");
    expect(v.moonText).toBe("The 7th sign from your Moon sign (Aquarius).");
    expect(v.alsoLabel).toBe("Also in Leo today:");
    expect(v.alsoIn.map((p) => [p.name, p.label])).toEqual([
      ["Jupiter", "Jupiter in Leo today, open"],
      ["Ketu", "Ketu in Leo today, open"],
    ]);
    expect(v.birthText).toBe("Sits in your 10th house (Taurus)");
    expect(transitCardView(ctx, "Mo").fastNote).toBe(
      "The Moon moves through a sign in about two and a half days, so Jathag gives sign-change dates only for the slow planets: Saturn, Jupiter, Rahu and Ketu.",
    );
  });

  it("no sign-change date for Sun, Moon, Mars, Mercury or Venus, on any card", () => {
    for (const g of ["Su", "Mo", "Ma", "Me", "Ve"] as const) {
      const html = renderToStaticMarkup(createElement(TransitCardBody, { view: transitCardView(ctx, g), t: en, titleId: "t" }));
      // the only date is the "On <date>" first line (the calculation moment, step 0.6.3.3.1)
      expect(html, g).toMatch(/^<p class="[^"]*" data-on-date="">On 2 Dec 2026<\/p>/);
      expect(text(html.replace(/^<p[^>]*data-on-date[^>]*>[^<]*<\/p>/, "")), g).not.toMatch(/\d{4}/);
    }
  });

  it("the rendered Saturn card: house links (8th from today, 6th at birth with Saturn's opener), the Sade Sati card-link, no Coming soon (0.7.5.3.2)", () => {
    const calls: unknown[][] = [];
    const html = renderToStaticMarkup(
      createElement(TransitCardBody, {
        view: transitCardView(ctx, "Sa"),
        t: en,
        titleId: "t",
        onHouse: (...a) => calls.push(a),
        onSadeSati: () => {},
        onTransit: () => {},
      }),
    );
    expect(html).not.toContain("<h1");
    expect(text(html).startsWith("On 2 Dec 2026 (R) Seems to move backwards in the sky right now. In Pisces since 29 Mar 2025")).toBe(true);
    // the fixed row: the title alone (no chip on transit cards)
    expect(renderToStaticMarkup(createElement(TransitCardHead, { view: transitCardView(ctx, "Sa"), titleId: "t" }))).toBe('<h1 id="t" class="card-head-title">Saturn in Pisces</h1>');
    expect(html.match(/data-house="(\d+)"/g)).toEqual(['data-house="8"', 'data-house="6"']);
    expect(html).toContain('<button type="button" class="ss-card-link mt-4" data-sade-sati="1">');
    expect(text(html)).toContain("Part of your Sade Sati Setting phase, until 23 Feb 2028 →");
    expect(text(html)).not.toContain("Coming soon");
  });

  it("every planet has a card; its \"On <date>\" line is the calculation moment on the birth clock", () => {
    for (const g of GRAHA_ORDER) {
      const v = transitCardView(ctx, g);
      expect(v.onDate).toBe("On 2 Dec 2026");
      expect(v.title.startsWith(en.chart.bodies[g])).toBe(true);
    }
  });
});

describe("'Planets today' rows open the transit cards (spec §6.8)", () => {
  const html = renderToStaticMarkup(createElement(TransitList, { ctx }));
  it("the name is a real button with a full name; every row has a chevron", () => {
    expect(html.match(/<button type="button" class="transit-name"/g)).toHaveLength(9);
    expect(html).toContain('aria-label="Saturn in Pisces today, open"');
    expect(html).toContain('aria-label="Mars in Leo today, open"');
    expect(html.match(/class="transit-chevron"/g)).toHaveLength(9);
    // since 0.7.5.1 the five fast planets are folded away on phones (spec §6.13)
    expect(html.match(/<tr class="transit-row(?: max-sm:hidden)?" data-planet="/g)).toHaveLength(9);
    expect(html.match(/<tr class="transit-row max-sm:hidden" data-planet="/g)).toHaveLength(5);
  });

  it("rows at least 44 px, in the shared hover-grow rule", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).toMatch(/\.data-table \.transit-row th,\n\.data-table \.transit-row td \{[^}]*height: 44px;/);
    expect(css).toMatch(/\.ss-status, \.ss-card-link, \.transit-row, \.life-area-tile(?:, \.phone-opener)?(?:, \.settings-adv-row)? \{ --grow: 1\.01; \}/);
  });
});

describe("the house card's 'In today's sky' (test 5, spec §7.4)", () => {
  it("R01 1st house (Leo): Mars today, Jupiter until 25 Jan 2027, Ketu until 5 Dec 2026", () => {
    const sky = houseSky(ctx, 1);
    expect(sky.intro).toBe("Passing through this house on 2 Dec 2026:");
    expect(sky.rows.map((r) => [r.name, r.note])).toEqual([
      ["Mars", "today"],
      ["Jupiter", "until 25 Jan 2027"],
      ["Ketu", "until 5 Dec 2026"],
    ]);
    expect(sky.rows.map((r) => r.label)).toEqual(["Mars in Leo today, open", "Jupiter in Leo today, until 25 Jan 2027, open", "Ketu in Leo today, until 5 Dec 2026, open"]);
    expect(sky.none).toBeNull();
  });

  it("a house with no planet passing: the plain line", () => {
    const sky = houseSky(ctx, 2); // Virgo: exactly the planets the response puts there
    const inVirgo = GRAHA_ORDER.filter((g) => ctx.result.transits.positions[g].sign === 6);
    expect(sky.rows.map((r) => r.code)).toEqual(inVirgo);
    const empty = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((h) => houseSky(ctx, h).rows.length === 0)!;
    expect(houseSky(ctx, empty).none).toBe("No planet is passing through this house today.");
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", empty, ctx), t: en, titleId: "h" }));
    expect(text(html)).toContain("In today's sky No planet is passing through this house today.");
  });

  it("every planet shows in exactly one D1 house card", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].flatMap((h) => houseSky(ctx, h).rows.map((r) => r.code));
    expect([...all].sort()).toEqual([...GRAHA_ORDER].sort());
  });

  it("D1 cards only: the Navamsa and the vargas have no block", () => {
    expect(houseCardView("d1", 1, ctx).sky).not.toBeNull();
    expect(houseCardView("d9", 1, ctx).sky).toBeNull();
    expect(houseCardView("d10", 1, ctx).sky).toBeNull();
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d9", 1, ctx), t: en, titleId: "h" }));
    expect(html).not.toContain("data-sky");
  });

  it("the rendered 1st-house card: 44 px row buttons after 'Periods that touch this area'", () => {
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 1, ctx), t: en, titleId: "h", onTransit: () => {} }));
    expect(html.match(/data-sky-planet="(\w+)"/g)).toEqual(['data-sky-planet="Ma"', 'data-sky-planet="Ju"', 'data-sky-planet="Ke"']);
    expect(html.indexOf('data-sky=""')).toBeGreaterThan(html.indexOf("Periods that touch this area"));
    // step 0.7.5.3.1: "In today's sky" ends the card's "Right now" part (no "What this means for you" box)
    expect(html).not.toContain("What this means for you");
    expect(html.indexOf('data-sky=""')).toBeGreaterThan(html.indexOf('data-card-part="now"'));
  });
});

describe("the card stack (test 6): new kinds in the card host", () => {
  const host = readFileSync(join(WEB, "app/card-host.tsx"), "utf8");
  it("two new kinds, each request pushes ONE card (one history entry)", () => {
    expect(host).toContain('| ({ what: "sadeSati" } & OpenSadeSati)');
    expect(host).toContain('| ({ what: "transit" } & OpenTransit)');
    expect(host).toContain('const openSadeSati = useCallback((req: OpenSadeSati) => push([{ ...req, what: "sadeSati" }]), [push]);');
    expect(host).toContain('const openTransit = useCallback((req: OpenTransit) => push([{ ...req, what: "transit" }]), [push]);');
  });

  it("links inside cards open on top, growing from the link, focus going back to it", () => {
    expect(host).toContain('openHouse({ kind: "d1", house: h, planet, origin: "card", source: () => rectOf(el), focusBack: () => el })');
    expect(host).toContain("openSadeSati({ index, source: () => rectOf(el), focusBack: () => el })");
    expect(host).toContain("openTransit({ planet, source: () => rectOf(el), focusBack: () => el })");
    expect(host).toContain("onSadeSati={sadeSatiOnTop}");
    expect(host).toContain("onTransit={transitOnTop}");
  });

  it("the section rows and the status card ask the host for the card (alone on the page)", () => {
    const ss = readFileSync(join(WEB, "app/sade-sati-section.tsx"), "utf8");
    expect(ss).toContain("host?.openSadeSati({ index, source: () => rectOf(el), focusBack: () => el })");
    const tl = readFileSync(join(WEB, "app/transit-list.tsx"), "utf8");
    expect(tl).toContain("host?.openTransit({ planet, source: () => rectOf(el), focusBack: () => el })");
  });

  it("the new cards use the one card frame (✕, Esc, Back, outside click, focus trap) and are labelled by their h1", () => {
    for (const f of ["app/sade-sati-card.tsx", "app/transit-card.tsx"]) {
      const src = readFileSync(join(WEB, f), "utf8");
      expect(src, f).toContain("<CardFrame");
      expect(src, f).toContain("labelledBy={titleId}");
      expect(src, f).toContain("head={");
      expect(src, f).toContain('className="icon-button house-card-close"');
    }
  });

  it("the Right now Sade Sati link still jumps to the section (unchanged)", () => {
    expect(readFileSync(join(WEB, "app/right-now.tsx"), "utf8")).toContain('<JumpLink to="sade-sati" className="jump-row">');
  });
});
