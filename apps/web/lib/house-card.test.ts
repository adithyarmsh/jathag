// The house card (step 0.5.4, D-154, D-155, spec §7.4): for all 29 reference births, all 12 houses, D1 and
// D9, the card's sign, lord and where it sits, planets, "looking at" (inverted from chart.aspects; Rahu and
// Ketu never look) and life areas equal the chart data (re-derived here, independently of the engine where
// it is simple); "When this house is active" follows D-155 (R01 7th: next Saturn Mahadasha from
// 11 Oct 2027), with hand-made cases; the sign lines' lords agree with chart.houses; the approved words are
// in en.json exactly; the card's motion maths; the frosted surface's text contrast in both themes.
// Step 0.5.5 (D-158): the planet-page links are gone; the lord link switches the card ("sits right here"
// when the lord is in the house); the 1st house's Lagna line; D9 cards have no openers. The openers'
// facts themselves are tested in planet-opener.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LIFE_AREA_HOUSES } from "@jathag/engine";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import tokens from "../../../docs/design/tokens.json";
import { HouseCardBody } from "../app/house-card";
import { boxOnScreen, FADE_MS, GROW_MS, growTransform } from "./card-motion";
import { contrast } from "./contrast";
import { dateOnBirthClock } from "./date-format";
import { chartSigns, signIn } from "./drawn-chart";
import { activeLords, houseActive, houseCardView, houseOptions, lordOfSign } from "./house-card";
import { GRAHA_ORDER, LIFE_AREA_ORDER, listContext, type GrahaCode } from "./list-context";
import type { BodyCode } from "./drawn-chart";

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = JSON.parse(readFileSync(join(import.meta.dirname, "../../../tests/reference/births.json"), "utf8")).births;
const AS_OF = "2026-11-30T12:00:00Z";

