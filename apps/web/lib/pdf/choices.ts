// What the download pop-up's PDF part lets you tick, and its rules (step 0.8.4.2, design spec §13.2, D-259
// to D-261, D-266; boards DownloadPhone, DownloadDesktop, DownloadSheet). Pure: the pop-up
// (app/download-button.tsx) keeps a `PdfChoices` in React state while it is open and nothing else (no
// storage: reopening starts from the defaults).
//
// - Simple rows (Your chart in words, Sade Sati, Transits, Panchanga, Planet positions): on or off.
// - Houses and Dasha periods: a list of chosen chips. Their box has three states (D-261): none (empty),
//   some (a dash, aria-checked="mixed"), all (a tick). Pressing the BOX goes none → the default choice,
//   some → all, all → none. Defaults: all 12 houses; the current Mahadasha and the next two.
// - Ticked on opening: Your chart in words; Sade Sati only while one is running.

import type { ChartResponse } from "@jathag/api";
import { fill } from "../chart-format";
import { dateOnBirthClock } from "../date-format";
import type { Messages } from "../i18n";
import { grahaName, listContext, type GrahaCode } from "../list-context";
import { mahaStatuses, type PeriodStatus } from "../period-view";
import { sadeSatiStatus } from "../transit-view";

export type SimpleRow = "words" | "sadeSati" | "transits" | "panchanga" | "positions";
export type ChipRow = "houses" | "dashas";
export type PdfRow = "words" | "houses" | "dashas" | "sadeSati" | "transits" | "panchanga" | "positions";

/** The seven rows in the pop-up's order (and the PDF's section order). */
export const PDF_ROWS: readonly PdfRow[] = ["words", "houses", "dashas", "sadeSati", "transits", "panchanga", "positions"];
export const ALL_HOUSES: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const ALL_MAHAS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export interface PdfChoices {
  on: Record<SimpleRow, boolean>;
  /** Chosen houses (1–12), kept in house order. */
  houses: number[];
  /** Chosen Mahadashas (index 0–8 in the timeline), kept in time order. */
  dashas: number[];
}

export type BoxState = "none" | "some" | "all";

/** True while a Sade Sati is running at the calculation moment. */
export const sadeSatiRunning = (result: ChartResponse) => result.transits.sadeSati.status.phase !== "none";

/**
 * The Mahadashas chosen when the Dasha periods box is first ticked: the one running and the next two (fewer
 * at the end of the 120-year cycle). With none running: before the first starts (a calculation moment
 * before birth cannot happen on the site, but the data allows it) the first three; after the last has ended,
 * the last three, i.e. always the three nearest to the calculation moment.
 */
export function defaultMahas(result: ChartResponse): number[] {
  const list = result.dashas.vimshottari.mahadashas;
  const cur = result.dashas.current.mahadasha?.path[0];
  if (cur !== undefined) return ALL_MAHAS.filter((i) => i >= cur && i < cur + 3 && i < list.length);
  const asOf = Date.parse(result.dashas.asOf);
  const next = list.findIndex((m) => Date.parse(m.start) > asOf);
  if (next >= 0) return ALL_MAHAS.filter((i) => i >= next && i < next + 3 && i < list.length);
  return ALL_MAHAS.filter((i) => i >= list.length - 3 && i < list.length);
}

/** The ticks when the pop-up opens (D-262, D-260 item 8). */
export function initialChoices(result: ChartResponse): PdfChoices {
  return {
    on: { words: true, sadeSati: sadeSatiRunning(result), transits: false, panchanga: false, positions: false },
    houses: [],
    dashas: [],
  };
}

const allOf = (row: ChipRow) => (row === "houses" ? ALL_HOUSES : ALL_MAHAS);

export function chipList(c: PdfChoices, row: ChipRow): number[] {
  return row === "houses" ? c.houses : c.dashas;
}

export function boxState(c: PdfChoices, row: PdfRow): BoxState {
  if (row === "houses" || row === "dashas") {
    const n = chipList(c, row).length;
    return n === 0 ? "none" : n === allOf(row).length ? "all" : "some";
  }
  return c.on[row] ? "all" : "none";
}

