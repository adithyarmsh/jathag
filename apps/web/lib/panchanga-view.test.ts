// The Panchanga section's view (steps 0.9.2 + 0.9.3, D-201, D-202, spec §6.11): every name list, the
// line patterns, the karana half rule, the before-sunrise and no-sunrise lines, the sunrise line and
// state F, on hand-made responses. All 29 reference births: tests/reference/web-panchanga.test.ts.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { PanchangaSection } from "../app/panchanga-section";
import { listContext } from "./list-context";
import { calendarWeekday, karanaLine, panchangaView, tithiLine, tithiValue, varaExtra, type Panchanga } from "./panchanga-view";
import { SECTIONS } from "./contents";
import type { ChartResponse } from "@jathag/api";

const w = en.chartPage.panchanga;

const TITHI_NAMES = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi"];
const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th", "13th", "14th", "15th", "16th", "17th", "18th", "19th", "20th", "21st", "22nd", "23rd", "24th", "25th", "26th", "27th"];
const YOGAS = ["Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma", "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti"];
const KARANAS = ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti", "Shakuni", "Chatushpada", "Naga", "Kimstughna"];
const DAYS = [
  ["Sunday", "Ravivara, the day of the Sun"],
  ["Monday", "Somavara, the day of the Moon"],
  ["Tuesday", "Mangalavara, the day of Mars"],
  ["Wednesday", "Budhavara, the day of Mercury"],
  ["Thursday", "Guruvara, the day of Jupiter"],
  ["Friday", "Shukravara, the day of Venus"],
  ["Saturday", "Shanivara, the day of Saturn"],
];

/** R01-like (Krishna Pratipada, Friday, Dhanishta pada 4 in Aquarius, Shobhana, Kaulava), sunrise 5:56 AM IST. */
function response(over: Partial<Panchanga> = {}, panchangaNull = false): Pick<ChartResponse, "panchanga" | "chart" | "utc" | "clock"> {
  const p: Panchanga = {
    tithi: 16,
    paksha: 2,
    tithiLeftPercent: 44.04,
    nakshatra: 23,
    nakshatraLeftPercent: 16.53,
    yoga: 5,
    karana: 3,
    weekday: 6,
    weekdayFrom: "sunrise",
    sunrise: "1992-08-14T00:26:40Z",
    horaLord: "Ve",
    ...over,
  };
  return {
    panchanga: panchangaNull ? null : p,
    utc: "1992-08-14T01:15:00Z",
    clock: { source: "timeZone", id: null, chosen: false, utcOffsetSeconds: 19800, timeZone: "Asia/Kolkata", tzdataVersion: null },
    chart: { bodies: { Mo: { sign: 11, pada: 4, nakshatra: 23 } } } as unknown as ChartResponse["chart"],
  };
}

describe("name lists exactly as spec §6.11", () => {
  it("tithis, pakshas, weekdays, yogas, karanas, ordinals", () => {
    expect(w.tithiNames).toEqual(TITHI_NAMES);
    expect(w.pakshas).toEqual(["Shukla", "Krishna"]);
    expect([w.purnima, w.amavasya]).toEqual(["Purnima", "Amavasya"]);
    expect(w.weekdays).toEqual(DAYS.map((d) => d[0]));
    expect(w.yogas).toEqual(YOGAS);
    expect(w.karanas).toEqual(KARANAS);
    expect(w.ordinals).toEqual(ORD);
  });
});

describe("tithi", () => {
  it.each(Array.from({ length: 30 }, (_, i) => i + 1))("tithi %i", (n) => {
    if (n === 15) {
      expect(tithiValue(n, w)).toBe("Purnima");
      expect(tithiLine(n, w)).toBe("Full Moon, the last day of the waxing half");
    } else if (n === 30) {
      expect(tithiValue(n, w)).toBe("Amavasya");
      expect(tithiLine(n, w)).toBe("New Moon, the last day of the waning half");
    } else if (n < 15) {
      expect(tithiValue(n, w)).toBe(`Shukla ${TITHI_NAMES[n - 1]}`);
      expect(tithiLine(n, w)).toBe(`${ORD[n - 1]} day of the waxing Moon`);
    } else {
      expect(tithiValue(n, w)).toBe(`Krishna ${TITHI_NAMES[n - 16]}`);
      expect(tithiLine(n, w)).toBe(`${ORD[n - 16]} day of the waning Moon`);
    }
  });
  it("refuses values outside 1–30", () => {
    expect(() => tithiValue(0, w)).toThrow();
    expect(() => tithiValue(31, w)).toThrow();
  });
});

