// "More about <Planet>" in the house card (step 0.5.5, D-158, D-162, spec §7.4): for all 29 reference
// births, every D1 house and every planet in it, the opener's facts equal the chart data, re-derived here
// independently where it is simple: the Navamsa sign, the houses it rules (sign lords; none for Rahu and
// Ketu), the houses its graha drishti falls on with the planets there (D-012; none for Rahu and Ketu), who
// looks at it (inverted from the drishti), today's sign and houses from the Moon and the Lagna, and the (R)
// rules. "Its periods" for R01 (now / next / ran before / began before birth; dates on the birth clock,
// D-098), Sade Sati only for Saturn, the approved words in en.json, and the opener's markup.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { HouseCardBody, PlanetOpener } from "../app/house-card";
import { forgetChart, keepChart, KEEP_MS, recallChart } from "./chart-memory";
import { houseCardView } from "./house-card";
import { GRAHA_ORDER, listContext, type GrahaCode } from "./list-context";
import { openerPeriods, planetOpener } from "./planet-opener";

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
const births: Birth[] = JSON.parse(readFileSync(join(import.meta.dirname, "../../../tests/reference/births.json"), "utf8")).births;
const AS_OF = "2026-11-30T12:00:00Z";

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
const name = (c: GrahaCode) => en.chart.bodies[c];
const and = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const isNode = (g: GrahaCode) => g === "Ra" || g === "Ke";

const R01 = births.find((b) => b.id === "R01")!;
const r01 = responseOf(R01);
const r01ctx = listContext(r01, en);

describe("all 29 reference births, every D1 house, every planet (test 1)", () => {
  it("covers 29 births", () => expect(births).toHaveLength(29));

  it.each(births.map((b) => [b.id, b] as const))("%s", (_id, b) => {
    const res = responseOf(b);
    const ctx = listContext(res, en);
    const chart = res.chart;
    const lagna = chart.bodies.La.sign;
    const houseOfSign = (s: number) => ((s - lagna + 12) % 12) + 1;
    const item = (h: number) => `${ord(h)} house (${sign(chart.houses[h - 1]!.sign)})`;
    let planets = 0;
    for (let house = 1; house <= 12; house++) {
      const v = houseCardView("d1", house, ctx);
      for (const p of v.planets) {
        planets++;
        const g = p.code;
        const o = p.opener!;
        const bd = chart.bodies[g];
        expect(o.code).toBe(g);
        expect(bd.house).toBe(house);
        // Navamsa: the planet's D9 sign (D-162 b)
        expect(o.navamsa).toBe(sign(bd.navamsaSign));
        // Rules: every house whose sign's lord it is, in house order; none for Rahu / Ketu (D-012, D-104)
        const ruled = [...Array(12).keys()].map((i) => i + 1).filter((h) => SIGN_LORD[nth(lagna, h) - 1] === g);
        expect(ruled).toEqual(chart.houses.filter((h) => h.lord === g).map((h) => h.house));
        expect(o.rules).toBe(isNode(g) ? null : `Your ${and(ruled.map(item))}.`);
        // Looks at: its drishti from its own house, with the planets sitting there; none for Rahu / Ketu
        const looks = DRISHTI[g].map((n) => nth(house, n));
        expect([...looks].sort((a, c) => a - c)).toEqual([...chart.aspects[g].houses].sort((a, c) => a - c));
        if (isNode(g)) expect(o.looksAt).toBeNull();
        else {
          const parts = chart.aspects[g].houses.map((h) => {
            const there = GRAHA_ORDER.filter((x) => chart.bodies[x].house === h);
            return there.length ? `${item(h)} with ${and(there.map(name))}` : item(h);
          });
          const plain = parts.every((x) => !x.includes(" with "));
          const list = parts.length === 2 && plain ? and(parts) : `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}`;
          expect(o.looksAt).toBe(`Your ${parts.length === 1 ? parts[0] : list}.`);
        }
        // Looked at by: every graha whose drishti from its own house lands on this one, grouped by house
        const lookers = GRAHA_ORDER.filter((x) => x !== g && DRISHTI[x].some((n) => nth(chart.bodies[x].house, n) === house));
        const froms = [...new Set(lookers.map((x) => chart.bodies[x].house))];
        expect(o.lookedAtBy).toBe(
          lookers.length ? `${froms.map((h) => `${and(lookers.filter((x) => chart.bodies[x].house === h).map(name))} from your ${item(h)}`).join("; ")}.` : "No planet looks at it.",
        );
        // Today in the sky: the transit sign, counted from the Moon's and the Lagna's signs at birth
        const pos = res.transits.positions[g];
        const fromMoon = ((pos.sign - chart.bodies.Mo.sign + 12) % 12) + 1;
        expect(pos.houseFromMoon).toBe(fromMoon);
        expect(pos.houseFromLagna).toBe(houseOfSign(pos.sign));
        const retro = !isNode(g) && pos.retrograde === true;
        expect(o.sky.startsWith(`${sign(pos.sign)}${retro ? " (R)" : ""} · ${ord(fromMoon)} from the Moon · ${ord(houseOfSign(pos.sign))} from the Lagna`)).toBe(true);
        if (isNode(g)) expect(o.sky).not.toContain("(R)");
        expect(o.sky.includes("Never retrograde")).toBe(g === "Su" || g === "Mo");
        expect(o.sky.includes("next sign change") || o.sky.includes("no sign change in the next 10 years")).toBe(["Ju", "Sa", "Ra", "Ke"].includes(g));
        // Sade Sati: Saturn only
        expect(o.sadeSati !== null).toBe(g === "Sa");
        // Its periods: its Mahadasha line first, then its Antardasha in the current Mahadasha (or the none line)
        expect(o.periods).toHaveLength(2);
        expect(o.periods[0]).toMatch(new RegExp(`${name(g)} Mahadasha`));
        expect(o.periods[1]).toMatch(res.dashas.current.mahadasha ? new RegExp(`^(Now: )?${name(g)} Antardasha in the ${name(res.dashas.current.mahadasha.lord)} Mahadasha`) : /^No Mahadasha is running now/);
      }
    }
    // every graha sits in exactly one house
    expect(planets).toBe(9);
  });
});

