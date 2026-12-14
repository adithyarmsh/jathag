// Typed date and time boxes (step 0.9.7a2.1, D-299 item 8, D-305 item 4, spec §5.2, FR-IN-11). Pure rules,
// no React: what a box keeps of what was typed, when focus moves on, the Month box's matcher, the pasted
// date, and the range checks. The boxes hold TEXT ("08"); the form's values (lib/form-values.ts
// FormValues) keep what the old dropdowns gave ("8"), through `canonical`, so chart requests, saved
// charts and share links are unchanged byte for byte (lib/typed-entry.test.ts).

import type { Check, DatePart, TimePart } from "./form-checks";

export type DateBox = "day" | "month" | "year";
export type TimeBox = "hour" | "minute" | "second";
export type Box = DateBox | TimeBox;

/** Digits only, at most `max` of them (anything else typed or pasted is dropped). */
export function digitsOnly(text: string, max: number): string {
  return text.replace(/\D/g, "").slice(0, max);
}

/** A box's text → the form value the old dropdowns gave: "08" → "8", "00" → "0", "" → "". */
export function canonical(text: string): string {
  return /^\d+$/.test(text) ? String(Number(text)) : "";
}

/** A form value → the text its box shows: "8" → "08"; "" stays empty. */
export function boxText(value: string): string {
  return /^\d$/.test(value) ? `0${value}` : value;
}

/** Day: on after two digits, or one digit from 4 to 9 (no day starts 4–9 with a second digit). */
export const dayFull = (text: string) => text.length >= 2 || /^[4-9]$/.test(text);
/** Year: on after four digits. */
export const yearFull = (text: string) => text.length >= 4;
/** Hour, 12-hour: on after "2"–"9" or two digits; "0" and "1" wait (01–09, 10–12). */
export const hourFull12 = (text: string) => text.length >= 2 || /^[2-9]$/.test(text);
/** Minute and seconds: on after two digits. */
export const twoDigitsFull = (text: string) => text.length >= 2;

/** "14/08/1992", "14-08-1992" or "14.08.1992" (one separator kind) → the three boxes; anything else null (D-305 4b). */
export function pastedDate(text: string): { day: string; month: string; year: string } | null {
  const m = /^\s*(\d{1,2})([/.-])(\d{1,2})\2(\d{4})\s*$/.exec(text);
  return m ? { day: m[1]!, month: m[3]!, year: m[4]! } : null;
}

// ---- The Month box (a combobox, D-299 item 8) ----

export interface MonthOption {
  /** 1 … 12 */
  month: number;
  /** "08" */
  number: string;
  /** "Aug" */
  short: string;
  /** How many letters of the short name to draw bold (the letters typed), 0 for none. */
  bold: number;
}

export type MonthMatch =
  /** One month: choose it and move on. */
  | { kind: "chosen"; month: number }
  /** Several left: show them; the box waits. */
  | { kind: "options"; options: MonthOption[] }
  /** Nothing typed: the full list. */
  | { kind: "all"; options: MonthOption[] }
  /** Nothing matches. */
  | { kind: "none" };

const two = (n: number) => String(n).padStart(2, "0");

export function monthOptions(short: readonly string[], bold = 0): MonthOption[] {
  return short.map((s, i) => ({ month: i + 1, number: two(i + 1), short: s, bold }));
}

/**
 * What the Month box makes of its text. Digits: a month whose number ("8") or two-digit number ("08")
 * starts with them ("1" → 01, 10, 11, 12 waits; "8" → August; "13", "00" → none). Letters: the months
 * whose full name starts with them, case ignored ("J" → Jan, Jun, Jul; "Ju" → Jun, Jul; "Sep" → September).
 */
export function matchMonth(text: string, full: readonly string[], short: readonly string[]): MonthMatch {
  const q = text.trim().toLowerCase();
  if (!q) return { kind: "all", options: monthOptions(short) };
  let hits: MonthOption[];
  if (/^\d+$/.test(q)) {
    // "1" stays open (Jan or 10–12); "01", "8", "08", "12" each leave one.
    hits = monthOptions(short).filter((o) => q.length <= 2 && (String(o.month).startsWith(q) || o.number.startsWith(q)));
  } else if (/^[a-z]+$/.test(q)) {
    hits = monthOptions(short, Math.min(q.length, 3)).filter((o) => full[o.month - 1]!.toLowerCase().startsWith(q));
  } else hits = [];
  if (hits.length === 0) return { kind: "none" };
  if (hits.length === 1) return { kind: "chosen", month: hits[0]!.month };
  return { kind: "options", options: hits };
}