describe("vara", () => {
  it.each(DAYS.map((d, i) => [i + 1, d[0]!, d[1]!] as const))("weekday %i = %s", (n, name, line) => {
    const v = panchangaView(response({ weekday: n }), en, ["", "1992-08-16", "1992-08-17", "1992-08-18", "1992-08-19", "1992-08-20", "1992-08-14", "1992-08-15"][n]);
    if (v.kind !== "tiles") throw new Error();
    const vara = v.tiles[1]!;
    expect([vara.label, vara.value, vara.line, vara.extra]).toEqual(["Vara", name, line, null]);
  });
  it("calendar weekdays, also before 1900 and around leap days", () => {
    expect(calendarWeekday("1992-08-14")).toBe(6); // Friday
    expect(calendarWeekday("2000-02-29")).toBe(3); // Tuesday
    expect(calendarWeekday("1800-01-01")).toBe(4); // Wednesday
    expect(calendarWeekday("0099-12-31")).toBe(5); // Thursday (two-digit year kept, no 1900 shift)
  });
  it("born before sunrise: the calendar day differs from the Vedic weekday", () => {
    expect(varaExtra({ weekday: 5, weekdayFrom: "sunrise" }, "1992-08-14", w)).toBe("Born before sunrise on Friday, so it still counts as Thursday.");
    const v = panchangaView(response({ weekday: 5 }), en, "1992-08-14");
    if (v.kind !== "tiles") throw new Error();
    expect(v.tiles[1]!.extra).toBe("Born before sunrise on Friday, so it still counts as Thursday.");
    expect(v.tiles[1]!.spoken).toBe("Vara: Thursday, Guruvara, the day of Jupiter. Born before sunrise on Friday, so it still counts as Thursday.");
  });
  it("born after sunrise: no extra line", () => {
    expect(varaExtra({ weekday: 6, weekdayFrom: "sunrise" }, "1992-08-14", w)).toBeNull();
  });
  it("no sunrise: the calendarDay line, and no sunrise line under the tiles", () => {
    const v = panchangaView(response({ weekdayFrom: "calendarDay", sunrise: null, horaLord: null }), en, "1992-08-14");
    if (v.kind !== "tiles") throw new Error();
    expect(v.tiles[1]!.extra).toBe("Counted by the calendar date: the Sun did not rise here that day.");
    expect(v.sunrise).toBeNull();
  });
  it("uses the response's own date on the clock at birth when no entered date is passed", () => {
    const v = panchangaView(response({ weekday: 5 }), en);
    if (v.kind !== "tiles") throw new Error();
    expect(v.tiles[1]!.extra).toBe("Born before sunrise on Friday, so it still counts as Thursday.");
  });
});

describe("yoga and karana", () => {
  it.each(YOGAS.map((n, i) => [i + 1, n] as const))("yoga %i = %s", (n, name) => {
    const v = panchangaView(response({ yoga: n }), en);
    if (v.kind !== "tiles") throw new Error();
    expect([v.tiles[3]!.value, v.tiles[3]!.line]).toEqual([name, `${ORD[n - 1]} of the 27 yogas`]);
  });
  it.each(KARANAS.map((n, i) => [i + 1, n] as const))("karana %i = %s", (n, name) => {
    const v = panchangaView(response({ karana: n }), en);
    if (v.kind !== "tiles") throw new Error();
    expect(v.tiles[4]!.value).toBe(name);
  });
  it("first half while more than half the tithi is left; exactly 50 is the second half", () => {
    expect(karanaLine(50.01, "Krishna Pratipada", w)).toBe("First half of Krishna Pratipada");
    expect(karanaLine(50, "Krishna Pratipada", w)).toBe("Second half of Krishna Pratipada");
    expect(karanaLine(44.04, "Krishna Pratipada", w)).toBe("Second half of Krishna Pratipada");
    expect(karanaLine(100, "Purnima", w)).toBe("First half of Purnima");
  });
});

