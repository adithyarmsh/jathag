// Typed date and time (step 0.9.7a2.1, D-299 item 8, D-305 item 4, FR-IN-11). The rules of the boxes, and
// the acceptance test of D-305 4f: for all 29 reference births, the values typed into the new boxes (with
// and without leading zeros, the month as a number or by name) give byte-identical chart requests to the
// old dropdown values, and a chart saved from the old dropdowns reopens in the boxes and saves the same bytes.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PlaceSuggestion } from "@jathag/api";
import en from "../messages/en.json";
import { birthFromForm, EMPTY_FORM, formFromBirth, requestFromForm, type FormValues } from "./form-values";
import {
  boxesFromValues, boxText, canonical, dateRangeBad, dateRangeCheck, dayFull, digitsOnly, hourFull12, matchMonth, monthFromText,
  monthLabel, monthOnLeave, pastedDate, PREVIOUS, timeRangeBad, timeRangeCheck, twoDigitsFull, valuesFromBoxes, yearFull,
  hourFrom24, hourFull24, hourTo24, type BoxTexts,
} from "./typed-entry";
import type { TimeFormat } from "./time-format";
import { detailsLine } from "./chart-page";
import { encodeShareCode } from "./share-link";

const full = en.form.date.months;
const short = en.form.date.monthsShort;
const two = (n: number) => String(n).padStart(2, "0");

interface Birth {
  id: string;
  date: string;
  time: string;
  iana: string | null;
  place: string;
  lat: number;
  lng: number;
}
const births: Birth[] = JSON.parse(readFileSync(join(import.meta.dirname, "../../../tests/reference/births.json"), "utf8")).births;

/** Types `chars` one at a time into a box with the given "full" rule: the text and whether focus moved on. */
function typeInto(chars: string, max: number, isFull?: (t: string) => boolean) {
  let text = "";
  for (const c of chars) {
    const next = digitsOnly(text + c, max);
    const added = next.length > text.length;
    text = next;
    if (added && isFull?.(text)) return { text, movedOn: true };
  }
  return { text, movedOn: false };
}

/** The month as the box ends up after typing `typed` (and leaving it). */
function monthTyped(typed: string): string {
  const m = matchMonth(typed, full, short);
  if (m.kind === "chosen") return monthLabel(m.month, short);
  const left = monthOnLeave(typed, full, short);
  return left ? monthLabel(left, short) : typed;
}

describe("moving on when a box is full (D-305 4d)", () => {
  it("Day: after two digits or a first digit of 4–9; 0–3 wait", () => {
    for (const d of "456789") expect(typeInto(d, 2, dayFull)).toEqual({ text: d, movedOn: true });
    for (const d of "0123") expect(typeInto(d, 2, dayFull)).toEqual({ text: d, movedOn: false });
    expect(typeInto("14", 2, dayFull)).toEqual({ text: "14", movedOn: true });
    expect(typeInto("07", 2, dayFull)).toEqual({ text: "07", movedOn: true });
  });
  it("Year: after four digits", () => {
    expect(typeInto("199", 4, yearFull).movedOn).toBe(false);
    expect(typeInto("1992", 4, yearFull)).toEqual({ text: "1992", movedOn: true });
  });
  it('Hour (12-hour): after "2"–"9" or two digits; "1" and "0" wait', () => {
    for (const d of "23456789") expect(typeInto(d, 2, hourFull12).movedOn).toBe(true);
    expect(typeInto("1", 2, hourFull12).movedOn).toBe(false);
    expect(typeInto("0", 2, hourFull12).movedOn).toBe(false);
    expect(typeInto("12", 2, hourFull12)).toEqual({ text: "12", movedOn: true });
    expect(typeInto("06", 2, hourFull12)).toEqual({ text: "06", movedOn: true });
  });
  it("Minute and seconds: after two digits only", () => {
    expect(typeInto("5", 2, twoDigitsFull).movedOn).toBe(false);
    expect(typeInto("45", 2, twoDigitsFull)).toEqual({ text: "45", movedOn: true });
  });
  it("letters and signs are dropped; never more digits than the box takes", () => {
    expect(digitsOnly("1a9-9.2x", 4)).toBe("1992");
    expect(digitsOnly("123", 2)).toBe("12");
  });
  it("Backspace in an empty box goes back one box; Day is the first", () => {
    expect(PREVIOUS).toEqual({ month: "day", year: "month", hour: "year", minute: "hour", second: "minute" });
  });
  it("Minute never moves into AM | PM: its next box is only Seconds (birth-form.tsx)", () => {
    const form = readFileSync(join(import.meta.dirname, "../app/birth-form.tsx"), "utf8");
    expect(form).toContain("nextId={secondsOn ? ids.second : undefined}");
  });
});

