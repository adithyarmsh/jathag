// "All sign changes, next 10 years" made short (step 0.5.2.2, D-148 item 5): one planet at a time
// (Saturn · Jupiter · Rahu/Ketu) and one line per sign, the back-and-forth crossings merged into it.
// Only the presentation changes: for R01 (a made-up reference birth) every date of the 0.5.2.1 list is
// still there and none is added; the wording follows D-099 (Rahu/Ketu always "enters").
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { TransitList } from "../app/transit-list";
import { fakeResponse } from "./list-fixtures";
import { listContext } from "./list-context";
import { SIGN_CHANGE_CHOICES, signChangeGroups, signChangeLines } from "./transit-view";

const R01 = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: "2026-11-28T12:00:00Z" },
);
const ctx = listContext(R01, en);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
/** The lines keep each date together with non-breaking spaces; compare them as plain text. */
const plain = (s: string) => s.replace(/\u00a0/g, " ");

describe("R01: the same dates as the 0.5.2.1 list (none lost, none added)", () => {
  // Today's list = signChangeGroups (the flat list 0.5.2.1 drew, still used by the reference tests).
  const before = signChangeGroups(ctx).flatMap((g) => g.rows.map((r) => `${g.planet} ${r.date}`)).sort();
  const after = SIGN_CHANGE_CHOICES.flatMap((c) => signChangeLines(ctx, c).flatMap((l) => l.events.map((e) => `${e.planet} ${e.date}`))).sort();

  it("every planet's dates, exactly", () => {
    expect(before.length).toBeGreaterThan(8);
    expect(after).toEqual(before);
  });

  it("each date appears in the line's words, in date order", () => {
    for (const c of SIGN_CHANGE_CHOICES)
      for (const l of signChangeLines(ctx, c)) {
        for (const e of l.events) {
          expect(plain(l.text)).toContain(e.date);
          expect(l.text).toContain(e.date.replace(/ /g, "\u00a0")); // never split across two lines
        }
        const times = l.events.map((e) => Date.parse(e.utc));
        expect(times).toEqual([...times].sort((a, b) => a - b));
      }
  });

  it("fewer lines than before: Saturn and Jupiter one per sign, Rahu and Ketu together", () => {
    const flat = signChangeGroups(ctx);
    expect(signChangeLines(ctx, "nodes")).toHaveLength(flat[2]!.rows.length);
    expect(flat[2]!.rows.length).toBe(flat[3]!.rows.length);
    for (const c of ["Sa", "Ju"] as const) {
      const lines = signChangeLines(ctx, c);
      const entered = R01.transits.signChanges[c].filter((x) => x.kind === "enters").length;
      expect(lines.length).toBeLessThanOrEqual(R01.transits.signChanges[c].length);
      expect(lines.length).toBeGreaterThanOrEqual(entered);
    }
  });

  it("Rahu/Ketu: one line per change, always 'into' (D-099), e.g. 'Rahu into Capricorn, Ketu into Cancer: <date>'", () => {
    for (const l of signChangeLines(ctx, "nodes")) {
      expect(plain(l.text)).toMatch(/^Rahu into [A-Z][a-z]+, Ketu into [A-Z][a-z]+: \d{1,2} [A-Z][a-z]{2} \d{4}$/);
      expect(l.events.map((e) => e.planet)).toEqual(["Ra", "Ke"]);
    }
  });
});

