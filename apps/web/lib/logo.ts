// The Jathag logo (the shapes in this file and the logo image files) is © Jathag. All rights reserved.
// Not covered by the AGPL-3.0; see README, Licence.
//
// Design spec §3.13 (step 0.8.5.C, D-278): two shapes on a 120 × 120 grid (viewBox 0 0 120 120), always
// filled (never outlined), in `accent` on the site:
// - the MARK (20 px and up: header, footer, chart image, PDF cover, share image): the eight-point star
//   plus four dots;
// - the STAR (under 20 px: tab icon, home-screen icon, section divider): no dots, shorter diagonals,
//   thicker points.
// This is the ONLY copy of the shapes: components/logo.tsx (the page), lib/chart-image.ts (the PNG),
// lib/pdf/report.ts (the PDF cover) and scripts/logo-images.mjs (icon.svg, apple-icon.png, the share image)
// all read them from here. lib/logo.test.ts checks the shapes against the spec and that no other file
// carries a copy.

/** The viewBox side of both shapes. */
export const LOGO_GRID = 120;

/** The Mark's eight-point star. */
export const MARK_PATH =
  "M60 4L67 46.5L89.5 30.5L73.5 53L116 60L73.5 67L89.5 89.5L67 73.5L60 116L53 73.5L30.5 89.5L46.5 67L4 60L46.5 53L30.5 30.5L53 46.5Z";

/** The Mark's four dots: centres on the 120 grid, radius DOT_R. */
export const MARK_DOTS: readonly (readonly [number, number])[] = [
  [23.6, 23.6],
  [96.4, 23.6],
  [23.6, 96.4],
  [96.4, 96.4],
];
export const DOT_R = 3.6;

/** The Star (small sizes). */
export const STAR_PATH =
  "M60 4L71 40L88.3 31.7L80 49L116 60L80 71L88.3 88.3L71 80L60 116L49 80L31.7 88.3L40 71L4 60L40 49L31.7 31.7L49 40Z";

/** A dot as a path (two arcs), for painters that only fill paths (the canvas image, pdfkit). */
export function dotPath([cx, cy]: readonly [number, number], r: number = DOT_R): string {
  const n = (v: number) => Math.round(v * 1000) / 1000; // 27.2, not 27.200000000000003
  return `M${n(cx - r)} ${cy}A${r} ${r} 0 1 0 ${n(cx + r)} ${cy}A${r} ${r} 0 1 0 ${n(cx - r)} ${cy}Z`;
}

/** The whole Mark as path strings (the star, then the four dots). */
export function markPaths(): string[] {
  return [MARK_PATH, ...MARK_DOTS.map((c) => dotPath(c))];
}