describe("the Month box (D-299 item 8)", () => {
  it('"8" and "08" pick August', () => {
    expect(matchMonth("8", full, short)).toEqual({ kind: "chosen", month: 8 });
    expect(matchMonth("08", full, short)).toEqual({ kind: "chosen", month: 8 });
  });
  it('"J" → Jan, Jun, Jul with the J bold; "Ju" → Jun, Jul', () => {
    const j = matchMonth("J", full, short);
    expect(j.kind).toBe("options");
    if (j.kind !== "options") return;
    expect(j.options.map((o) => o.short)).toEqual(["Jan", "Jun", "Jul"]);
    expect(j.options.every((o) => o.bold === 1)).toBe(true);
    const ju = matchMonth("ju", full, short);
    expect(ju.kind === "options" && ju.options.map((o) => [o.number, o.short, o.bold])).toEqual([["06", "Jun", 2], ["07", "Jul", 2]]);
  });
  it('"Sep" and "sept" pick September; every short name picks its month', () => {
    expect(matchMonth("Sep", full, short)).toEqual({ kind: "chosen", month: 9 });
    expect(matchMonth("sept", full, short)).toEqual({ kind: "chosen", month: 9 });
    short.forEach((s, i) => expect(matchMonth(s, full, short)).toEqual({ kind: "chosen", month: i + 1 }));
  });
  it('"1" waits (Jan, Oct, Nov, Dec) and is January when the box is left; "10"–"12" pick', () => {
    const one = matchMonth("1", full, short);
    expect(one.kind === "options" && one.options.map((o) => o.month)).toEqual([1, 10, 11, 12]);
    expect(monthOnLeave("1", full, short)).toBe(1);
    expect(matchMonth("10", full, short)).toEqual({ kind: "chosen", month: 10 });
    expect(matchMonth("12", full, short)).toEqual({ kind: "chosen", month: 12 });
  });
  it('"13" and "00" match nothing; "0" waits and is no month when left', () => {
    expect(matchMonth("13", full, short)).toEqual({ kind: "none" });
    expect(matchMonth("00", full, short)).toEqual({ kind: "none" });
    expect(matchMonth("0", full, short).kind).toBe("options");
    expect(monthOnLeave("0", full, short)).toBeNull();
    expect(monthOnLeave("13", full, short)).toBeNull();
    expect(monthOnLeave("J", full, short)).toBeNull();
  });
  it('empty: the full list "01 Jan" … "12 Dec"; a chosen month shows "08 · Aug"', () => {
    const all = matchMonth("", full, short);
    expect(all.kind === "all" && all.options.map((o) => `${o.number} ${o.short}`)).toEqual(short.map((s, i) => `${two(i + 1)} ${s}`));
    expect(monthLabel(8, short)).toBe("08 · Aug");
    expect(monthFromText("08 · Aug", short)).toBe(8);
    expect(monthFromText("08", short)).toBeNull();
  });
});

