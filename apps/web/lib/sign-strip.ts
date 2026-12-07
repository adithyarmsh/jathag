// "The next 10 years" in Transits (step 0.6.3.2, design spec §6.8, D-186 Q5, D-191, FR-TR-03): three
// strips (Saturn, Jupiter, Rahu / Ketu) with one block per sign, the back-and-forth start of a sign shaded,
// and the words of the detail box. Built only from the chart response's sign changes
// (`transits.signChanges`, which start at each planet's latest change and run 10 years from it, D-099):
// no new data. The blocks come from the SAME merged sign lines as the old "All sign changes" list
// (`signChangeLines` in transit-view.ts, D-148/D-149): a block = one line, so its dates, its "enters for
// good" and the screen-reader text can never disagree. Pure functions, tested in sign-strip.test.ts.

import { fill } from "./chart-format";
import { textWidthEm } from "./drawn-chart";
import { grahaName, signName, type GrahaCode, type ListContext } from "./list-context";
import { signChangeLines, type SignChangeChoice, type SignLine } from "./transit-view";

export type StripKey = SignChangeChoice;
export const STRIP_KEYS: readonly StripKey[] = ["Sa", "Ju", "nodes"];

const DAY_MS = 86_400_000;
const ordinal = (n: number, ctx: ListContext) => ctx.t.chart.southChart.ordinals[n - 1]!;
/** Whole-sign house of `sign` counted from `from` (1–12). */
const houseFrom = (sign: number, from: number) => ((sign - from + 12) % 12) + 1;
/** The sign opposite (Ketu's sign from Rahu's: mean nodes are always 180° apart). */
const opposite = (sign: number) => ((sign + 5) % 12) + 1;

export interface StripDetail {
  /** "Saturn in Aries · your 9th house" */
  title: string;
  /** "Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028" (dates kept whole) */
  dates: string;
  /** "3rd from your Moon sign · about 2 years 2 months there" (the stay left out when it is not known) */
  moon: string;
  /** Today's sign: "Open Saturn's card →" and the planet whose transit card it opens. */
  card: { label: string; planet: GrahaCode } | null;
}

export interface StripBlock {
  id: string;
  strip: StripKey;
  /** The sign (Rahu's for Rahu / Ketu). */
  sign: number;
  /** "Ari" (as the North chart) */
  short: string;
  /** Clipped to the strip: from today at the earliest, to the strip's end at the latest. */
  startMs: number;
  endMs: number;
  /** Place on the strip, 0–1. */
  left: number;
  width: number;
  /** How much of the block (0–1, from its start) is shaded: still crossing back and forth. 0 = none. */
  shade: number;
  /** The shading's end ("enters for good", or the block's end when it has not settled), for tests. */
  shadeEndMs: number | null;
  /** The sign the planet is in today. */
  current: boolean;
  /** The button's name: "Saturn in Aries, your 9th house: enters 3 Jun 2027, moves back 20 Oct 2027, …" */
  label: string;
  detail: StripDetail;
}

export interface Strip {
  key: StripKey;
  /** "Saturn" / "Jupiter" / "Rahu / Ketu" */
  name: string;
  blocks: StripBlock[];
  /** The old merged text lines (screen readers only, after the strips). */
  lines: string[];
}

export interface YearMark {
  year: number;
  /** Place on the strip, 0–1. */
  at: number;
}

export interface SignStripView {
  startMs: number;
  endMs: number;
  strips: Strip[];
  /** 1 January of every year inside the strip (on the clock at birth, D-098). */
  years: YearMark[];
  /** Opens on Saturn's next sign (its second block). */
  initial: string | null;
}