/** aria-checked for a row's box: "false" / "mixed" / "true". */
export const ariaChecked = (s: BoxState) => (s === "all" ? "true" : s === "some" ? "mixed" : "false");

const withList = (c: PdfChoices, row: ChipRow, list: readonly number[]): PdfChoices => {
  const sorted = [...new Set(list)].sort((a, b) => a - b);
  return row === "houses" ? { ...c, houses: sorted } : { ...c, dashas: sorted };
};

/** Pressing a row's box. */
export function pressBox(c: PdfChoices, row: PdfRow, result: ChartResponse): PdfChoices {
  if (row === "houses" || row === "dashas") {
    const s = boxState(c, row);
    if (s === "none") return withList(c, row, row === "houses" ? ALL_HOUSES : defaultMahas(result));
    if (s === "some") return withList(c, row, allOf(row));
    return withList(c, row, []);
  }
  return { ...c, on: { ...c.on, [row]: !c.on[row] } };
}

/** Pressing a chip: on ↔ off. */
export function toggleChip(c: PdfChoices, row: ChipRow, value: number): PdfChoices {
  const list = chipList(c, row);
  return withList(c, row, list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
}

/** "Select all" when not all are chosen, "Clear" when all are. */
export function selectAllOrClear(c: PdfChoices, row: ChipRow): { label: "selectAll" | "clear"; next: PdfChoices } {
  const all = chipList(c, row).length === allOf(row).length;
  return all ? { label: "clear", next: withList(c, row, []) } : { label: "selectAll", next: withList(c, row, allOf(row)) };
}

// ---------------------------------------------------------------- the words of the rows and chips

export interface MahaChip {
  index: number;
  lord: GrahaCode;
  name: string;
  /** "2011–2027 · now" */
  sub: string;
  status: PeriodStatus;
}

/** The nine Mahadasha chips: the planet and "<start>–<end>" (years on the clock at birth) + " · done/now/next". */
export function mahaChips(result: ChartResponse, t: Messages): MahaChip[] {
  const p = t.chartPage.download.pdf;
  const off = result.clock.utcOffsetSeconds;
  const statuses = mahaStatuses(listContext(result, t));
  return result.dashas.vimshottari.mahadashas.map((m, i) => {
    const status = statuses[i]!;
    const years = fill(p.chipYears, { start: dateOnBirthClock(m.start, off).year, end: dateOnBirthClock(m.end, off).year });
    const suffix = status === "done" || status === "now" || status === "next" ? p.chipSuffix[status] : status === "beforeBirth" ? p.chipSuffix.done : "";
    return { index: i, lord: m.lord as GrahaCode, name: grahaName(m.lord as GrahaCode, t), sub: years + suffix, status };
  });
}

/** The Sade Sati row's line: running "Now: setting phase, until 23 Feb 2028"; else "Not running now · next from 2049". */
export function sadeSatiDetail(result: ChartResponse, t: Messages): { running: boolean; text: string } {
  const r = t.chartPage.download.pdf.rows.sadeSati;
  const ss = result.transits.sadeSati;
  const ctx = listContext(result, t);
  const st = ss.status;
  if (st.phase !== "none" && st.current) {
    // As Right now's Sade Sati line: the running phase, until the end of this Sade Sati.
    const end = sadeSatiStatus(ctx).current!.end;
    return { running: true, text: fill(r.now, { phase: t.periodCard.sadeSati.phaseWords[st.phase], date: end }) };
  }
  const next = st.next ? ss.periods[st.next.index] : undefined;
  const year = next?.start ? dateOnBirthClock(next.start, result.clock.utcOffsetSeconds).year : null;
  // Every chart has a Sade Sati before or after (D-259 item 3); with no later one only the first part shows.
  return { running: false, text: year === null ? r.none.split(" · ")[0]! : fill(r.none, { year }) };
}

/** "<n> pages" / "1 page". */
export function pagesText(n: number, t: Messages): string {
  const p = t.chartPage.download.pdf;
  return n === 1 ? p.page : fill(p.pages, { n });
}
