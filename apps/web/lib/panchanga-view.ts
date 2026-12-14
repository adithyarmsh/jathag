// The Panchanga section's view (steps 0.9.2 + 0.9.3, D-201, D-202, design spec §6.11, FR-PAN-01): the
// tiles (tithi with paksha, vara, nakshatra, yoga, karana and, since 0.9.3.1 (D-205), the lunar month and
// year), the sunrise line under them, or state F when the chart response has no Panchanga. The sixth tile
// is left out when the month and year are null (a birth before the first New Moon in the data, Jan 1800). Display only: every value comes from the chart response's
// `panchanga` (built in 0.9.1, D-124), plus the Moon's pada and sign from the chart's bodies for the
// Nakshatra line and the birth date as entered for the before-sunrise check. Every word from en.json
// (D-063). Never shown: the hora lord, the two "% left" values (only used for the karana's half), and any
// reading or lucky / unlucky label (D-031, D-201 Q3 A). Pure, tested in panchanga-view.test.ts and, for
// all 29 reference births, tests/reference/web-panchanga.test.ts.

import type { ChartResponse } from "@jathag/api";
import { fill, formatUtcOffset } from "./chart-format";
import { dateOnBirthClock, formatCalendarDate } from "./date-format";
import type { Messages } from "./i18n";
import { formatTime, type TimeFormat } from "./time-format";

export type Panchanga = NonNullable<ChartResponse["panchanga"]>;
export type PanchangaPart = "tithi" | "vara" | "nakshatra" | "yoga" | "karana" | "masa";
export const PANCHANGA_PARTS: readonly PanchangaPart[] = ["tithi", "vara", "nakshatra", "yoga", "karana", "masa"];

type Words = Messages["chartPage"]["panchanga"];

export interface PanchangaInfo {
  label: string;
  title: string;
  body: string;
  more?: string;
}

export interface PanchangaTile {
  part: PanchangaPart;
  label: string;
  /** "Krishna Pratipada" (Fraunces) */
  value: string;
  /** "1st day of the waning Moon" (muted) */
  line: string;
  /** The before-sunrise or no-sunrise line on the Vara tile, the adhika or nija line on the Month and year tile; null otherwise. */
  extra: string | null;
  info: PanchangaInfo;
  /** What a screen reader hears for the tile: "Tithi: Krishna Pratipada, 1st day of the waning Moon" (+ the extra line). */
  spoken: string;
}

export type PanchangaView =
  | { kind: "tiles"; tiles: PanchangaTile[]; /** null for `calendarDay` */ sunrise: string | null }
  | { kind: "missing"; text: string };

/** "Krishna Pratipada", "Purnima", "Amavasya" for tithi 1–30. */
export function tithiValue(tithi: number, w: Words): string {
  if (!Number.isInteger(tithi) || tithi < 1 || tithi > 30) throw new Error(`tithi must be 1–30, got ${tithi}`);
  if (tithi === 15) return w.purnima;
  if (tithi === 30) return w.amavasya;
  const waning = tithi > 15;
  return fill(w.tithiValue, { paksha: w.pakshas[waning ? 1 : 0]!, name: w.tithiNames[(waning ? tithi - 15 : tithi) - 1]! });
}

/** "1st day of the waxing Moon", "Full Moon, …", "New Moon, …". */
export function tithiLine(tithi: number, w: Words): string {
  if (tithi === 15) return w.purnimaLine;
  if (tithi === 30) return w.amavasyaLine;
  return tithi < 15 ? fill(w.waxingLine, { nth: w.ordinals[tithi - 1]! }) : fill(w.waningLine, { nth: w.ordinals[tithi - 16]! });
}

/** "First half of …" while more than half the tithi is still to go, else "Second half of …" (exactly 50 = second). */
export function karanaLine(tithiLeftPercent: number, tithi: string, w: Words): string {
  return fill(tithiLeftPercent > 50 ? w.firstHalf : w.secondHalf, { tithi });
}

/** Weekday 1–7 (1 = Sunday) of a calendar date "YYYY-MM-DD" (proleptic Gregorian, any year). */
export function calendarWeekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(0);
  day.setUTCFullYear(y!, m! - 1, d!);
  day.setUTCHours(0, 0, 0, 0);
  return day.getUTCDay() + 1;
}

/** The Vara tile's extra line: before sunrise, no sunrise, or none. `birthDate` = the date as entered. */
export function varaExtra(p: Pick<Panchanga, "weekday" | "weekdayFrom">, birthDate: string, w: Words): string | null {
  if (p.weekdayFrom === "calendarDay") return w.noSunrise;
  const calendar = calendarWeekday(birthDate);
  if (calendar === p.weekday) return null;
  return fill(w.beforeSunrise, { calendarDay: w.weekdays[calendar - 1]!, weekday: w.weekdays[p.weekday - 1]! });
}

type MasaFields = Pick<Panchanga, "lunarMonth" | "lunarMonthKind" | "samvatsara">;