/** "about 2 years 2 months": whole months, rounded. */
export function stayText(fromMs: number, toMs: number, ctx: ListContext): string {
  const s = ctx.t.chartPage.transits.strip;
  const months = Math.round((toMs - fromMs) / DAY_MS / 30.4375);
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts: string[] = [];
  if (y > 0) parts.push(y === 1 ? s.year : fill(s.years, { n: y }));
  if (m > 0 || y === 0) parts.push(m === 1 ? s.month : fill(s.months, { n: m }));
  return parts.join(" ");
}

/** The strip's end: 10 calendar years after the calculation moment. */
export function stripEnd(asOfMs: number): number {
  const d = new Date(asOfMs);
  d.setUTCFullYear(d.getUTCFullYear() + 10);
  return d.getTime();
}

export function signStripView(ctx: ListContext): SignStripView {
  const { transits } = ctx.result;
  const startMs = Date.parse(transits.asOf);
  const endMs = stripEnd(startMs);
  const span = endMs - startMs;
  const s = ctx.t.chartPage.transits.strip;
  const m = ctx.t.lists.transits.merged;
  const lagna = transits.natal.lagnaSign;
  const moon = transits.natal.moonSign;

  const strips = STRIP_KEYS.map((key): Strip => {
    const lines = signChangeLines(ctx, key);
    // Rahu / Ketu: one block per change, named by Rahu's sign (lines that are Ketu's alone never start one).
    const starters = key === "nodes" ? lines.filter((l) => l.events.some((e) => e.planet === "Ra")) : lines;
    const planet: GrahaCode = key === "nodes" ? "Ra" : key;
    const today = transits.positions[planet].sign;
    const blocks: StripBlock[] = [];
    starters.forEach((line, i) => {
      const first = firstEvent(line, key);
      const next = starters[i + 1];
      const nextMs = next ? Date.parse(firstEvent(next, key).utc) : null;
      const from = Math.max(Date.parse(first.utc), startMs);
      const to = Math.min(nextMs ?? endMs, endMs);
      if (to <= from) return;
      const shadeEndMs = shadeEnd(line, key, to);
      const shade = shadeEndMs === null ? 0 : Math.max(0, Math.min(1, (shadeEndMs - from) / (to - from)));
      const current = from === startMs && line.sign === today;
      const block = {
        id: `${key}-${blocks.length}`,
        strip: key,
        sign: line.sign,
        short: ctx.t.chart.signsShort[line.sign - 1]!,
        startMs: from,
        endMs: to,
        left: (from - startMs) / span,
        width: (to - from) / span,
        shade,
        shadeEndMs: shade > 0 ? shadeEndMs : null,
        current,
      };
      // The stay: first entry to the first entry into the next sign; unknown when either lies outside the data.
      const known = nextMs !== null && first.kind !== "moves-back";
      const events = line.events
        .filter((e) => key !== "nodes" || e.planet === "Ra")
        .map((e) => fill(m.event[e.kind], { date: e.date }))
        .join(s.eventJoiner);
      let title: string;
      let label: string;
      let moonLine: string;
      if (key === "nodes") {
        const ke = line.events.find((e) => e.planet === "Ke");
        const ketu = ke ? ctx.result.transits.signChanges.Ke.find((c) => c.utc === ke.utc)!.toSign : opposite(line.sign);
        const words = {
          rahu: signName(line.sign, ctx.t),
          ketu: signName(ketu, ctx.t),
          rahuHouse: ordinal(houseFrom(line.sign, lagna), ctx),
          ketuHouse: ordinal(houseFrom(ketu, lagna), ctx),
        };
        title = fill(s.titleNodes, words);
        label = fill(s.labelNodes, { ...words, events });
        moonLine = fill(s.moonNodes, { rahu: ordinal(houseFrom(line.sign, moon), ctx), ketu: ordinal(houseFrom(ketu, moon), ctx) });
      } else {
        const words = { planet: grahaName(key, ctx.t), sign: signName(line.sign, ctx.t), house: ordinal(houseFrom(line.sign, lagna), ctx) };
        title = fill(s.titleOne, words);
        label = fill(s.label, { ...words, events });
        moonLine = fill(s.moon, { house: ordinal(houseFrom(line.sign, moon), ctx) });
      }
      blocks.push({
        ...block,
        label,
        detail: {
          title,
          dates: line.text,
          moon: known ? fill(s.stay, { moon: moonLine, length: stayText(Date.parse(first.utc), nextMs!, ctx) }) : moonLine,
          card: current ? { label: fill(s.openCard, { planet: grahaName(planet, ctx.t) }), planet } : null,
        },
      });
    });
    return { key, name: s.names[key], blocks, lines: lines.map((l) => l.text) };
  });

  const off = ctx.result.clock.utcOffsetSeconds * 1000;
  const years: YearMark[] = [];
  for (let y = new Date(startMs + off).getUTCFullYear() + 1; ; y++) {
    const at = (Date.UTC(y, 0, 1) - off - startMs) / span;
    if (at > 1) break;
    if (at > 0) years.push({ year: y, at });
  }

  const saturn = strips[0]!.blocks;
  return { startMs, endMs, strips, years, initial: (saturn[1] ?? saturn[0])?.id ?? null };
}

