// What a visitor has typed into a pop-up birth form (the sample chart's "Make your own chart" and the
// Saved charts page's "New chart", step 0.6.3.3.1, D-197 Q1 A, design spec §11): kept while that page is
// open, so closing and reopening the pop-up shows the same values. A plain variable in the page's memory,
// one keeper per pop-up button (app/profiles/new-chart.tsx makes it once per mounted button): never the
// browser's storage (local or session), cookies, the address or the server, so leaving or reloading the page
// forgets it. A successful submit clears it. Tested in card-head.test.ts.

export interface DraftKeeper<T> {
  /** What was typed so far, or null (nothing yet, or cleared). */
  get(): T | null;
  set(draft: T): void;
  clear(): void;
}

export function draftKeeper<T>(): DraftKeeper<T> {
  let kept: T | null = null;
  return {
    get: () => kept,
    set: (draft) => {
      kept = draft;
    },
    clear: () => {
      kept = null;
    },
  };
}