describe("Its periods (test 2; R01 at 30 Nov 2026, dates on the clock at birth, D-098)", () => {
  it("Jupiter: its Mahadasha now, until 11 Oct 2027", () => {
    expect(openerPeriods("Ju", r01ctx)[0]).toBe("Now: Jupiter Mahadasha until 11 Oct 2027.");
  });
  it("Saturn: the next Mahadasha, from 11 Oct 2027, lasting 19 years", () => {
    expect(openerPeriods("Sa", r01ctx)).toEqual(["Next: Saturn Mahadasha from 11 Oct 2027, lasting 19 years.", "Saturn Antardasha in the Jupiter Mahadasha: 28 Nov 2013 – 10 Jun 2016."]);
  });
  it("Rahu: its Antardasha in the Jupiter Mahadasha, running now, from 17 May 2025; its Mahadasha ran 1993 – 2011", () => {
    expect(openerPeriods("Ra", r01ctx)).toEqual(["Rahu Mahadasha ran 1993 – 2011.", "Now: Rahu Antardasha in the Jupiter Mahadasha: 17 May 2025 – 11 Oct 2027."]);
  });
  it("Mars: the Mahadasha running at birth; a later Mahadasha is not \"Next\"", () => {
    expect(openerPeriods("Ma", r01ctx)[0]).toBe("Mars Mahadasha ran from before birth until 1993.");
    expect(openerPeriods("Me", r01ctx)[0]).toBe("Mercury Mahadasha from 11 Oct 2046, lasting 17 years.");
  });
  it("the same dates as the house card's \"When this house is active\" (R01 7th: next Saturn Mahadasha)", () => {
    expect(houseCardView("d1", 7, r01ctx).active!.next!.text).toBe("Saturn Mahadasha from 11 Oct 2027, lasting 19 years");
  });
});