/** The line's first crossing of the strip's own planet (Rahu for Rahu / Ketu). */
function firstEvent(line: SignLine, key: StripKey) {
  return (key === "nodes" ? line.events.find((e) => e.planet === "Ra") : undefined) ?? line.events[0]!;
}

/**
 * Where the shading ends: at "enters for good"; at the block's end when the sign has not settled inside
 * the data (the line ends on a move back or an "enters again" not yet proven final); null when the
 * planet entered once and stayed. Rahu and Ketu never move back (D-099).
 */
function shadeEnd(line: SignLine, key: StripKey, blockEnd: number): number | null {
  if (key === "nodes" || line.events.length < 2) return null;
  const last = line.events.at(-1)!;
  return last.kind === "enters-for-good" ? Date.parse(last.utc) : blockEnd;
}

// ---------------------------------------------------------------- measuring (pixels)

/** Phones (below 40rem): every other year, the name above the strip. */
export const YEAR_GAP_PX = { desktop: 70, phone: 60 } as const;
/** A year label is centred on its 1 January; keep its half width inside the strip on the right. */
const YEAR_HALF_PX = 16;

/**
 * The year labels to draw on a strip `widthPx` wide: none within about 70 px (desktop) / 60 px (phones)
 * of the left edge, so nothing touches "Today"; on phones every other year from the first one kept.
 */
export function visibleYears(years: readonly YearMark[], widthPx: number, phone: boolean): YearMark[] {
  const gap = phone ? YEAR_GAP_PX.phone : YEAR_GAP_PX.desktop;
  const kept = years.filter((y) => y.at * widthPx >= gap && y.at * widthPx <= widthPx - YEAR_HALF_PX);
  return phone ? kept.filter((_, i) => i % 2 === 0) : kept;
}

/** Room a block keeps around its name (px, both sides together, incl. its borders). */
const NAME_PADDING_PX = 4;

/** Whether the short sign name fits inside a block `widthPx` wide at `fontPx` (the measured font widths, 10% margin). */
export function nameFits(short: string, widthPx: number, fontPx: number): boolean {
  return textWidthEm(short) * fontPx + NAME_PADDING_PX <= widthPx;
}

// ---------------------------------------------------------------- keyboard

/**
 * One Tab stop per strip (roving tabindex); inside it ← → move to the block before / after (stopping at
 * the ends), Home / End to the first / last. Returns the block to move to and select, or null for any
 * other key (left to the browser).
 */
export function stripKeyTarget(key: string, index: number, count: number): number | null {
  const to = key === "ArrowRight" ? index + 1 : key === "ArrowLeft" ? index - 1 : key === "Home" ? 0 : key === "End" ? count - 1 : null;
  return to === null ? null : Math.max(0, Math.min(count - 1, to));
}
