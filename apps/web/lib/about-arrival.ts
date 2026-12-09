// One Back from /sources to the page a reading was read on (step 0.7.5.3.1 fix round, the founder's report).
// /sources opens the About page with the Sources full text open, and that pop-up normally adds its own
// same-address history entry (so Back closes it first, D-227). Reached from a reading's "Why am I seeing
// this?" link, that made two entries: Back closed the pop-up, a second Back was needed for the chart.
// The reading's link sets this one-time flag just before it navigates; the About page then opens the
// pop-up WITHOUT its own entry (✕ / Esc still close it in place), so one Back returns to the chart.
// Opened directly or from the footer, nothing changes. Page memory only: nothing stored.
// Since the second 0.7.5.3.1 fix round (D-251, D-252) the readings' "i" has no Sources link, so nothing
// sets the flag; it is kept (with the About page's check) for a later link of the same kind.

let quietArrival = false;

/** Called by a reading's "Sources and credits" link just before it navigates. */
export function arriveWithoutPopupEntry(): void {
  quietArrival = true;
}

/** Read once by the About page on arrival; the flag is cleared at the same time. */
export function takeQuietArrival(): boolean {
  const was = quietArrival;
  quietArrival = false;
  return was;
}