/** The chart response for a reference birth: its true local time and offset (as the other web tests). */
function responseOf(b: Birth, asOf = AS_OF): ChartResponse {
  return calculateChartResponse(
    { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
    { asOf },
  );
}

/** Classical graha drishti, counted inclusively (D-012), written out here independently of the engine. */
const DRISHTI: Record<GrahaCode, number[]> = { Su: [7], Mo: [7], Ma: [4, 7, 8], Me: [7], Ju: [5, 7, 9], Ve: [7], Sa: [3, 7, 10], Ra: [], Ke: [] };
/** Sign lords, Aries … Pisces. */
const SIGN_LORD: GrahaCode[] = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"];
const nth = (from: number, n: number) => ((from - 1 + n - 1) % 12) + 1;
const ord = (n: number) => en.chart.southChart.ordinals[n - 1]!;
const sign = (n: number) => en.chart.signs[n - 1]!;
const name = (c: BodyCode) => en.chart.bodies[c];
const and = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

const R01 = births.find((b) => b.id === "R01")!;
const r01 = responseOf(R01);
const r01ctx = listContext(r01, en);

describe("all 29 reference births, all 12 houses, D1 and D9 (test 1)", () => {
  it("covers 29 births", () => expect(births).toHaveLength(29));

  it.each(births.map((b) => [b.id, b] as const))("%s", (_id, b) => {
    const res = responseOf(b);
    const ctx = listContext(res, en);
    const chart = res.chart;
    for (const kind of ["d1", "d9"] as const) {
      const lagna = signIn(chart, "La", kind);
      const signOf = (code: BodyCode) => signIn(chart, code, kind);
      const houseOfSign = (s: number) => ((s - lagna + 12) % 12) + 1;
      for (let house = 1; house <= 12; house++) {
        const v = houseCardView(kind, house, ctx);
        const s = nth(lagna, house);
        expect(v.sign).toBe(s);
        if (kind === "d1") expect(s).toBe(chart.houses[house - 1]!.sign);
        // the lord and where it sits (in this chart)
        const lord = SIGN_LORD[s - 1]!;
        expect(v.lord).toBe(lord);
        const lh = houseOfSign(signOf(lord));
        expect(v.lordText).toBe(
          kind === "d1"
            ? lh === house
              ? `Its lord ${name(lord)} sits right here, in your ${ord(house)} house.`
              : `Its lord ${name(lord)} sits in your ${ord(lh)} house (${sign(signOf(lord))})`
            : `Its lord ${name(lord)} sits in your Navamsa ${ord(lh)} house (${sign(signOf(lord))})`,
        );
        // the lord link (D1 only, when the lord sits elsewhere) switches the card to the lord's house
        expect(v.lordHouse).toBe(kind === "d1" && lh !== house ? lh : null);
        if (kind === "d1") expect(lh).toBe(chart.bodies[lord].house);
        // the Lagna line: the 1st house of the D1 only
        expect(v.lagnaLine !== null).toBe(kind === "d1" && house === 1);
        // the planets in it: the grahas in that sign, Su … Ke (the Lagna is not a planet)
        const occupants = GRAHA_ORDER.filter((g) => signOf(g) === s);
        expect(v.planets.map((p) => p.code)).toEqual(occupants);
        if (kind === "d1") expect(occupants).toEqual(chart.houses[house - 1]!.occupants);
        // and the drawing shows exactly those (plus "La" in the Lagna's house)
        expect(chartSigns(chart, kind, en.chart)[s - 1]!.bodies.map((x) => x.code).filter((c) => c !== "La")).toEqual(occupants);
        expect(v.title).toBe(kind === "d1" ? `${ord(house)} house · ${sign(s)}` : `Navamsa ${ord(house)} house · ${sign(s)}`);
        expect(v.signLine).toBe(en.houseCard.signLines[s - 1]);
        if (kind === "d9") {
          expect(v.looking).toBeNull();
          expect([v.area, v.healthNote]).toEqual([null, null]);
          expect(v.eyebrow).toBe("Navamsa house");
          expect(v.active).toBeNull();
          expect(v.meaning).toBeNull();
          expect(v.navamsaNote).toBe(en.houseCard.navamsaNote);
          for (const p of v.planets) expect([p.nature, p.facts, p.combust, p.opener]).toEqual([null, null, null, null]);
          continue;
        }
        // looking at this house: every graha (never Rahu / Ketu) whose drishti from its own sign lands here
        const lookers = GRAHA_ORDER.filter((g) => DRISHTI[g].some((n) => nth(signOf(g), n) === s));
        expect(lookers.every((g) => g !== "Ra" && g !== "Ke")).toBe(true);
        const fromHouses = [...new Set(lookers.map((g) => chart.bodies[g].house))];
        expect(v.looking!.lines).toEqual(
          fromHouses.map((h) => `${and(lookers.filter((g) => chart.bodies[g].house === h).map(name))}, from your ${ord(h)} house (${sign(chart.houses[h - 1]!.sign)}).`),
        );
        expect(v.looking!.none).toBe(lookers.length ? null : "No planet looks at this house.");
        // the same list the engine's aspects give, inverted
        expect(lookers).toEqual(GRAHA_ORDER.filter((g) => chart.aspects[g].houses.includes(house)));
        // life area (step 0.6.3.3, D-194): the one area of this house (the engine's table) in the eyebrow;
        // the 6th alone with the wellness line (FR-LA-04)
        const area = LIFE_AREA_ORDER.find((a) => LIFE_AREA_HOUSES[a].includes(house))!;
        expect(LIFE_AREA_ORDER.filter((a) => LIFE_AREA_HOUSES[a].includes(house))).toEqual([area]);
        expect(v.area).toBe(area);
        expect(v.eyebrow).toBe(`House · ${en.lists.lifeAreas.names[area]}`);
        expect(v.healthNote).toBe(house === 6 ? "General wellness only, not medical advice." : null);
        expect(v.meaning).toBe(en.houseCard.meanings[house - 1]);
        expect(v.description).toBe(en.houseCard.descriptions[house - 1]);
        // the planets' facts line: the planet table's words; no dignity or (R) for Rahu / Ketu
        for (const p of v.planets) {
          const bd = chart.bodies[p.code];
          expect(p.nature).toBe(en.houseCard.natures[p.code]);
          // combust follows the facts line (never the Sun, Rahu, Ketu); every planet has its opener
          expect(p.combust).toBe(bd.combust === true ? "Combust: close to the Sun" : null);
          expect(p.opener?.code).toBe(p.code);
          expect(p.opener?.label).toBe(`More about ${name(p.code)}`);
          expect(p.facts).toMatch(new RegExp(`^In ${sign(s)} · ${en.chart.nakshatras[bd.nakshatra - 1]}, pada ${bd.pada}`));
          if (p.code === "Ra" || p.code === "Ke") expect(p.facts).not.toMatch(/ · [A-Z][a-z]+( sign)?$|\(R\)/);
          expect(p.facts!.endsWith(" (R)")).toBe(p.code !== "Ra" && p.code !== "Ke" && bd.retrograde === true);
        }
        expect(v.comingSoon).toBe(
          occupants.length
            ? `A plain-language reading of the planets in your ${ord(house)} house comes in a later version of Jathag.`
            : `A plain-language reading of the sign of your ${ord(house)} house comes in a later version of Jathag.`,
        );
      }
    }
  });
});

describe("the dropdown: twelve houses in house order, '1st · Leo' … '12th · Cancer' for R01", () => {
  it("D1 and D9", () => {
    const d1 = houseOptions(r01.chart, "d1", en);
    expect(d1.map((o) => o.label)).toEqual(["1st · Leo", "2nd · Virgo", "3rd · Libra", "4th · Scorpio", "5th · Sagittarius", "6th · Capricorn", "7th · Aquarius", "8th · Pisces", "9th · Aries", "10th · Taurus", "11th · Gemini", "12th · Cancer"]);
    expect(houseOptions(r01.chart, "d9", en)[0]!.label).toBe("1st · Gemini"); // the D9 Lagna (D-152)
  });
});

describe("When this house is active (D-155, test 2)", () => {
  it("R01 7th house: not active now (Jupiter Mahadasha, Rahu Antardasha), next the Saturn Mahadasha from 11 Oct 2027 for 19 years", () => {
    const a = houseActive(7, r01ctx);
    expect(a.explainer).toBe("Through the periods of its lord (Saturn) and of the planets in it (Moon).");
    expect(a.now).toEqual([]);
    expect(a.notActive).toBe("Not active now: you are in Jupiter Mahadasha, Rahu Antardasha.");
    // the Saturn Mahadasha and its own first Antardasha start together: the Mahadasha is shown
    expect(a.next).toEqual({ level: "mahadasha", label: "Long-term · Mahadasha", text: "Saturn Mahadasha from 11 Oct 2027, lasting 19 years" });
    expect(a.nextNone).toBeNull();
    expect(a.clock).toBe("Dates use the clock at birth (UTC+5:30).");
  });

  it("a house whose lord's Mahadasha runs now, with its occupant's Antardasha (R01 5th, Sagittarius: lord Jupiter, Rahu in it)", () => {
    const a = houseActive(5, r01ctx); // Sagittarius: lord Jupiter, Rahu in it
    expect(activeLords(r01.chart, 5)).toEqual(["Ju", "Ra"]);
    expect(a.now.map((r) => r.text)).toEqual(["Jupiter Mahadasha until 11 Oct 2027", "Rahu Antardasha in the Jupiter Mahadasha until 11 Oct 2027"]);
    expect(a.now.map((r) => r.label)).toEqual(["Long-term · Mahadasha", "Medium-term · Antardasha"]);
    expect(a.notActive).toBeNull();
  });

  it("the 1st house check from the review list: Now = Jupiter Mahadasha until 11 Oct 2027", () => {
    const a = houseActive(1, r01ctx); // Leo: lord Sun; Jupiter and Venus in it
    expect(a.explainer).toBe("Through the periods of its lord (Sun) and of the planets in it (Jupiter and Venus).");
    expect(a.now.map((r) => r.text)).toEqual(["Jupiter Mahadasha until 11 Oct 2027"]);
  });

  it("a house whose occupant's Antardasha runs now, its lord's Mahadasha not (hand-made: R01 at another date)", () => {
    // 2033-06-01: Saturn Mahadasha (from 2027), Mercury Antardasha. R01's 12th house = Cancer: lord Moon,
    // Sun and Mercury in it.
    const res = responseOf(R01, "2033-06-01T00:00:00Z");
    expect([res.dashas.current.mahadasha!.lord, res.dashas.current.antardasha!.lord]).toEqual(["Sa", "Me"]);
    const a = houseActive(12, listContext(res, en));
    expect(activeLords(res.chart, 12)).toEqual(["Mo", "Su", "Me"]);
    expect(a.now).toHaveLength(1);
    expect(a.now[0]!.level).toBe("antardasha");
    expect(a.now[0]!.text).toMatch(/^Mercury Antardasha in the Saturn Mahadasha until \d{1,2} [A-Z][a-z]{2} \d{4}$/);
  });

  it("an empty house: the lord only (R01 3rd, Libra: lord Venus, no planets)", () => {
    const a = houseActive(3, r01ctx);
    expect(activeLords(r01.chart, 3)).toEqual(["Ve"]);
    expect(a.explainer).toBe("Through the periods of its lord (Venus).");
    const venus = r01.dashas.vimshottari.mahadashas.flatMap((m) => m.antardashas.filter((x) => x.lord === "Ve").map((x) => ({ m, x })));
    const next = venus.find(({ x }) => Date.parse(x.start) > Date.parse(r01.dashas.asOf))!;
    expect(a.next!.text).toBe(`Venus Antardasha in the ${name(next.m.lord)} Mahadasha from ${r01ctx.date(next.x.start)}`);
  });

  it("dates are on the clock at birth (D-098): the same instants, the birth place's calendar day", () => {
    const sat = r01.dashas.vimshottari.mahadashas.find((m) => m.lord === "Sa")!;
    const d = dateOnBirthClock(sat.start, r01.clock.utcOffsetSeconds);
    expect(`${d.day} ${en.lists.monthsShort[d.month - 1]} ${d.year}`).toBe("11 Oct 2027");
    // a birth on another clock: its dates follow its own offset, not the server's or UTC
    const west = births.find((b) => b.utc_offset < -3)!;
    const res = responseOf(west);
    const ctx = listContext(res, en);
    for (let h = 1; h <= 12; h++) {
      const a = houseActive(h, ctx);
      if (!a.next) continue;
      const m = /from (\d{1,2} [A-Z][a-z]{2} \d{4})/.exec(a.next.text)!;
      const starts = res.dashas.vimshottari.mahadashas.flatMap((x) => [x, ...x.antardashas]).map((x) => ctx.date(x.start));
      expect(starts).toContain(m[1]);
    }
  });

  it("the next period is the earliest future start among the lords, never one that started already", () => {
    for (const b of births) {
      const res = responseOf(b);
      const ctx = listContext(res, en);
      const asOf = Date.parse(res.dashas.asOf);
      for (let h = 1; h <= 12; h++) {
        const lords = new Set(activeLords(res.chart, h));
        const starts = res.dashas.vimshottari.mahadashas
          .flatMap((m) => [m, ...m.antardashas])
          .filter((p) => lords.has(p.lord) && Date.parse(p.start) > asOf)
          .map((p) => Date.parse(p.start));
        const a = houseActive(h, ctx);
        if (!starts.length) {
          expect(a.next).toBeNull();
          expect(a.nextNone).toBe(en.houseCard.active.nextNone);
          continue;
        }
        const first = Math.min(...starts);
        const firstDate = ctx.date(new Date(first).toISOString().replace(/\.000Z$/, "Z"));
        expect(a.next!.text).toContain(`from ${firstDate}`);
      }
    }
  });
});

describe("sign lines and the approved words (test 6)", () => {
  it("each sign line's lord agrees with the engine's lord of that sign, for every reference birth", () => {
    for (const b of births.slice(0, 6)) {
      const chart = responseOf(b).chart;
      for (let s = 1; s <= 12; s++) {
        const lord = /Lord: (\w+)\.$/.exec(en.houseCard.signLines[s - 1]!)![1];
        expect(lord, sign(s)).toBe(name(lordOfSign(chart, s)));
        expect(lordOfSign(chart, s)).toBe(chart.houses.find((h) => h.sign === s)!.lord);
      }
    }
  });

  it("the WORDS exactly", () => {
    expect(en.chartPage.chart.hintTap).toBe("Tap any box to open that house.");
    expect(en.chartPage.chart.hintClick).toBe("Click any box to open that house.");
    expect(en.houseCard.looking.explainer).toBe("Every planet looks at the house 7 places from its own; Mars, Jupiter and Saturn look at two more.");
    expect(en.houseCard.navamsaNote).toBe("Navamsa house meanings come with the readings in a later version of Jathag.");
  });

  it("the twelve meanings and descriptions equal design spec §7.4's 0.6.3.3 set exactly (D-194)", () => {
    // Read from the spec itself: the lines '  - 1st: "<meaning>" / "<description>"' under the 0.6.3.3 bullet
    // (the 7th keeps its description: '/ (as before) "<description>"').
    const spec = readFileSync(join(import.meta.dirname, "../../../docs/design/design-spec.md"), "utf8");
    const block = spec.slice(spec.indexOf("- **0.6.3.3 (D-194; L2 A, A8 A):**"));
    const approved = Array.from({ length: 12 }, (_, i) => {
      const m = new RegExp(`\\n  - ${ord(i + 1)}: "([^"]+)" / (?:\\(as before\\) )?"([^"]+)"`).exec(block);
      expect(m, ord(i + 1)).not.toBeNull();
      return [m![1], m![2]];
    });
    expect(en.houseCard.meanings).toEqual(approved.map((a) => a[0]));
    expect(en.houseCard.descriptions).toEqual(approved.map((a) => a[1]));
  });

  it("twelve house descriptions and twelve sign lines, as approved", () => {
    expect(en.houseCard.descriptions).toHaveLength(12);
    expect(en.houseCard.descriptions[0]).toBe("The 1st house is the sign that was rising at your birth, the Lagna. It stands for you: your body and energy, your personality and the way you come across to others. Every other house is counted from here.");
    expect(en.houseCard.descriptions[6]).toBe("The 7th house sits opposite the Lagna, so it shows the people who stand across from you: a spouse or life partner, close business partners and anyone you make an agreement with. It describes how you meet others one to one, and what you look for in them.");
    expect(en.houseCard.descriptions[11]).toBe("The 12th house is about what you let go of and what lies beyond the everyday: spending, rest and sleep, time alone, and spiritual life with its idea of liberation (moksha). It also covers faraway places, such as living, studying or working abroad.");
    en.houseCard.descriptions.forEach((d, i) => expect(d.startsWith(`The ${ord(i + 1)} house `)).toBe(true));
    expect(en.houseCard.signLines).toHaveLength(12);
    expect(en.houseCard.signLines[0]).toBe("A fire sign, movable: bold, quick to start and direct. Lord: Mars.");
    expect(en.houseCard.signLines[10]).toBe("An air sign, fixed: independent, thoughtful and focused on the wider group. Lord: Saturn.");
    const element = ["fire", "earth", "air", "water"];
    const modality = ["movable", "fixed", "dual"];
    en.houseCard.signLines.forEach((l, i) => expect(l).toMatch(new RegExp(`^An? ${element[i % 4]} sign, ${modality[i % 3]}: `)));
  });
});

describe("the card's content (R01 7th house, D1, and a D9 card)", () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

  it("D1 in the approved order, with the lord link and the openers (no planet-page links)", () => {
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 7, r01ctx), t: en, titleId: "h", onLord: () => {} }));
    const words = text(html);
    const order = [
      "7th house · Aquarius",
      en.houseCard.meanings[6]!,
      en.houseCard.descriptions[6]!,
      "The sign here",
      "Aquarius",
      en.houseCard.signLines[10]!,
      "Its lord Saturn sits in your 6th house (Capricorn) →",
      "Planets in this house",
      "Moon",
      en.houseCard.natures.Mo,
      "More about Moon",
      "Looking at this house",
      "Every planet looks at",
      "When this house is active",
      "Through the periods of its lord (Saturn) and of the planets in it (Moon).",
      "Now",
      "Not active now: you are in Jupiter Mahadasha, Rahu Antardasha.",
      "Next",
      "Long-term · Mahadasha",
      "Saturn Mahadasha from 11 Oct 2027, lasting 19 years",
      "What this means for you",
      "Coming soon",
      "A plain-language reading of the planets in your 7th house comes in a later version of Jathag.",
    ];
    let at = -1;
    for (const w of order) {
      const i = words.indexOf(w, at + 1);
      expect(i, w).toBeGreaterThan(at);
      at = i;
    }
    expect(html).toContain('<h1 id="h" class="type-h1 house-card-title">7th house · Aquarius</h1>');
    expect(html).not.toMatch(/\/planet\/|<a /);
    // the lord link is a button (it switches the card in place); the opener is closed by default
    expect(html).toContain('<button type="button" class="house-card-link text-left">Its lord Saturn sits in your 6th house (Capricorn) <span aria-hidden="true">→</span></button>');
    expect(html).toMatch(/<button type="button" class="opener-button planet-opener-button" aria-expanded="false" aria-controls="h-Mo"><span class="planet-opener-label sub-heading">More about Moon<\/span>/);
    expect(html).not.toContain('id="h-Mo"');
    expect(html).toMatch(/class="tier tier-1 house-card-tier"/);
    // step 0.6.3.3 (D-194): no "Life areas" block (the area is the eyebrow), no wellness line on the 7th
    expect(words).not.toContain("Life areas");
    expect(html).not.toContain("data-health-note");
  });

  it("the 6th house card carries the wellness line under its description (FR-LA-04, L5 A); the eyebrow names the area", () => {
    const v = houseCardView("d1", 6, r01ctx);
    expect(v.eyebrow).toBe("House · Health, service, debts & competition");
    expect(houseCardView("d1", 5, r01ctx).eyebrow).toBe("House · Intelligence, education, creativity & children");
    const words = text(renderToStaticMarkup(createElement(HouseCardBody, { view: v, t: en, titleId: "h" })));
    expect(words).toContain(`${en.houseCard.descriptions[5]} General wellness only, not medical advice. The sign here`);
    // the eyebrow (the dropdown's label) is drawn in capitals by the label style
    expect(readFileSync(join(import.meta.dirname, "../app/house-card.tsx"), "utf8")).toContain('className="house-card-eyebrow house-card-eyebrow-accent type-label"');
    expect(readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8")).toMatch(/\n\.type-label \{[^}]*text-transform: uppercase/);
  });

  it("D9: facts only (no meaning lines, aspects, life areas or timing) and the Navamsa note", () => {
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d9", 1, r01ctx), t: en, titleId: "h", onLord: () => {} }));
    const words = text(html);
    expect(words).toContain("Navamsa 1st house · Gemini");
    expect(words).toContain("Mars"); // R01's D9 Lagna sign holds Mars (D-152)
    expect(words).toContain(en.houseCard.navamsaNote);
    for (const no of ["Looking at this house", "Life areas", "When this house is active", "What this means for you", "More about", en.houseCard.natures.Ma]) expect(words).not.toContain(no);
    // planet names and the lord are plain text (no links, no lord button, no openers)
    expect(html).not.toMatch(/<a |<button/);
  });

  it("an empty house says so; a house nobody looks at says so", () => {
    for (let h = 1; h <= 12; h++) {
      const v = houseCardView("d1", h, r01ctx);
      const words = text(renderToStaticMarkup(createElement(HouseCardBody, { view: v, t: en, titleId: "h" })));
      expect(words.includes("No planets here.")).toBe(v.planets.length === 0);
      expect(words.includes("No planet looks at this house.")).toBe(v.looking!.lines.length === 0);
    }
  });
});