/** When the Month box is left with text still in it: a single digit "1"–"9" is that month; else none. */
export function monthOnLeave(text: string, full: readonly string[], short: readonly string[]): number | null {
  const q = text.trim();
  if (/^0?[1-9]$/.test(q) || /^1[0-2]$/.test(q)) return Number(q);
  const m = matchMonth(q, full, short);
  return m.kind === "chosen" ? m.month : null;
}

/** A chosen month as the box shows it: "08 · Aug". */
export const monthLabel = (month: number, short: readonly string[]) => `${two(month)} · ${short[month - 1]}`;

// ---- Range checks (shown when a box is left or on "See my chart", never while typing, D-305 4c) ----

export interface RangeWords {
  dayRange: string;
  monthChoose: string;
  hourRange12: string;
  minuteRange: string;
  secondRange: string;
}

/** The Day box: something typed that is not 1–31. */
export const dayOutOfRange = (text: string) => text !== "" && !(Number(text) >= 1 && Number(text) <= 31);
/** The Hour box, 12-hour: something typed that is not 1–12. */
export const hourOutOfRange12 = (text: string) => text !== "" && !(Number(text) >= 1 && Number(text) <= 12);
/** Minute and seconds: something typed that is not 0–59. */
export const sixtyOutOfRange = (text: string) => text !== "" && !(Number(text) >= 0 && Number(text) <= 59);

/**
 * The date's range problem to show, if any: the first box (in form order) that is out of range AND may
 * show its message (`visible`: left, or "See my chart" pressed, and not being typed in). `monthBad` =
 * text in the Month box that is not a month.
 */
export function dateRangeCheck(
  boxes: { day: string; monthBad: boolean },
  visible: (b: DateBox) => boolean,
  w: RangeWords,
): Check<DatePart> | null {
  if (dayOutOfRange(boxes.day) && visible("day")) return { message: w.dayRange, parts: ["day"], immediate: false };
  if (boxes.monthBad && visible("month")) return { message: w.monthChoose, parts: ["month"], immediate: false };
  return null;
}

/** True when a date box holds something out of range (shown or not): the date is not usable. */
export const dateRangeBad = (boxes: { day: string; monthBad: boolean }) => dayOutOfRange(boxes.day) || boxes.monthBad;

/** The time's range problem to show, if any (12-hour), as `dateRangeCheck`. */
export function timeRangeCheck(
  boxes: { hour: string; minute: string; second: string | null },
  visible: (b: TimeBox) => boolean,
  w: RangeWords,
): Check<TimePart> | null {
  if (hourOutOfRange12(boxes.hour) && visible("hour")) return { message: w.hourRange12, parts: ["hour"], immediate: false };
  if (sixtyOutOfRange(boxes.minute) && visible("minute")) return { message: w.minuteRange, parts: ["minute"], immediate: false };
  if (boxes.second !== null && sixtyOutOfRange(boxes.second) && visible("second")) {
    return { message: w.secondRange, parts: ["second"], immediate: false };
  }
  return null;
}

/** True when a time box holds something out of range (shown or not). */
export const timeRangeBad = (boxes: { hour: string; minute: string; second: string | null }) =>
  hourOutOfRange12(boxes.hour) || sixtyOutOfRange(boxes.minute) || (boxes.second !== null && sixtyOutOfRange(boxes.second));

/** The box before this one, for Backspace in an empty box. */
export const PREVIOUS: Partial<Record<Box, Box>> = { month: "day", year: "month", hour: "year", minute: "hour", second: "minute" };

// ---- Boxes ↔ form values (the only bridge; birth-form.tsx uses exactly these) ----

export interface BoxTexts {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
  second: string;
}

/** The month a Month-box text names ("08 · Aug" → 8), or null while it is not a chosen month. */
export function monthFromText(text: string, short: readonly string[]): number | null {
  const i = short.findIndex((_, k) => monthLabel(k + 1, short) === text);
  return i >= 0 ? i + 1 : null;
}

/** What the boxes show → the form values the old dropdowns gave ("08" → "8"; seconds empty → "0", its old default). */
export function valuesFromBoxes(b: BoxTexts, short: readonly string[]): Pick<BoxTexts, keyof BoxTexts> {
  const m = monthFromText(b.month, short);
  return {
    day: canonical(b.day),
    month: m ? String(m) : "",
    year: b.year,
    hour: canonical(b.hour),
    minute: canonical(b.minute),
    second: canonical(b.second) || "0",
  };
}

/** Form values (a saved chart, a kept draft) → what the boxes show. */
export function boxesFromValues(v: BoxTexts, short: readonly string[]): BoxTexts {
  return {
    day: boxText(v.day),
    month: v.month ? monthLabel(Number(v.month), short) : "",
    year: v.year,
    hour: boxText(v.hour),
    minute: boxText(v.minute),
    second: boxText(v.second),
  };
}