describe("pasting a date into Day (D-305 4b)", () => {
  it('"14/08/1992", "14-08-1992" and "14.08.1992" fill all three', () => {
    for (const p of ["14/08/1992", "14-08-1992", "14.08.1992", " 4/8/1992 "]) {
      expect(pastedDate(p)).toEqual(p.trim() === "4/8/1992" ? { day: "4", month: "8", year: "1992" } : { day: "14", month: "08", year: "1992" });
    }
  });
  it('anything else is plain typing: "1992-08-14", mixed signs, two-digit years', () => {
    for (const p of ["1992-08-14", "14/08-1992", "14/08/92", "14 08 1992", "Aug 14 1992", "14/08/1992 06:45"]) expect(pastedDate(p)).toBeNull();
    // …which the Day box keeps as digits, two at most: checked as usual, never split into the other boxes.
    expect(digitsOnly("1992-08-14", 2)).toBe("19");
  });
});

describe("range errors (D-305 4c): only once the box is left or on See my chart, never while typing", () => {
  const w = {
    dayRange: en.missing.dayRange, monthChoose: en.missing.monthChoose, hourRange12: en.missing.hourRange12,
    hourRange24: en.missing.hourRange24, minuteRange: en.missing.minuteRange, secondRange: en.missing.dmsSeconds,
  };
  it("the approved words", () => {
    expect([w.dayRange, w.monthChoose, w.hourRange12, w.minuteRange]).toEqual([
      "Day goes from 1 to 31.", "Please choose a month from the list, or type 1 to 12.", "Hour goes from 1 to 12.", "Minutes go from 0 to 59.",
    ]);
    expect({ ...en.form.date, months: undefined, monthsShort: undefined }).toMatchObject({ dayPlaceholder: "DD", monthPlaceholder: "MM", yearPlaceholder: "YYYY" });
    // "SS" approved by the founder at the PR #78 review (2026-12-14).
    expect([en.form.time.hourPlaceholder, en.form.time.minutePlaceholder, en.form.time.secondPlaceholder]).toEqual(["HH", "MM", "SS"]);
  });
  it("Day 0 or 32: the message waits until the box may show it", () => {
    for (const day of ["0", "00", "32", "39"]) {
      expect(dateRangeBad({ day, monthBad: false })).toBe(true);
      expect(dateRangeCheck({ day, monthBad: false }, () => false, w)).toBeNull();
      expect(dateRangeCheck({ day, monthBad: false }, () => true, w)).toEqual({ message: w.dayRange, parts: ["day"], immediate: false });
    }
    for (const day of ["", "1", "01", "31"]) expect(dateRangeBad({ day, monthBad: false })).toBe(false);
  });
  it("a month that is not one: its own message; Day first when both are wrong", () => {
    expect(dateRangeCheck({ day: "5", monthBad: true }, () => true, w)?.message).toBe(w.monthChoose);
    expect(dateRangeCheck({ day: "40", monthBad: true }, () => true, w)?.parts).toEqual(["day"]);
    expect(dateRangeCheck({ day: "40", monthBad: true }, (b) => b === "month", w)?.parts).toEqual(["month"]);
  });
  it("Hour 0 or 13, Minute 60, Seconds 75 (only when seconds are added)", () => {
    expect(timeRangeCheck({ hour: "0", minute: "", second: null }, () => true, w)?.message).toBe(w.hourRange12);
    expect(timeRangeCheck({ hour: "13", minute: "", second: null }, () => true, w)?.message).toBe(w.hourRange12);
    expect(timeRangeCheck({ hour: "6", minute: "60", second: null }, () => true, w)?.message).toBe(w.minuteRange);
    expect(timeRangeCheck({ hour: "6", minute: "45", second: "75" }, () => true, w)).toEqual({ message: w.secondRange, parts: ["second"], immediate: false });
    expect(timeRangeBad({ hour: "6", minute: "45", second: null })).toBe(false);
    expect(timeRangeCheck({ hour: "13", minute: "60", second: "75" }, () => false, w)).toBeNull();
  });
});