/**
 * The Month and year tile's value, line and extra line; null when the month or year is null.
 * "Shravana" · "Angirasa year, 6th of the 60-year cycle"; adhika: "Adhika Shravana" + the adhika line;
 * nija: "Shravana" + the nija line.
 */
export function masaParts(p: MasaFields, w: Words): { value: string; line: string; extra: string | null } | null {
  if (p.lunarMonth === null || p.samvatsara === null) return null;
  if (!Number.isInteger(p.lunarMonth) || p.lunarMonth < 1 || p.lunarMonth > 12) throw new Error(`lunarMonth must be 1–12, got ${p.lunarMonth}`);
  if (!Number.isInteger(p.samvatsara) || p.samvatsara < 1 || p.samvatsara > 60) throw new Error(`samvatsara must be 1–60, got ${p.samvatsara}`);
  const month = w.months[p.lunarMonth - 1]!;
  return {
    value: p.lunarMonthKind === "adhika" ? fill(w.adhikaValue, { month }) : month,
    line: fill(w.yearLine, { samvatsara: w.samvatsaras[p.samvatsara - 1]!, nth: w.ordinals[p.samvatsara - 1]! }),
    extra: p.lunarMonthKind === "adhika" ? fill(w.adhikaLine, { month }) : p.lunarMonthKind === "nija" ? fill(w.nijaLine, { month }) : null,
  };
}

/** "5:56 AM" (24-hour: "05:56") + "14 Aug 1992" of a UTC instant on the clock offset at birth (D-098); seconds dropped. */
function onBirthClock(utc: string, offsetSeconds: number, t: Messages, format: TimeFormat): { time: string; date: string } {
  const shifted = new Date(Date.parse(utc) + offsetSeconds * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return {
    time: formatTime(`${hh}:${mm}`, format, t.form.time),
    date: formatCalendarDate(dateOnBirthClock(utc, offsetSeconds), t.lists.monthsShort),
  };
}

/** The birth's calendar date on the clock at birth: the date as entered (local time = UTC + that offset). */
export function birthDateOnClock(result: Pick<ChartResponse, "utc" | "clock">): string {
  const d = dateOnBirthClock(result.utc, result.clock.utcOffsetSeconds);
  return `${String(d.year).padStart(4, "0")}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

/**
 * The whole section. `birthDate` is the date as entered ("YYYY-MM-DD"); when it is not passed, the date
 * the response gives on the clock at birth is used (always the same date: the entered local time is what
 * was turned into UTC with that offset).
 */
export function panchangaView(
  result: Pick<ChartResponse, "panchanga" | "chart" | "utc" | "clock">,
  t: Messages,
  birthDate: string = birthDateOnClock(result),
  format: TimeFormat = "12",
): PanchangaView {
  const w = t.chartPage.panchanga;
  const p = result.panchanga;
  if (!p) return { kind: "missing", text: w.missing };

  const moon = result.chart.bodies.Mo;
  const tithi = tithiValue(p.tithi, w);
  const parts: Record<PanchangaPart, { value: string; line: string; extra: string | null } | null> = {
    tithi: { value: tithi, line: tithiLine(p.tithi, w), extra: null },
    vara: {
      value: w.weekdays[p.weekday - 1]!,
      line: fill(w.varaLine, { sanskrit: w.weekdaysSanskrit[p.weekday - 1]!, planet: w.weekdayPlanets[p.weekday - 1]! }),
      extra: varaExtra(p, birthDate, w),
    },
    nakshatra: {
      value: t.chart.nakshatras[p.nakshatra - 1]!,
      line: fill(w.nakshatraLine, { pada: moon.pada, sign: t.chart.signs[moon.sign - 1]! }),
      extra: null,
    },
    yoga: { value: w.yogas[p.yoga - 1]!, line: fill(w.yogaLine, { nth: w.ordinals[p.yoga - 1]! }), extra: null },
    karana: { value: w.karanas[p.karana - 1]!, line: karanaLine(p.tithiLeftPercent, tithi, w), extra: null },
    masa: masaParts(p, w),
  };

  const tiles = PANCHANGA_PARTS.flatMap((part): PanchangaTile[] => {
    const shown = parts[part];
    if (!shown) return [];
    const { value, line, extra } = shown;
    const label = w.labels[part];
    const spoken = fill(w.spoken, { label, value, line }) + (extra ? `. ${extra}` : "");
    return [{ part, label, value, line, extra, info: w.info[part], spoken }];
  });

  let sunrise: string | null = null;
  if (p.weekdayFrom === "sunrise" && p.sunrise) {
    const { time, date } = onBirthClock(p.sunrise, result.clock.utcOffsetSeconds, t, format);
    sunrise = fill(w.sunrise, { time, date, offset: formatUtcOffset(result.clock.utcOffsetSeconds) });
  }
  return { kind: "tiles", tiles, sunrise };
}