describe("Sade Sati: Saturn only (test 3)", () => {
  it("R01: setting phase, until 23 Feb 2028, a button that opens the Sade Sati card on top (step 0.6.3.1)", () => {
    expect(planetOpener("Sa", r01ctx).sadeSati).toBe("Setting phase, until 23 Feb 2028");
    for (const g of GRAHA_ORDER.filter((x) => x !== "Sa")) expect(planetOpener(g, r01ctx).sadeSati).toBeNull();
    const html = renderToStaticMarkup(createElement(PlanetOpener, { opener: planetOpener("Sa", r01ctx), t: en, id: "o", open: true, onToggle: () => {}, onSadeSati: () => {} }));
    expect(html).toContain('<button type="button" class="house-card-link text-left">Setting phase, until 23 Feb 2028 <span aria-hidden="true">→</span></button>');
    const host = readFileSync(join(import.meta.dirname, "../app/card-host.tsx"), "utf8");
    // step 0.6.3.1 (spec §9.1): it opens the Sade Sati card of the period running now on top (no more
    // closing the stack and jumping to the section)
    expect(host).toContain("const index = result.transits.sadeSati.status.current?.index ?? result.transits.sadeSati.status.next?.index;");
    expect(host).toContain("if (index !== undefined) sadeSatiOnTop(index, el);");
    expect(host).not.toContain("goToSection");
  });
});

describe("R01 Saturn's opener, by hand (the review checklist)", () => {
  it("Navamsa Cancer; rules 6th Capricorn and 7th Aquarius; looks at 3rd, 8th, 12th; Sun and Mercury look at it", () => {
    const o = planetOpener("Sa", r01ctx);
    expect(o.navamsa).toBe("Cancer");
    expect(o.rules).toBe("Your 6th house (Capricorn) and 7th house (Aquarius).");
    expect(o.looksAt).toBe("Your 3rd house (Libra), 8th house (Pisces), and 12th house (Cancer) with Sun and Mercury.");
    expect(o.lookedAtBy).toBe("Sun and Mercury from your 12th house (Cancer).");
    expect(o.sky).toBe("Pisces (R) · 2nd from the Moon · 8th from the Lagna · next sign change 3 Jun 2027");
  });
  it("Rahu: no Rules and no Looks at lines", () => {
    const html = renderToStaticMarkup(createElement(PlanetOpener, { opener: planetOpener("Ra", r01ctx), t: en, id: "o", open: true, onToggle: () => {} }));
    expect([...html.matchAll(/data-fact="([\w-]+)"/g)].map((m) => m[1])).toEqual(["navamsa", "looked-at-by", "periods", "sky"]);
  });
  it("Sun: never retrograde", () => {
    expect(planetOpener("Su", r01ctx).sky).toBe("Scorpio · 10th from the Moon · 4th from the Lagna · Never retrograde");
  });
});