describe("boxes ↔ form values", () => {
  it('"08" → "8", "00" → "0"; back as "08"', () => {
    expect([canonical("08"), canonical("00"), canonical("45"), canonical("")]).toEqual(["8", "0", "45", ""]);
    expect([boxText("8"), boxText("0"), boxText("45"), boxText(""), boxText("1992")]).toEqual(["08", "00", "45", "", "1992"]);
  });
  it("seconds left empty count as 00, the old dropdown's default", () => {
    expect(valuesFromBoxes({ day: "", month: "", year: "", hour: "", minute: "", second: "" }, short).second).toBe("0");
  });
});

// ---- D-305 4f: byte-identical requests and saved charts ----

/** The values the old dropdowns gave for a birth (24-hour "HH:MM[:SS]" → Hour 1–12, AM/PM). */
function oldValues(b: Birth, place: PlaceSuggestion | null): FormValues {
  const [y, m, d] = b.date.split("-");
  const [h, min, sec] = b.time.split(":").map(Number);
  const v: FormValues = {
    ...EMPTY_FORM,
    name: "Test",
    day: String(Number(d)),
    month: String(Number(m)),
    year: y!,
    hour: String(h! % 12 === 0 ? 12 : h! % 12),
    minute: String(min),
    period: h! < 12 ? "am" : "pm",
    secondsOn: sec !== undefined,
    second: sec !== undefined ? String(sec) : "0",
  };
  if (place) v.place = place;
  else Object.assign(v, { manualOn: true, coordFormat: "dd", lat: String(b.lat), lng: String(b.lng) });
  return v;
}

const placeOf = (b: Birth): PlaceSuggestion =>
  ({
    label: b.place, geonameId: 1000 + Number(b.id.slice(1)), lat: b.lat, lng: b.lng, timeZone: b.iana ?? "Asia/Kolkata",
    countryCode: "IN", admin1Code: "00", admin2Code: "", featureCode: "PPL",
  }) as PlaceSuggestion;

/** The boxes as a visitor types them: `zeros` = with leading zeros; `month` = how the month is typed. */
function typedBoxes(old: FormValues, zeros: boolean, month: "number" | "name"): BoxTexts {
  const t = (v: string) => (zeros ? two(Number(v)) : v);
  return {
    day: t(old.day),
    month: monthTyped(month === "name" ? short[Number(old.month) - 1]! : t(old.month)),
    year: old.year,
    hour: t(old.hour),
    minute: t(old.minute),
    second: old.secondsOn ? t(old.second) : "",
  };
}

/** The form's values from the boxes: in 12-hour the AM | PM pick is the old one; in 24-hour it comes from the Hour box. */
const withBoxes = (old: FormValues, boxes: BoxTexts, format: TimeFormat = "12"): FormValues => ({
  ...old,
  ...valuesFromBoxes(boxes, short, format, format === "12" ? old.period : null),
});

describe("D-305 4f: the 29 reference births typed into the boxes give byte-identical chart requests", () => {
  it("is all 29", () => expect(births).toHaveLength(29));
  for (const b of births) {
    it(`${b.id} ${b.date} ${b.time}`, () => {
      for (const where of [placeOf(b), null]) {
        const old = oldValues(b, where);
        const before = JSON.stringify(requestFromForm(old, null, null));
        expect(before).not.toBe("null");
        for (const zeros of [true, false]) {
          for (const month of ["number", "name"] as const) {
            const typed = withBoxes(old, typedBoxes(old, zeros, month));
            expect(JSON.stringify(requestFromForm(typed, null, null))).toBe(before);
            expect(JSON.stringify(birthFromForm(typed, null, null))).toBe(JSON.stringify(birthFromForm(old, null, null)));
          }
        }
        // The 360-day dasha year too (sent only when not the default).
        expect(JSON.stringify(requestFromForm(withBoxes(old, typedBoxes(old, true, "number")), null, null, "360"))).toBe(
          JSON.stringify(requestFromForm(old, null, null, "360")),
        );
      }
    });
  }
});