describe("motion 6: the card grows from the box (test 5)", () => {
  it("the transform puts the open card exactly on the box; ~300 ms, a 150 ms fade with reduced motion", () => {
    const card = { left: 8, top: 60, width: 374, height: 784 };
    const box = { left: 100, top: 300, width: 85, height: 85 };
    const tf = growTransform(box, card);
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+), ([\d.]+)\)/.exec(tf)!.slice(1).map(Number);
    // origin top-left: x' = left + dx + x·sx
    expect(card.left + m[0]!).toBeCloseTo(box.left, 1);
    expect(card.top + m[1]!).toBeCloseTo(box.top, 1);
    expect(card.width * m[2]!).toBeCloseTo(box.width, 0);
    expect(card.height * m[3]!).toBeCloseTo(box.height, 0);
    expect(GROW_MS).toBe(300);
    expect(FADE_MS).toBe(150);
    expect(boxOnScreen({ x: 100, y: 0, width: 100, height: 100 }, { left: 16, top: 200, width: 358, height: 358 })).toEqual({ left: 16 + 89.5, top: 200, width: 89.5, height: 89.5 });
  });

  it("transform and opacity only; reduced motion fades; the lift is off with reduced motion", () => {
    // one frame for the house card and the guide card (app/card-frame.tsx)
    const src = readFileSync(join(import.meta.dirname, "../app/card-frame.tsx"), "utf8");
    expect(src).toContain('window.matchMedia("(prefers-reduced-motion: reduce)")');
    for (const m of src.matchAll(/style\.transition = `([^`]*)`/g)) expect(m[1]!.replace(/\$\{[^}]*\}/g, "")).toMatch(/^(transform|opacity)[^,]*(, (transform|opacity)[^,]*)?$/);
  });
});

describe("the frosted surface (spec §7.4): ~90% card colour + blur, solid without blur; contrast in both themes", () => {
  const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
  const colour = (n: string, theme: "light" | "dark") => tokens.color.tokens.find((x) => x.name === n)!.value[theme];
  const mix = (top: string, bottom: string, a: number) => {
    const c = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
    return `#${[1, 3, 5].map((i) => Math.round(a * c(top, i) + (1 - a) * c(bottom, i)).toString(16).padStart(2, "0")).join("")}`;
  };

  it("the CSS: solid card first; with backdrop-filter support 90% of --card (light 255,255,255 · dark 23,28,48) and an 18 px blur", () => {
    const base = /\n\.house-card \{([^}]*)\}/.exec(css)![1]!;
    expect(base).toContain("background-color: var(--card);");
    expect(base).toContain("border: 1px solid var(--line);");
    expect(base).toContain("border-radius: 20px 20px 0 0;");
    expect(base).toContain("left: 8px;");
    expect(css).toMatch(/@supports \(\(backdrop-filter: blur\(18px\)\) or \(-webkit-backdrop-filter: blur\(18px\)\)\) \{\n  \.house-card \{\n    background-color: color-mix\(in srgb, var\(--card\) 90%, transparent\);\n    -webkit-backdrop-filter: blur\(18px\);\n    backdrop-filter: blur\(18px\);/);
    expect(css).toMatch(/@media \(min-width: 1024px\) \{\n  \.house-card \{\n    left: max\(24px, calc\(\(100% - 1120px\) \/ 2\)\);\n    right: max\(24px, calc\(\(100% - 1120px\) \/ 2\)\);\n    border-radius: 16px 16px 0 0;/);
    expect(colour("card", "light")).toBe("#FFFFFF");
    expect(colour("card", "dark")).toBe("#171C30");
  });

  // The worst place for the card: the blurred page behind is at most 10% of what shows through, and the
  // busiest part (the chart and the planet list) holds ink letters, gold lines and the Lagna fill. Take
  // every page colour as the backdrop and keep the lowest ratio. Text on the inner cards sits on the solid
  // card colour, so this is the card's own top row, title and lines between the inner cards.
  it.each(["light", "dark"] as const)("%s: every text colour on the card stays readable over any page colour", (theme) => {
    const card = colour("card", theme);
    const behind = ["bg", "card", "raised", "ink", "muted", "line", "field-border", "accent", "accent-soft", "tier-2", "tier-3", "soon-bg"].map((n) => colour(n, theme));
    const lowest = (text: string) => Math.min(...behind.map((b) => contrast(text, mix(card, b, 0.9))));
    const result = { ink: lowest(colour("ink", theme)), muted: lowest(colour("muted", theme)), accentText: lowest(colour("accent-text", theme)) };
    // reported in the PR
    console.log(`contrast on the frosted card (${theme}, worst backdrop):`, Object.fromEntries(Object.entries(result).map(([k, v]) => [k, v.toFixed(2)])));
    expect(result.ink).toBeGreaterThanOrEqual(7);
    expect(result.muted).toBeGreaterThanOrEqual(4.5);
    expect(result.accentText).toBeGreaterThanOrEqual(4.5);
  });
});

describe("0.6.3.3 fix round: the gold eyebrow (Q1 A) and no lone half-width inner card on desktop (Q2 A)", () => {
  const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
  const source = readFileSync(join(import.meta.dirname, "../app/house-card.tsx"), "utf8");
  const colour = (n: string, theme: "light" | "dark") => tokens.color.tokens.find((x) => x.name === n)!.value[theme];
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  const mix = (top: string, bottom: string, a: number) =>
    `#${[1, 3, 5].map((i) => Math.round(a * ch(top, i) + (1 - a) * ch(bottom, i)).toString(16).padStart(2, "0")).join("")}`;

  it("the house cards' eyebrow (D1, Navamsa and the vargas: one label in house-card.tsx) is accent-text, after the muted base rule", () => {
    expect(source.match(/className="house-card-eyebrow[^"]*"/g)).toEqual(['className="house-card-eyebrow house-card-eyebrow-accent type-label"']);
    // the period, transit and Sade Sati cards match (founder's follow-up); the guide and New chart pop-ups stay muted
    for (const f of ["period-card.tsx", "transit-card.tsx", "sade-sati-card.tsx"]) {
      expect(readFileSync(join(import.meta.dirname, "../app", f), "utf8").match(/className="house-card-eyebrow[^"]*"/g), f).toEqual([
        'className="house-card-eyebrow house-card-eyebrow-accent period-card-eyebrow type-label min-w-0 flex-1"',
      ]);
    }
    for (const f of ["guide-card.tsx", "profiles/new-chart.tsx"]) {
      expect(readFileSync(join(import.meta.dirname, "../app", f), "utf8"), f).not.toContain("house-card-eyebrow-accent");
    }
    const base = css.indexOf("\n.house-card-eyebrow {");
    const gold = css.indexOf("\n.house-card-eyebrow.house-card-eyebrow-accent {\n  color: var(--accent-text);\n}");
    expect(base).toBeGreaterThan(0);
    expect(gold).toBeGreaterThan(base);
  });

  it.each(["light", "dark"] as const)("%s: the gold eyebrow is AA (≥ 4.5:1) on the frosted card over any page colour", (theme) => {
    const card = colour("card", theme);
    const behind = ["bg", "card", "raised", "ink", "muted", "line", "field-border", "accent", "accent-soft", "tier-2", "tier-3", "soon-bg"].map((n) => colour(n, theme));
    const ratios = behind.map((b) => contrast(colour("accent-text", theme), mix(card, b, 0.9)));
    const worst = Math.min(...ratios);
    const solid = contrast(colour("accent-text", theme), card);
    // reported in the PR
    console.log(`gold eyebrow (${theme}): solid card ${solid.toFixed(2)}, frosted worst ${worst.toFixed(2)}`);
    expect(worst).toBeGreaterThanOrEqual(4.5);
    expect(solid).toBeGreaterThanOrEqual(4.5);
  });

  it("desktop: an inner card alone in its row spans both columns (D1 has three: Looking at this house spans); phones keep one column", () => {
    const desktop = /@media \(min-width: 1024px\) \{\n  \.house-card-top \{[\s\S]*?\n\}/.exec(css)![0];
    expect(desktop).toMatch(/\.house-card-grid \{\n    grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);\n  \}/);
    expect(desktop).toMatch(/\.house-card-grid > :last-child:nth-child\(odd\) \{\n    grid-column: 1 \/ -1;\n  \}/);
    expect(/\n\.house-card-grid \{([^}]*)\}/.exec(css)![1]).toContain("grid-template-columns: minmax(0, 1fr);");
    // what the grid holds: D1 three cards, the last "Looking at this house"; D9 two (none spans)
    const grid = (html: string) => /<div class="house-card-grid[^"]*">([\s\S]*?)<\/div><section class="card-inner house-card-active|<div class="house-card-grid[^"]*">([\s\S]*)$/.exec(html)!;
    const d1 = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 5, r01ctx), t: en, titleId: "h" }));
    const d1Grid = grid(d1)[1] ?? grid(d1)[2]!;
    const top = [...d1Grid.matchAll(/<section class="card-inner house-card-box"[^>]*aria-labelledby="h-(\w+)"/g)].map((m) => m[1]);
    expect(top).toEqual(["sign", "planets", "looking"]);
    const d9 = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d9", 1, r01ctx), t: en, titleId: "h" }));
    expect([...d9.matchAll(/<section class="card-inner house-card-box"/g)]).toHaveLength(2);
  });
});

