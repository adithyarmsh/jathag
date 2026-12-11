// The one rule for what page address Vercel Web Analytics may see (step 0.8.7c, D-289 item 2,
// NFR-PRIV-02, Privacy §3 and §6). A privacy promise, not a nicety: shared chart links carry the
// birth details and the name after "#", saved charts carry `?profile=<id>`, and links from other
// sites carry tracking codes after "?". So every address becomes its origin + path only; the one
// exception is the made-up sample, recorded as `/chart?sample` whatever value it was given.
// Pure (no browser), so it is tested on its own in analytics-url.test.ts.

/** Origin + path only; `/chart?sample` (any value) stays the sample's marker. */
export function cleanAnalyticsUrl(url: string): string {
  // Cut by hand first, so even an address `URL` cannot read never passes anything after "?" or "#".
  const cut = url.search(/[?#]/);
  const base = cut === -1 ? url : url.slice(0, cut);
  const rest = cut === -1 ? "" : url.slice(cut);
  const query = rest.startsWith("?") ? rest.slice(1).split("#")[0] : "";

  let path: string;
  let origin: string;
  try {
    const parsed = new URL(base);
    origin = parsed.origin;
    path = parsed.pathname;
  } catch {
    return base;
  }

  const isSample =
    path === "/chart" &&
    query.split("&").some((part) => part.split("=")[0] === "sample");
  return `${origin}${path}${isSample ? "?sample" : ""}`;
}