describe("D-305 4f: charts saved from the old dropdowns reopen in the boxes and save the same bytes", () => {
  for (const b of births) {
    it(b.id, () => {
      const saved = birthFromForm(oldValues(b, placeOf(b)), null, null)!;
      const reopened = formFromBirth(saved, "Test").values;
      const boxes = boxesFromValues(reopened, short);
      // What Edit details shows: two-digit boxes and the month as "08 · Aug".
      expect(boxes.day).toBe(two(Number(b.date.slice(8))));
      expect(boxes.month).toBe(monthLabel(Number(b.date.slice(5, 7)), short));
      expect(boxes.minute).toBe(b.time.slice(3, 5));
      const again = withBoxes(reopened, boxes);
      expect(JSON.stringify(birthFromForm(again, null, null))).toBe(JSON.stringify(saved));
      expect(JSON.stringify(requestFromForm(again, null, null))).toBe(JSON.stringify(requestFromForm(reopened, null, null)));
    });
  }
});

// ---- 0.9.7a2.2: 24-hour typing (D-305 items 2, 4d) ----

/** The Hour box as typed on a 24-hour clock for the old 12-hour values. */
function typed24(old: FormValues, zeros: boolean): BoxTexts {
  const b = typedBoxes(old, zeros, "number");
  const h = Number(hourTo24(old.hour, old.period));
  return { ...b, hour: zeros ? two(h) : String(h) };
}

describe("24-hour: moving on and the Hour box (D-305 4d)", () => {
  it('Hour moves on after "3"–"9" or two digits; "0", "1" and "2" wait', () => {
    for (const d of "3456789") expect(typeInto(d, 2, hourFull24).movedOn).toBe(true);
    for (const d of "012") expect(typeInto(d, 2, hourFull24).movedOn).toBe(false);
    for (const hh of ["00", "09", "12", "18", "23"]) expect(typeInto(hh, 2, hourFull24)).toEqual({ text: hh, movedOn: true });
  });
  it("0 → 12 AM, 12 → 12 PM, 13 → 1 PM, and back", () => {
    expect(hourFrom24("0")).toEqual({ hour: "12", period: "am" });
    expect(hourFrom24("00")).toEqual({ hour: "12", period: "am" });
    expect(hourFrom24("06")).toEqual({ hour: "6", period: "am" });
    expect(hourFrom24("12")).toEqual({ hour: "12", period: "pm" });
    expect(hourFrom24("13")).toEqual({ hour: "1", period: "pm" });
    expect(hourFrom24("23")).toEqual({ hour: "11", period: "pm" });
    expect(hourFrom24("24")).toEqual({ hour: "24", period: null });
    expect(hourFrom24("")).toEqual({ hour: "", period: null });
    expect([hourTo24("12", "am"), hourTo24("6", "am"), hourTo24("12", "pm"), hourTo24("1", "pm"), hourTo24("11", "pm")]).toEqual(["00", "06", "12", "13", "23"]);
    expect(hourTo24("6", null)).toBe("06"); // a 12-hour draft with no AM / PM yet: as typed
  });
  it('"Hour goes from 0 to 23." for 24 and more, never for 0', () => {
    const w = {
      dayRange: "", monthChoose: "", hourRange12: en.missing.hourRange12, hourRange24: en.missing.hourRange24, minuteRange: "", secondRange: "",
    };
    expect(en.missing.hourRange24).toBe("Hour goes from 0 to 23.");
    expect(timeRangeCheck({ hour: "24", minute: "", second: null }, () => true, w, "24")?.message).toBe("Hour goes from 0 to 23.");
    expect(timeRangeCheck({ hour: "0", minute: "", second: null }, () => true, w, "24")).toBeNull();
    expect(timeRangeCheck({ hour: "0", minute: "", second: null }, () => true, w, "12")?.message).toBe("Hour goes from 1 to 12.");
    expect(timeRangeBad({ hour: "23", minute: "59", second: null }, "24")).toBe(false);
  });
});