describe("merging the back-and-forth crossings of a sign", () => {
  const base = { birthUtc: "1992-08-14T01:15:00Z", asOf: "2026-11-22T06:00:00.000Z", cycleStart: "1985-01-01T00:00:00Z" };
  const withSaturn = (list: { utc: string; fromSign: number; toSign: number; kind: "enters" | "moves-back" | "enters-again" }[]) => {
    const res = fakeResponse(base);
    res.transits.signChanges.Sa = list.map((c) => ({ planet: "Sa" as const, ...c })) as typeof res.transits.signChanges.Sa;
    return listContext(res, en);
  };

  it("enters · moves back · enters for good, then a sign entered once", () => {
    const c = withSaturn([
      { utc: "2027-06-03T00:00:00Z", fromSign: 12, toSign: 1, kind: "enters" },
      { utc: "2027-10-20T00:00:00Z", fromSign: 1, toSign: 12, kind: "moves-back" },
      { utc: "2028-02-23T00:00:00Z", fromSign: 12, toSign: 1, kind: "enters-again" },
      { utc: "2029-08-09T00:00:00Z", fromSign: 1, toSign: 2, kind: "enters" },
    ]);
    expect(signChangeLines(c, "Sa").map((l) => plain(l.text))).toEqual([
      "Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028",
      "Taurus: enters 9 Aug 2029",
    ]);
  });

  it("the last crossing of the window is never called 'for good' (nothing after it shows that)", () => {
    const c = withSaturn([
      { utc: "2027-06-03T00:00:00Z", fromSign: 12, toSign: 1, kind: "enters" },
      { utc: "2027-10-20T00:00:00Z", fromSign: 1, toSign: 12, kind: "moves-back" },
      { utc: "2028-02-23T00:00:00Z", fromSign: 12, toSign: 1, kind: "enters-again" },
    ]);
    expect(signChangeLines(c, "Sa").map((l) => plain(l.text))).toEqual(["Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters again 23 Feb 2028"]);
  });

  it("a list that starts with a move back is headed by the sign it moved back out of", () => {
    const c = withSaturn([
      { utc: "2026-10-20T00:00:00Z", fromSign: 1, toSign: 12, kind: "moves-back" },
      { utc: "2027-02-23T00:00:00Z", fromSign: 12, toSign: 1, kind: "enters-again" },
      { utc: "2029-08-09T00:00:00Z", fromSign: 1, toSign: 2, kind: "enters" },
    ]);
    expect(signChangeLines(c, "Sa").map((l) => plain(l.text))).toEqual(["Aries: moves back 20 Oct 2026 · enters for good 23 Feb 2027", "Taurus: enters 9 Aug 2029"]);
  });

  it("no change in the window: the existing 'none' line", () => {
    const res = fakeResponse(base);
    res.transits.signChanges.Ju = [];
    const html = renderToStaticMarkup(createElement(TransitList, { ctx: listContext(res, en), initialAllOpen: true, initialChoice: "Ju" }));
    expect(text(html)).toContain(en.lists.transits.noSignChanges);
  });
});

describe("the opener: one joined switch, one planet at a time", () => {
  const open = (choice: "Sa" | "Ju" | "nodes") => renderToStaticMarkup(createElement(TransitList, { ctx, initialAllOpen: true, initialChoice: choice }));

  it("Saturn · Jupiter · Rahu/Ketu as a radiogroup in the chart switches' style; Saturn first by default", () => {
    const html = renderToStaticMarkup(createElement(TransitList, { ctx, initialAllOpen: true }));
    expect(html).toMatch(/<div role="radiogroup" aria-label="Planet" class="toggle chart-switch mt-3">/);
    expect([...html.matchAll(/role="radio" aria-checked="(true|false)"[^>]*>([^<]+)</g)].map((m) => `${m[2]}:${m[1]}`)).toEqual(["Saturn:true", "Jupiter:false", "Rahu/Ketu:false"]);
  });

  it("only the chosen planet's lines are drawn", () => {
    for (const c of SIGN_CHANGE_CHOICES) {
      const html = open(c);
      const items = [...html.matchAll(/<ol aria-label="[^"]*" class="airy-list sign-lines[^"]*">([\s\S]*?)<\/ol>/g)];
      expect(items).toHaveLength(1);
      const shown = [...items[0]![1]!.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]!.replace(/&#x27;/g, "'"));
      expect(shown).toEqual(signChangeLines(ctx, c).map((l) => l.text));
    }
  });

  it("closed: nothing drawn; the 'Next sign changes' card stays as it was (three rows)", () => {
    const html = renderToStaticMarkup(createElement(TransitList, { ctx }));
    expect(html).not.toContain('role="radiogroup"');
    expect(html).not.toContain("sign-lines");
    expect([...html.matchAll(/<li class="dated-row">/g)]).toHaveLength(3);
  });
});
