// The Moon-phase drawing of "Sky right now" (step 0.9.8, D-292, design spec §5.5, FR-HOME-08). Display
// only: the lit share is worked out from the engine's Sun and Moon longitudes (the angle between them, the
// same angle the tithi comes from), never from a date typed into the code. No astronomy here: the Moon's
// lit share as seen from the Earth is (1 − cos e) / 2 for an elongation e, the usual drawing formula.
// Tested at New Moon (Amavasya), Full Moon (Purnima) and both quarter points in moon-phase.test.ts.

/** The Moon's angle ahead of the Sun, 0 ≤ e < 360 degrees (the same for sidereal and tropical longitudes). */
export function elongation(sunLon: number, moonLon: number): number {
  const e = (moonLon - sunLon) % 360;
  return e < 0 ? e + 360 : e;
}

export interface MoonPhase {
  /** Share of the disc that is lit, 0 (New Moon) … 1 (Full Moon). */
  lit: number;
  /** Waxing (the Shukla half, elongation under 180°): lit on the right. */
  waxing: boolean;
}

export function moonPhase(sunLon: number, moonLon: number): MoonPhase {
  const e = elongation(sunLon, moonLon);
  return { lit: (1 - Math.cos((e * Math.PI) / 180)) / 2, waxing: e < 180 };
}

/**
 * The lit part of a disc of radius r centred on (c, c), as an SVG path: half the rim on the lit side
 * (right when waxing), back along the terminator, an ellipse whose half-width is r·|1 − 2·lit|. A
 * crescent's terminator bows towards the lit side, a gibbous Moon's away from it. Empty for a New Moon.
 */
export function moonPhasePath({ lit, waxing }: MoonPhase, c: number, r: number): string {
  if (lit <= 0.001) return "";
  const n = (v: number) => Number(v.toFixed(3));
  const rx = n(r * Math.abs(1 - 2 * lit));
  const top = `${n(c)} ${n(c - r)}`;
  const bottom = `${n(c)} ${n(c + r)}`;
  // Rim from the top down the lit side: clockwise (sweep 1) passes the right, anticlockwise the left.
  const rim = waxing ? 1 : 0;
  // Terminator from the bottom back up: sweep 0 passes the right, sweep 1 the left.
  const crescent = lit < 0.5;
  const term = waxing === crescent ? 0 : 1;
  return `M${top}A${n(r)} ${n(r)} 0 0 ${rim} ${bottom}A${rx} ${n(r)} 0 0 ${term} ${top}Z`;
}

/** Five small craters of the 64-unit drawing (cx, cy, r), from the approved canvas (0.9.7a.1.B, D-303,
 *  component MoonB). They are clipped to the lit part, so they show only where the Moon is lit. */
export const MOON_CRATERS: readonly (readonly [number, number, number])[] = [
  [41, 24, 4.2],
  [47, 40, 3],
  [27, 44, 2.6],
  [21, 23, 3.6],
  [35, 35, 1.8],
];