describe("the opener (spec §3.9): a row button, closed by default, facts in order", () => {
  it("closed: only the button; open: the facts as labelled lines", () => {
    const o = planetOpener("Sa", r01ctx);
    const closed = renderToStaticMarkup(createElement(PlanetOpener, { opener: o, t: en, id: "o", open: false, onToggle: () => {} }));
    expect(closed).toBe(
      '<div class="opener planet-opener mt-3"><button type="button" class="opener-button planet-opener-button" aria-expanded="false" aria-controls="o"><span class="planet-opener-label sub-heading">More about Saturn</span><svg aria-hidden="true" viewBox="0 0 16 16" class="list-chevron "><path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg></button></div>',
    );
    const open = renderToStaticMarkup(createElement(PlanetOpener, { opener: o, t: en, id: "o", open: true, onToggle: () => {} }));
    expect([...open.matchAll(/<dt class="opener-fact-label">([^<]+)<\/dt>/g)].map((m) => m[1])).toEqual(["Navamsa", "Rules", "Looks at", "Looked at by", "Its periods", "Today in the sky", "Sade Sati"]);
  });

  it("each planet of a house has its own opener; D9 cards have none", () => {
    const html = renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d1", 1, r01ctx), t: en, titleId: "h" }));
    expect([...html.matchAll(/>More about (\w+)</g)].map((m) => m[1])).toEqual(["Jupiter", "Venus"]);
    for (let h = 1; h <= 12; h++) expect(renderToStaticMarkup(createElement(HouseCardBody, { view: houseCardView("d9", h, r01ctx), t: en, titleId: "h" }))).not.toContain("More about");
  });

  it("no planet-level life areas in the opener (D-162 c)", () => {
    const keys = Object.keys(planetOpener("Sa", r01ctx));
    expect(keys).toEqual(["code", "label", "navamsa", "rules", "looksAt", "lookedAtBy", "periods", "sky", "sadeSati"]);
  });

  it("the CSS: 12 px 600 uppercase muted labels over 14/22 lines, a 2 px guide line, the shared sub-heading underline", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
    expect(/\n\.opener-fact-label \{([^}]*)\}/.exec(css)![1]).toMatch(/font-size: 12px;[\s\S]*font-weight: 600;[\s\S]*text-transform: uppercase;[\s\S]*color: var\(--muted\);/);
    expect(/\n\.opener-fact-value \{([^}]*)\}/.exec(css)![1]).toMatch(/font-size: 14px;\n  line-height: 22px;/);
    expect(/\n\.planet-opener-body \{([^}]*)\}/.exec(css)![1]).toContain("border-left: 2px solid var(--line);");
    expect(/\n\.planet-opener-label \{([^}]*)\}/.exec(css)![1]).toMatch(/color: var\(--accent-text\);\n  font-weight: 600;/);
    expect(/\n\.planet-opener-button \{([^}]*)\}/.exec(css)![1]).toContain("min-height: 44px;");
  });
});

describe("the approved words (en.json)", () => {
  it("opener and card lines exactly", () => {
    const o = en.houseCard.opener;
    expect(o.labels).toEqual({ navamsa: "Navamsa", rules: "Rules", looksAt: "Looks at", lookedAtBy: "Looked at by", periods: "Its periods", sky: "Today in the sky", sadeSati: "Sade Sati" });
    expect(en.houseCard.planets.more).toBe("More about {planet}");
    expect(o.lookedAtByNone).toBe("No planet looks at it.");
    expect(en.houseCard.sign.lordHere).toBe("Its lord {planet} sits right here, in your {house} house.");
    expect(en.houseCard.sign.lagna).toBe("Your Lagna: {degree} {sign} · {nakshatra}, pada {pada}.");
    expect(en.houseCard.planets.combust).toBe("Combust: close to the Sun");
    expect(en.houseCard.planets).not.toHaveProperty("link");
  });
});

describe("the chart result kept in this tab's memory (lib/chart-memory.ts, kept for /chart in 0.5.5)", () => {
  it("same birth within 30 minutes only", () => {
    forgetChart();
    const birth = { date: "1992-08-14" } as unknown as Parameters<typeof keepChart>[1];
    keepChart("sample", birth, r01, 1000);
    expect(recallChart("sample", birth, 1000 + KEEP_MS)).toBe(r01);
    expect(recallChart("sample", birth, 1001 + KEEP_MS)).toBeNull();
    expect(recallChart("profile:x", birth, 2000)).toBeNull();
    expect(recallChart("sample", { date: "1992-08-15" } as unknown as typeof birth, 2000)).toBeNull();
    forgetChart();
    expect(recallChart("sample", birth, 2000)).toBeNull();
  });
});