describe("the whole view (R01-like)", () => {
  it("five tiles, sunrise line on the clock at birth, 12-hour time", () => {
    const v = panchangaView(response(), en, "1992-08-14");
    if (v.kind !== "tiles") throw new Error();
    expect(v.tiles.map((x) => [x.label, x.value, x.line, x.extra])).toEqual([
      ["Tithi", "Krishna Pratipada", "1st day of the waning Moon", null],
      ["Vara", "Friday", "Shukravara, the day of Venus", null],
      ["Nakshatra", "Dhanishta", "Pada 4, in Aquarius: your birth star", null],
      ["Yoga", "Shobhana", "5th of the 27 yogas", null],
      ["Karana", "Kaulava", "Second half of Krishna Pratipada", null],
    ]);
    expect(v.tiles[0]!.spoken).toBe("Tithi: Krishna Pratipada, 1st day of the waning Moon");
    expect(v.tiles.map((x) => x.info.label)).toEqual(["What is a tithi?", "What is the vara?", "What is the nakshatra?", "What is the yoga?", "What is the karana?"]);
    expect(v.tiles[4]!.info.more).toBeUndefined();
    expect(v.sunrise).toBe("The day is counted from sunrise: 5:56 AM on 14 Aug 1992 (clock at birth, UTC+5:30).");
  });
  it("never shows the hora lord or a % left value", () => {
    const v = panchangaView(response(), en);
    const text = JSON.stringify(v);
    expect(text).not.toMatch(/Venus Hora|hora|44\.04|16\.53|%/i);
  });
  it("panchanga null → state F", () => {
    expect(panchangaView(response({}, true), en)).toEqual({
      kind: "missing",
      text: "Not available for this birth: it falls before the first sunrise our data covers, on 1 Jan 1800. The rest of the chart is complete.",
    });
  });
});

describe("the section", () => {
  const render = (r: ReturnType<typeof response>) => {
    const ctx = listContext({ ...r, dashas: {} } as unknown as ChartResponse, en);
    return renderToStaticMarkup(createElement(PanchangaSection, { ctx, birthDate: "1992-08-14" }));
  };
  it("heading, id, one-liner, five tiles with an \"i\" each, sunrise line", () => {
    const html = render(response());
    expect(html).toContain('id="panchanga"');
    expect(html).toContain('id="panchanga-title"');
    expect(html).toContain("Your birth day in the Hindu calendar");
    expect(html).toContain('class="panchanga-intro"');
    expect([...html.matchAll(/class="panchanga-tile"/g)]).toHaveLength(5);
    expect([...html.matchAll(/aria-label="What is (a|the) [a-z]+\?"/g)]).toHaveLength(5);
    expect(html).toContain('data-panchanga="sunrise"');
    expect(html).not.toContain('data-panchanga="missing"');
  });
  it("state F: heading and one-liner stay, a notice instead of the tiles", () => {
    const html = render(response({}, true));
    expect(html).toContain("Your birth day in the Hindu calendar");
    expect(html).toContain('class="panchanga-intro"');
    expect(html).toContain('class="notice');
    expect(html).toContain('data-panchanga="missing"');
    expect(html).not.toContain("panchanga-tile");
    expect(html).not.toContain('data-panchanga="sunrise"');
  });
  it("sits between Life areas and Sade Sati in the contents", () => {
    expect(SECTIONS.indexOf("panchanga")).toBe(SECTIONS.indexOf("life-areas") + 1);
    expect(SECTIONS.indexOf("sade-sati")).toBe(SECTIONS.indexOf("panchanga") + 1);
    expect(en.chartPage.contents.items.panchanga).toBe("Panchanga");
  });
});

describe("words", () => {
  it("no banned words in the Panchanga group", () => {
    const all = JSON.stringify(w).toLowerCase();
    for (const banned of ["auspicious", "inauspicious", "lucky", "unlucky", "bad", "malefic", "dosha"]) {
      expect(all, banned).not.toMatch(new RegExp(`\\b${banned}\\b`));
    }
  });
});
