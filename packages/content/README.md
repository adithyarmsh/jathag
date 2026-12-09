# @jathag/content

The approved interpretation texts (readings and on-screen texts) as data, with a small typed lookup.
Text and lookup only: no calculation here, and no runtime dependency on the engine (CLAUDE.md rule 3).

**© Jathag. All rights reserved.** This content is not covered by the AGPL-3.0 code licence; see [LICENSE](LICENSE).

## What is here

- `data/en/` — **generated, never edit by hand.** One file per reading category (12 files: `lagna`,
  `planet_in_sign`, `planet_in_house`, `house_lord_in_house`, `birth_star`, `mahadasha`,
  `mahadasha_by_house`, `antardasha`, `transit_from_moon`, `sade_sati`, `strong_or_weak`, `two_together`;
  764 readings) and `on-screen.json` (the Mahadasha, Antardasha, Sade Sati, Rahu and Ketu "i" pop-ups and
  the whole-chart reminder line). Each reading keeps only `id`, `category`, `factors`, `title`, `body`,
  `nutshell` and `length`; the review fields (basis, sensitive, status) stay in the export. Each file
  carries the notice, its language and version. The Lagna and birth-star pop-ups and the wellness line are
  already on the site in `apps/web/messages/en.json` and are not copied.
- `scripts/build.mjs` — builds `data/en/` from `docs/content/readings-v1.json` and
  `docs/content/on-screen-texts-v1.json` (the founder-approved exports from the Project). It copies the
  texts unchanged and stops with an error if a reading is not approved, an id repeats or a category is
  unknown.
- `src/` — the lookup, using the engine's IDs (planet codes `Su`…`Ke`, signs 1–12, nakshatras 1–27,
  houses 1–12). Each returns the one reading, or `null` for input outside the range:
  `lagna(sign)` · `planetInSign(planet, sign)` · `planetInHouse(planet, house)` ·
  `houseLordInHouse(lordOf, sitsIn)` · `birthStar(nakshatra)` · `mahadasha(planet)` ·
  `mahadashaByHouse(planet, house)` · `antardasha(mahadasha, antardasha)` ·
  `transitFromMoon(planet, houseFromMoon)` · `sadeSati(phase)` · `strongOrWeak(planet, dignity)`
  (the engine's code: EX, DB, MT/OS → own sign (D-245); FR, NE, EN, null and Rahu/Ketu → null) ·
  `together(planetA, planetB)` (either order) · `term(id)` · `reminderLine()`.
  Each category sits in its own module (`sideEffects: false`), so a screen only loads what it uses;
  the subpath exports `@jathag/content/readings/<file>` and `@jathag/content/on-screen` let the web app
  load one category at a time on demand (`apps/web/lib/readings-loader.ts`, step 0.7.5.3.1).
- `test/` — coverage from the engine's own constants (every factor exactly one reading, 764 in all),
  strong or weak against `dignity()`, all 29 reference charts, word counts, freshness of `data/en/`,
  and the already-live texts against `en.json`.

## Rebuilding

When the Project changes an export in `docs/content/`, run from the repository root:

```bash
pnpm content:build
```

and commit the changed files in `data/en/`. CI fails if they differ from a fresh build.
