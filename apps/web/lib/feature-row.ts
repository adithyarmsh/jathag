// The dots under the home page's sideways row of feature boxes on phones (0.9.7b.1, D-309, spec §5.6):
// which box the row is at. Pure, tested in feature-row.test.ts; app/feature-row.tsx measures and draws.

/**
 * The current dot: the box whose start is nearest the row's left edge; the last one once the row is
 * scrolled to its end (the last boxes can never reach the left edge). `step` = one box plus the gap (px),
 * `maxScroll` = how far the row can scroll (px).
 */
export function rowDot(scrollLeft: number, step: number, maxScroll: number, count: number): number {
  if (count <= 0) return 0;
  if (maxScroll > 0 && scrollLeft >= maxScroll - 2) return count - 1;
  if (step <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(scrollLeft / step)));
}
