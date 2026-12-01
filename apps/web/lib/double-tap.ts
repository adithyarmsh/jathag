// The chart-type switch's double-tap (step 0.6.1.1.A, D-170, spec §6.3): two pointer taps on the second
// half within DOUBLE_TAP_MS open the grouped list; the first tap has already switched to the chart as
// usual. Keyboard-made clicks (detail 0) never count, so Enter / Space twice never opens it; screen-reader
// users have the hidden "Choose the second chart" select and never depend on this gesture.

/** Two taps within this many ms are a double-tap (D-170: "about 300 ms"). */
export const DOUBLE_TAP_MS = 300;

/**
 * One tap on the second half. `last` = the time of the previous counted tap (0 = none), `now` = this tap's
 * time, `detail` = the click's detail (0 for keyboard). Returns whether to open the list and the new `last`.
 */
export function secondHalfTap(last: number, now: number, detail: number): { open: boolean; last: number } {
  if (detail === 0) return { open: false, last };
  if (last > 0 && now - last <= DOUBLE_TAP_MS) return { open: true, last: 0 };
  return { open: false, last: now };
}