describe("step 0.5.5: the lord link, \"sits right here\" and the 1st house's Lagna line (test 4)", () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

  it("R01 7th house (Aquarius): the lord link goes to the 6th house, Saturn's", () => {
    const v = houseCardView("d1", 7, r01ctx);
    expect(v.lordText).toBe("Its lord Saturn sits in your 6th house (Capricorn)");
    expect([v.lordHouse, v.lord]).toEqual([6, "Sa"]);
  });

  it("R01 6th house (Capricorn): Saturn sits right here, no link", () => {
    const v = houseCardView("d1", 6, r01ctx);
    expect(v.lordText).toBe("Its lord Saturn sits right here, in your 6th house.");
    expect(v.lordHouse).toBeNull();
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: v, t: en, titleId: "h", onLord: () => {} }));
    expect(html).toContain('<p class="mt-3 text-[15px] leading-6" data-lord="Sa">Its lord Saturn sits right here, in your 6th house.</p>');
  });

  it("R01 1st house: \"Your Lagna: 8°31′ Leo · Magha, pada 3.\" (degrees cut off as in the planet table)", () => {
    const v = houseCardView("d1", 1, r01ctx);
    expect(v.lagnaLine).toBe("Your Lagna: 8°31′ Leo · Magha, pada 3.");
    expect(text(renderToStaticMarkup(createElement(HouseCardBody, { view: v, t: en, titleId: "h" })))).toContain("Your Lagna: 8°31′ Leo · Magha, pada 3.");
    // the planet table says the same, to the second
    const row = /^(\d+)° (\d+)′/.exec(tableDegree())!;
    expect(`${Number(row[1])}°${Number(row[2])}′`).toBe("8°31′");
  });

  it("opened for one planet (the planet table, the lord link): that planet's opener is open", () => {
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 1, r01ctx), t: en, titleId: "h", initialOpen: "Ve" }));
    expect(html).toMatch(/aria-expanded="false" aria-controls="h-Ju"/);
    expect(html).toMatch(/aria-expanded="true" aria-controls="h-Ve"/);
    expect(html).toContain('<dl id="h-Ve" class="opener-body planet-opener-body">');
    expect(text(html)).toContain("More about Venus Navamsa");
  });

  it("the card host switches the house in place: the same entry, a new key for the openers", () => {
    const host = readFileSync(join(import.meta.dirname, "../app/card-host.tsx"), "utf8");
    // step 0.6.2: cards stack, so the switch names the card (its layer id)
    expect(host).toContain("onLord={(h, planet) => switchHouse(l.id, h, planet)}");
    expect(host).toMatch(/const switchHouse = useCallback\(\(id: number, house: number, planet: GrahaCode \| null\) => \{\n    update\(\(ls\) => ls\.map\(\(l\) => \(l\.id === id && l\.what === "house" \? \{ \.\.\.l, house, planet, nonce: l\.nonce \+ 1 \} : l\)\)\);/);
    // one pushState per card opened (in push), none on a switch
    expect(host.match(/pushState/g)).toHaveLength(1);
    const card = readFileSync(join(import.meta.dirname, "../app/house-card.tsx"), "utf8");
    expect(card).toContain("key={`${view.kind}-${view.house}-${nonce}`}");
  });
});

function tableDegree(): string {
  const la = r01.chart.bodies.La;
  const total = Math.floor(la.lon * 3600 + 1e-7) - (la.sign - 1) * 30 * 3600;
  return `${Math.floor(total / 3600)}° ${String(Math.floor((total % 3600) / 60)).padStart(2, "0")}′`;
}