describe("24-hour: the 29 reference births give byte-identical chart requests, saved charts and share links", () => {
  for (const b of births) {
    it(`${b.id} ${b.time}`, () => {
      for (const where of [placeOf(b), null]) {
        const old = oldValues(b, where);
        for (const zeros of [true, false]) {
          const typed = withBoxes(old, typed24(old, zeros), "24");
          expect(JSON.stringify(requestFromForm(typed, null, null))).toBe(JSON.stringify(requestFromForm(old, null, null)));
          const saved = birthFromForm(typed, null, null);
          expect(JSON.stringify(saved)).toBe(JSON.stringify(birthFromForm(old, null, null)));
          expect(encodeShareCode(saved!, "Test")).toBe(encodeShareCode(birthFromForm(old, null, null)!, "Test"));
        }
      }
    });
  }
  it("charts saved in 12-hour reopen in 24-hour (and back) and save the same bytes", () => {
    for (const b of births) {
      const saved = birthFromForm(oldValues(b, placeOf(b)), null, null)!;
      const reopened = formFromBirth(saved, "Test").values;
      const boxes24 = boxesFromValues(reopened, short, "24");
      expect(boxes24.hour).toBe(b.time.slice(0, 2));
      expect(JSON.stringify(birthFromForm(withBoxes(reopened, boxes24, "24"), null, null))).toBe(JSON.stringify(saved));
      const boxes12 = boxesFromValues(reopened, short, "12");
      expect(JSON.stringify(birthFromForm(withBoxes(reopened, boxes12, "12"), null, null))).toBe(JSON.stringify(saved));
    }
  });
});

describe("midnight and noon round trips (00:00, 00:30, 12:00, 12:30, 23:59): form → request → Edit details → display", () => {
  const base: Birth = { id: "X", date: "2000-01-01", time: "00:00", iana: "Asia/Kolkata", place: "Chennai, India", lat: 13.08, lng: 80.28 };
  const shown12: Record<string, string> = { "00:00": "12:00 AM", "00:30": "12:30 AM", "12:00": "12:00 PM", "12:30": "12:30 PM", "23:59": "11:59 PM" };
  for (const time of ["00:00", "00:30", "12:00", "12:30", "23:59"]) {
    it(time, () => {
      const b = { ...base, time };
      const old = oldValues(b, placeOf(b));
      for (const format of ["12", "24"] as const) {
        // Typed in this format…
        const boxes = format === "24" ? typed24(old, true) : typedBoxes(old, true, "number");
        expect(boxes.hour).toBe(format === "24" ? time.slice(0, 2) : two(Number(old.hour)));
        const typed = withBoxes(old, boxes, format);
        const req = requestFromForm(typed, null, null)!;
        expect(req.time).toBe(time);
        // …saved, reopened in Edit details in either format…
        const saved = birthFromForm(typed, null, null)!;
        for (const reopenIn of ["12", "24"] as const) {
          const again = formFromBirth(saved, "Test").values;
          const shown = boxesFromValues(again, short, reopenIn);
          expect(shown.hour).toBe(reopenIn === "24" ? time.slice(0, 2) : two(Number(old.hour)));
          expect(JSON.stringify(birthFromForm(withBoxes(again, shown, reopenIn), null, null))).toBe(JSON.stringify(saved));
        }
        // …and shown in the details line.
        expect(detailsLine(saved, en, format)).toBe(`1 Jan 2000 · ${format === "24" ? time : shown12[time]} · Chennai, India`);
      }
    });
  }
});
