// Engine version, included in every result (§5, FR-SET-03, NFR-DET-01).
// Bump it whenever a change could alter any calculated value. Must equal package.json "version".
// 0.11.0 (step 0.9.3.1): new output (the Panchanga's lunar month, adhika / nija and samvatsara, D-205); every earlier
// value is unchanged.
// 0.10.0 (step 0.6.3.3): life areas become twelve, one per house (D-194): new area IDs in the life-area links; the rule
// (D-104) and every other value (positions, dashas, transits, divisional charts) are unchanged.
// 0.9.0 (step 0.6.1.3): new output (divisional charts D-5, D-6, D-8, D-11); every earlier value is unchanged.
// 0.8.0 (step 0.6.1.2): new output (divisional charts D-16, D-20, D-24, D-27, D-30, D-40, D-45, D-60); every earlier value is unchanged.
// 0.7.0 (step 0.6.1.1): new output (divisional charts D-2, D-3, D-4, D-7, D-10, D-12 on every chart); every earlier value is unchanged.
// 0.6.0 (step 0.9.1): new output (Panchanga at birth, panchangaForChart; sunrise in the adapter); every earlier value is unchanged.
// 0.5.0 (step 0.3.6): new output (approximate-time scanner, scanTimeRange); every earlier value is unchanged.
// 0.4.0 (step 0.3.4): new output (life-area links per graha); every earlier value is unchanged.
// 0.3.0 (step 0.3.2): new output (transits "now", sign changes, Sade Sati); every earlier value
// (positions, Lagna, dashas) is unchanged, so the middle number goes up again.
// 0.2.0 (step 0.3.1): Vimshottari dashas and the dashaYear setting. 0.1.0 was step 0.2.8.
export const ENGINE_VERSION = '0.11.0';
