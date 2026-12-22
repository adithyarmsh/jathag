# JATHAG – ROADMAP (v0.1 → v2.0)

Version 3.17 · 2026-12-22 · Companion to `requirements.md` and `decisions-log.md`. Live status of every step is tracked in `PROGRESS.md` at the repo root.

---

## Part 1 — Who does what

| Tag | Who | What they do | Where |
|---|---|---|---|
| **[YOU]** | Adithya, the founder | Decide, approve designs and content, run JHora, test on phone and laptop, approve Claude Code's permission prompts, merge PRs. Never needs to write code. | Everywhere |
| **[PROJECT]** | Claude in the "Jathag" Claude Project | Questions, decisions, requirements, design (Design System + Design canvas), interpretation content, reference test cases, handoffs for Claude Code, reviews, keeps docs updated (writes them into the local Jathag folder). | Claude desktop app, Project chat |
| **[CODE]** | Claude Code | All code, tests, PRs, deployments. Reads `CLAUDE.md` + `PROGRESS.md` at the start of every session; updates `PROGRESS.md` in every PR. | Claude Code, inside `/Users/adithya/Documents/Jathag` |

Claude (Project) and Claude Code do not share memory. The bridges are: the handoff you paste, the `docs/` folder, `CLAUDE.md` and `PROGRESS.md`.

### Glossary
- **Repository (repo):** the project folder plus full history, stored on GitHub (public, AGPL).
- **Branch:** a draft copy for one change. **Pull request (PR):** a request to merge a branch into `main`, showing exactly what changed. **Merge:** accept it.
- **main:** the official version; whatever is on `main` is what Vercel puts live.
- **CI:** GitHub's robot that builds and tests every change. Green tick = pass; red cross = don't merge.
- **Preview link:** a private test website Vercel builds for every branch.
- **noindex:** a tag that tells search engines not to list the site. Jathag is live and updated after every step, but stays unlisted until the v1.0 launch.
- **Handoff:** a paste-ready brief from [PROJECT] to [CODE]: what to build, acceptance criteria, files, requirement IDs.
- **Step ID:** `0.2.6` = milestone v0.2, step 6. Used everywhere: handoffs, PR titles, `PROGRESS.md`.

---

## Part 2 — The working loop (every step)

1. **[PROJECT]** Agree the next step from `PROGRESS.md`; write the handoff.
2. **[YOU]** Start a **new** Claude Code session in the Jathag folder; paste the handoff.
3. **[CODE]** Reads `CLAUDE.md` + `PROGRESS.md`, says where we are, creates a branch, builds, tests, updates `PROGRESS.md`, opens a PR.
4. **[YOU]** Check the green tick and the preview; ask for fixes or say merge.
5. **[CODE]** Merges after approval; confirms the deploy.
6. **[YOU]** Tell the Project chat it's merged (or paste Claude Code's final report).
7. **[PROJECT]** Updates docs/decisions if anything changed (writes them into the folder) and prepares the next handoff.

**Ground rules:** one step per branch · never merge a red cross · no secrets or real people's birth details in the public repo · product decisions only in the Project · if Claude Code's plan contradicts `docs/`, stop and bring it to the Project.

---

## Part 3 — Milestones at a glance

Status key: ✅ done · 🔄 in progress · ⏳ not started. Every step table below has a **Status** column on the right. `PROGRESS.md` stays the source of truth (D-056); the Project updates these ticks when a step is merged, so they can lag a little.

| Milestone | You can see… | Status |
|---|---|---|
| **v0.1 Coming soon** | Live holding page; repo, CI, auto-deploy; docs + progress tracking; B2-styled Coming Soon | ✅ |
| **v0.2 First real chart** | On the live site: enter real birth details, see planet positions that match JHora | ✅ |
| **v0.3 Timing engine** | Dashas (3 levels), transits, Sade Sati, approximate-time results (as plain lists on the live site) | ✅ |
| **v0.4 Design system + app shell** | Approved design system and screen mockups; real header/footer/theme; full B2 home form; saved profiles | ✅ (0.4.1–0.4.7 done; 0.4.7 D-137) |
| **v0.5 Chart screens** | Overview, beautiful D1/D9 charts (South + North), planets table and planet pages | ✅ (0.5.1 D-141; 0.5.2 D-145, JHora D-152; 0.5.2.1 D-147; 0.5.2.2 D-149; 0.5.3 D-153; 0.5.4 D-156, live D-157; 0.5.5 D-163; 0.5.5.1 D-166, live D-167) |
| **v0.6 Divisional charts + timing screens** | All divisional charts beside the Rasi (D-167); dasha rows and period cards; transits and Sade Sati |✅ (live D-196) |
| **v0.7 Interpretations** | 764 approved readings, "i" pop-ups, life-area pages (after v0.9, D-201; D-220, D-232) | ✅ |
| **v0.8 Approx. time, settings, downloads** | Certain/uncertain markers, settings, PNG/PDF downloads, About and Privacy text fixes | 🔄 (0.8.3 ✅, D-262; 0.8.4.1 ✅, D-263, D-264; 0.8.4.2 ✅ and 0.8.4.2.A ✅, D-270; 0.8.5 ✅, D-271, D-272; 0.8.2 ✅ settings, D-296; 0.8.1 moved to 1.1.12, D-297) |
| **v0.9 Panchanga + legal** | Panchanga section; privacy, disclaimer, about, credits pages (done next, before v0.7, D-201) | 🔄 (0.9.1 ✅, pulled forward; 0.9.2 + 0.9.3 ✅, D-204; 0.9.3.1 ✅, D-207; 0.9.4 ✅, D-227; 0.9.5 ✅, D-229; 0.9.6 ✅, D-258; 0.9.9 ⏭ skipped, D-272; 0.9.8 ✅ home page redesign, D-293; 0.9.7a ✅, D-300; 0.9.7a.1 ✅, D-301; 0.9.7a.1.A ✅, D-302; 0.9.7a.1.B ✅, D-304; 0.9.7a2.1 ✅, D-306; 0.9.7a2.2 ✅, D-308; 0.9.7b.1 ✅, D-310; 0.9.7b.2 ✅, D-311; 0.9.7b.3 ✅, D-312; 0.9.7b.3.A ✅, D-313; **0.9.7b done**) |
| **v1.0 Beta launch** | Quality pass; domain; Jathag (English web app) goes public; then the phone app is planned, designed, built and tested (1.0.7, D-297) | ⏳ |
| v1.1 | Beta feedback fixes; Compare charts; accounts (sign in, save profiles and charts); approximate birth time (1.1.12) | ⏳ |
| v1.2 | Extra calculation options (the app test builds moved into 1.0.7, D-297) | ⏳ |
| v1.3 | Sign-in inside the app (the test version for friends moved into 1.0.7.b, D-297) | ⏳ |
| v1.4 | Basic Learn (scope decided after v1.1) | ⏳ |
| v1.5 | Basic Learn with more detail | ⏳ |
| v1.6 | Interactive Learn (web, iOS, Android) | ⏳ |
| v1.7 | Indian languages: secondary-language terms + Indian primary language | ⏳ |
| v1.8 | Indian languages, step by step | ⏳ |
| v1.9 | Final check of every language (terms, translations, readings) | ⏳ |
| **v2.0** | **Full setup live on App Store, Play Store and web; marketing push** | ⏳ |

Design (Track D) and content writing (Track C) can start early, in parallel with engine work; they are listed under the milestone where they must be finished. Time estimates: unknown until we measure pace during v0.2.

---

## v0.1 — Coming soon

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.1.1 | YOU | Install Homebrew, Node 24, pnpm, GitHub CLI; log in to GitHub | ✅ | ✅ |
| 0.1.2 | YOU | Create public GitHub repo `adithyarmsh/jathag` | ✅ | ✅ |
| 0.1.3 | CODE | Monorepo skeleton, LICENSE (AGPL), README, CLAUDE.md, CI | ✅ | ✅ |
| 0.1.4 | CODE | Coming Soon page live on Vercel with auto-deploy (PR #1 = CI update) | ✅ | ✅ |
| 0.1.5 | CODE | Indian-language words, bolder wordmark, dark/light switch (PR #2) | ✅ | ✅ |
| 0.1.6 | PROJECT → CODE | Docs into `docs/`, `PROGRESS.md`, updated `CLAUDE.md` (PR #3) | Merged; Claude Code reports correct status at session start | ✅ |
| 0.1.7 | PROJECT → CODE | Restyle Coming Soon in the B2 look, gold accents in both modes (PR #4) | Merged; live site matches B2 structure in both modes and on phone | ✅ |
| 0.1.8 | YOU | Turn on two-factor login on GitHub and Vercel | Done | ✅ |
| 0.1.9 | PROJECT → CODE | Docs sync: decisions D-061–D-064 (languages, mobile, language-ready, phone order) and milestones v1.3–v2.0 into the repo (PR #5) | Merged; PROGRESS.md lists milestones up to v2.0 | ✅ |
| 0.1.10 | PROJECT → CODE | Home polish: star dust in light mode, hover highlight on outer cards, remove eyebrow line and "01/02/03", two-line footer with "Made by Adithya" (PR #6) | Merged; live site checked in both modes, phone + desktop | ✅ |

## v0.2 — First real chart

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.2.1 | PROJECT | Handoff: evaluate Swiss Ephemeris JS/WebAssembly bindings (licence, upkeep, accuracy, runs on Vercel) — report only | Handoff given | ✅ |
| 0.2.2 | CODE | Evaluation report | Report in Project chat | ✅ |
| 0.2.3 | YOU + PROJECT | Choose the binding; log the decision | Logged | ✅ |
| 0.2.4 | PROJECT | Design ~25 reference births + a JHora settings checklist + an export checklist covering positions, D1–D60, dashas (3 levels) and panchanga | Sheet delivered | ✅ |
| 0.2.5 | YOU | Install JHora on the Windows laptop; apply the settings checklist | Settings screenshot matches | ✅ |
| 0.2.6 | YOU | Enter all births; export everything on the checklist; send files to the Jathag folder | Files in `tests/reference/raw/` | ✅ |
| 0.2.7 | CODE | Turn JHora exports into automated reference tests | Tests exist (failing is fine) | ✅ |
| 0.2.8 | CODE | Engine core (outputs stable IDs, not English names — D-063): time zone → UTC; sidereal positions; sign/degree/nakshatra/pada/lord; retrograde; lagna; whole-sign houses; D9; dignity; graha drishti; combustion | Position tests pass (±1″, D-074; exact signs/nakshatras/padas/D9); dignity (D-076) and combustion (D-077) tested | ✅ |
| 0.2.9 | YOU + PROJECT | Review the test report; explain any mismatches | Signed off | ✅ |
| 0.2.10 | PROJECT + YOU | Research O-004 (pre-1955 Bombay/Calcutta local time); propose handling; JHora check (what its atlas fills in for old Indian dates) + reference births R27–R29 (Bombay Time, Calcutta Time, Delhi local time) | Decisions logged (D-082, D-083, D-085, D-086); R27–R29 answer key in `raw/` and checked by the Project | ✅ |
| 0.2.11 | CODE | GeoNames place index (all Indian populated places + worldwide towns) + feasibility report on Vercel limits | Report reviewed | ✅ |
| 0.2.12 | CODE | Calculation API (no logging of birth details); applies the "Which clock?" rule and passes the engine an explicit UTC offset to the second (D-082); adds R27–R29 to `births.json` and the reference tests (births without an IANA zone, times with seconds; D-085); all 29 births pass | Works on preview; logs checked | ✅ |
| 0.2.13 | CODE | Minimal B2 form (replaces the Coming Soon card) + plain planet-position table; "Beta — work in progress" notice; short warning note for births in the historical-clock windows (FR-IN-09) | Live on jathag.vercel.app | ✅ |
| 0.2.14 | YOU | Test 20 places you know; compare your own chart with JHora | Matches | ✅ |
| 0.2.15 | CODE | Founder test fixes (D-094): smarter place search + hint, 12-hour time with bounded pick-lists and AM/PM buttons, day/month dropdowns with live date checks, earlier old-clock "i", place details with time zone and UTC offset, fixed header, footer version, "Coming soon" tags and calculation line, no duplicate cards, form in the first page load | Live; founder re-checks | ✅ |

## v0.3 — Timing engine

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.3.1 | CODE | Vimshottari Mahadasha / Antardasha / Pratyantardasha + current period + coming up | Dasha tests pass (±1 day) | ✅ |
| 0.3.2 | CODE | Transits: today's positions, houses from Moon and lagna, Saturn/Jupiter/Rahu-Ketu sign changes (10 years), Sade Sati periods | Tests pass | ✅ |
| 0.3.2.1 | CODE | Basic South Indian Rasi (D-1) chart on the home page, between the form and the planet table: sign + house number from the Lagna in every box, planets with whole degrees and (R), Lagna marked, birth details in the centre; provisional styling (founder's request, D-101) | Live; founder checks it against his JHora chart | ✅ |
| 0.3.3 | YOU | Spot-check 2–3 transit / Sade Sati dates in JHora | Match | ✅ |
| 0.3.4 | CODE | Life-area window rule (period lord rules/occupies the area's houses), with reasons | Tests pass | ✅ |
| 0.3.5 | PROJECT | Design 3–5 approximate-time test cases | Delivered | ✅ |
| 0.3.5.1 | CODE | Basic South Indian chart: heading "South Indian Birth Chart" and no degrees in the boxes (founder's request, D-108) | Live; founder checks | ✅ |
| 0.3.6 | CODE | Approximate-time scanner (segments, certain vs uncertain values, dasha date ranges) in the engine, plus `POST /api/chart/range` for a local from–to range, no screen (D-111) | Tests pass (the five 0.3.5 cases); whole-day scan timed on Vercel | ✅ |
| 0.3.7 | CODE | Show all of the above as plain lists on the live site | Live | ✅ |
| 0.3.7.1 | CODE | Founder feedback on the live lists and chart (D-115): "Coming soon" tags to the bottom in red, smaller sign and house labels in the chart, Moon sign / nakshatra / pada in the chart centre, roomier "Right now" card with clear Mahadasha / Antardasha / Pratyantardasha tiers, collapsible sign changes and Sade Sati periods, JHora wording removed from the date notes | Live; founder checks | ✅ |
| 0.3.7.2 | CODE | Founder polish round 2 (D-117): Sade Sati periods as four openers (Rising/Peak/Setting inside), clearer and indented dip list, level colours in the Dasha periods card, background dots become random four-point stars (twice as many, bigger = brighter, new positions on every load) | Live; founder checks | ✅ |
| 0.3.7.3 | CODE | Page width bug on phones (D-119): hidden screen-reader texts in the planet table escape its scroll box and make the page about 814 px wide; fix, audit of every scroll box, and a test that the page is never wider than the screen | Live; founder checks on his phone (zoom out: the page fills the screen) | ✅ |

## v0.4 — Design system + app shell

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.4.1 | YOU | References for the remaining screens (O-001); can start any time | Sent | ✅ |
| 0.4.2 | PROJECT | Design System from B2 (tokens for dark + light with gold accents, type, spacing, components, "i" pop-up), contrast-checked | You approve | ✅ |
| 0.4.3 | PROJECT | Mockups (phone + desktop): overview (the separate chart page, see 0.5.1), charts, planet page, timeline, transits, life area, profiles, settings, downloads, empty/error states; also the chart-type button row under the chart, the section navigation, and the About and FAQ pages (D-125) | You approve | ✅ |
| 0.4.4 | PROJECT | Design handoff (tokens, components, screen specs): `docs/design/design-spec.md`, `tokens.json`, `mockups/`; Requirements v1.13 (D-132) | Given | ✅ |
| 0.4.5 | CODE | App shell: header (Learn hidden), footer, theme toggle, fonts, layout grid; all UI text in message files (language-ready, D-063) | Merged | ✅ (#27, D-133) |
| 0.4.6 | CODE | Full B2 birth form (D-134): home split from 1024 px (design spec §1.5, §5.1); "Coming soon" only on "Plain-language explanations" (D-133 carry-over); form without a heading, larger labels: Name (not marked optional), date with the old-clock "i" for historical-clock births (kept, D-092), exact time, place search with "also known as" and the Hyderabad hints, Chart style (remembered); a small "Advanced settings" link above "See my chart" opening inside the card: coordinates with a UTC-offset dropdown, "Which clock?" (only when it applies; default IST / War Time per D-082, D-086), the time choices with "I know roughly when" and "I don't know the time" switched off with "Coming soon" until 0.8.1 (D-132), seconds; privacy line kept; validation; result still under the form until 0.5.1 | Merged | ✅ (#28, D-135) |
| 0.4.7 | CODE | Profiles saved in the browser: list, open, edit, delete, notice (D-136: saved automatically, no duplicates, Open/Edit through the home form, inputs only) | Merged | ✅ (#29, D-137) |

## v0.5 — Chart screens

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.5.1 | CODE | Chart overview (bird's-eye view) on **its own page**, opened by "See my chart" (founder, 2026-11-21): the birth details at the top, editable there (changing them recalculates), with the **download buttons** next to them (working from 0.8.4); the chart and the other sections below, in this order (D-129): chart (one style at a time, chart-type chips, South / North toggle), Right now, Dasha periods, Life areas, Sade Sati, Transits, planet positions. Built as `/chart` with a contents panel, edit in place and a sample chart (D-138 to D-141) | You compare with JHora | ✅ (#30, D-141; JHora matched, D-142) |
| 0.5.2 | CODE | D1 + D9 chart diagrams, South + North, SVG, both themes; style toggle (replaces the basic chart from 0.3.2.1); also coordinates entry in DMS (default) or DD under Advanced settings (D-142, D-143), with "Near <place>" for typed coordinates (D-144) | Visual match with JHora | ✅ (#31, D-145; JHora matched, D-152) |
| 0.5.2.1 | CODE | Chart polish and automatic time zone (D-146): Rasi / Navamsa and South / North as two equal full-width switches under the chart; index behind a small "Index" button; time-zone dropdown removed from typed coordinates (the server works it out from the coordinates; offset shown on the chart page); fix for text showing in the gap under the header on desktop | Live; founder checks | ✅ (#32, D-147) |
| 0.5.2.2 | CODE | Chart page and form polish (D-148): closing Advanced settings switches coordinate entry off; small sub-headings underlined in gold; South and North the same size with one caption line above (nothing jumps when switching); hover pop-ups close promptly; "All sign changes" one planet at a time, one line per sign | Live; founder checks | ✅ (#33, D-149) |
| 0.5.3 | CODE | Planets table + planet detail pages (numbers; readings "Coming soon" until v0.7): ten pages incl. the Lagna, tapping planets in the chart, planet names in the table as links, and a planet list beside the chart on desktop that fills the empty space (D-151) | Merged | ✅ (#34, D-153) |
| 0.5.4 | PROJECT → CODE | House cards (D-154): tapping a box of the chart opens a frosted card over the page, growing from that box, with the house, its sign and lord, planets in it and looking at it, life areas and when it is active; Navamsa boxes too (facts only); planet-page chips become a dropdown; "Rasi (D1)" / "Navamsa (D9)" in the South centre; contents labels; hover feedback on every clickable thing. Words and design approved in the Project first | Live; founder checks | ✅ (#35, D-156; live D-157) |
| 0.5.5 | PROJECT → CODE | Planets inside house cards and a centred chart section (D-158): planet list and planet pages removed; "More about <planet>" openers in the house card; planet-table names open that planet's house card; one centred column (chart, switches, "How to read your chart" guide card with the merged index, "Compare charts" Coming soon, gold note, three tiles). Design approved in the Project first | Live; founder checks | ✅ (#36, D-163) |
| 0.5.5.1 | PROJECT → CODE | Rasi and Navamsa side by side (D-164): on desktop D1 (main) and D9 ("read alongside") side by side at 440 px each, one chart with the Rasi / Navamsa switch on phones; short titles and one shared caption; a note under each chart; left-aligned section with the South / North switch centred under both; guide card with the Index first and one heading style; hover outline shown on all sides of every box; a rare shooting star behind everything. Design approved in the Project first | Live; founder checks | ✅ (#37, D-166; live D-167) |

## v0.6 — Timing screens

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.6.1.1 | PROJECT → CODE | Divisional charts, part 1 (D-167): D2 Hora, D3 Drekkana, D4 Chaturthamsa, D7 Saptamsa, D10 Dasamsa, D12 Dwadasamsa in the engine and API with their JHora tests switched on; in the right chart's dropdown (groups "Shodashavarga" / "Additional charts", always opening on D9); phone switch "Rasi (D1) \| <chosen chart>" with a small arrow for the list; facts-only house cards and a "what this chart is for" note per chart (notes approved first); fuller Compare charts Coming soon line; shooting star tuned | Every JHora reference test for these charts matches; live, founder checks | ✅ (#38, D-169; live D-170) |
| 0.6.1.1.A | PROJECT → CODE | Chart polish (D-170): right-chart dropdown and South centre text about 15% smaller; note boxes with the title on its own line and equal heights left and right; phone toggle with the ▾ inside its second half (tap the ▾ or double-tap the half to open the list) | Live; founder checks | ✅ (#39, D-171; live D-173) |
| 0.6.1.2 | PROJECT → CODE | Divisional charts, part 2: D16, D20, D24, D27, D30, D40, D45, D60 (engine, API, JHora tests, dropdown, cards, notes with the birth-time line) | Every JHora reference test matches; live | ✅ (#40, D-174; live D-175) |
| 0.6.1.3 | PROJECT → CODE | Additional charts: D5, D6, D8, D11 (engine, API, JHora tests, dropdown group "Additional charts", cards, notes); the "coming soon" line goes | Every JHora reference test matches; live | ✅ (#41, D-177; live D-178) |
| 0.6.2 | PROJECT → CODE | Dasha timeline inside the chart page's Dasha periods section (D-159, design D-161; was 0.6.1): no separate page, no whole-life strip, no comparison bars; full-width Mahadasha rows with dates, ages and status (finished ones dulled, current gold with progress); frosted period cards (areas of life touched, Antardasha cards with Pratyantardashas) | Matches JHora for today | ✅ (#42, D-180; live D-181, JHora D-182) |
| 0.6.2.A | PROJECT → CODE | Dasha, settings and profiles polish (D-181): cards opened from Right now close straight to the page (with a link up to the Mahadasha); dates and ages in their own column on desktop; two-line card summary and smaller dates on phones; Done rows fainter (AA kept); "Before birth" label; settings as a small top-right menu (light/dark toggle in the style of yoloadithya.com + Advanced settings link; default Light; theme button out of the header on all widths); profile cards open the chart from their upper part, red Delete accent, "Keep it" emphasised, outside click cancels, "New chart" on the profiles page opens the form in a pop-up | Live, founder checks | ✅ (#43, D-184; live D-185) |
| 0.6.3.1 | PROJECT → CODE | Transit and Sade Sati cards (D-186): Sade Sati period rows and status card open Sade Sati cards; today's planets open transit cards; "In today's sky" in house cards; Sade Sati inside period cards, no tag on the rows (the transit layer, FR-TM-05, D-187); dates and ages in aligned columns. Design approved in the Project first | Live; founder checks | ✅ (#44, D-189; live D-190) |
| 0.6.3.2 | PROJECT → CODE | Sign strip (D-186): Saturn, Jupiter and Rahu/Ketu sign changes over the next 10 years as a horizontal strip, one segment per sign, Today marker | Live; founder checks | ✅ (#45, D-192; live D-193) |
| 0.6.3.3 | PROJECT → CODE | Life areas by house (D-186): twelve areas, one per house, each tile opening its house card; engine area list and tests; new house meanings and descriptions approved first; also "Make your own chart" on the sample chart opens the birth form in a pop-up (D-188) | Tests pass; live; founder checks | ✅ (#46, D-195; live D-196) |
| 0.6.3.3.1 | PROJECT → CODE | Card headers, pop-up and home-page wording (D-197): fixed top row on period, Sade Sati, transit and house cards (status chip, no eyebrow line; house-card title = the life area); pop-ups close on an outside click and keep typed details on that page; "Saved charts", "About Jathag", new hero and "What you'll discover" lines, place hint, "Birth chart format", "Generate my chart", "Explore a sample chart", privacy line. Two phone boards approved first | Live; founder checks | ✅ (D-199, live D-200) |
| 0.6.3.3.2 | PROJECT → CODE | Transit chart (D-208): "Transits (today)" as a third group in the second-chart dropdown; today's planets drawn with the birth Lagna as the 1st house; boxes open D1 house cards; gold note and one guide-card sentence. No calculation change | Live; founder checks | ✅ (#50, D-209; live D-210) |
| 0.6.3.3.2.A | PROJECT → CODE | "Today's sky" (Transits (today)) listed first in the second-chart dropdown and phone list (D-211) | Live; founder checks | ✅ (#51, D-212) |
| 0.6.3.4 | PROJECT → CODE | Quick design fixes (D-213): twinkling background stars; shooting star three times the distance with a longer, fading tail; "Edit details" as a pop-up like "New chart"; the three birth-form pop-ups dim the page with a visible shadow (light and dark); body font Figtree replaces Inter | Live; founder checks | ✅ (#52, D-215; live D-216) |
| 0.6.3.4.A | PROJECT → CODE | Founder polish (D-216): three times the twinkles (one every 0.2 s, about 10 at once); every pop-up (house, period, Sade Sati, transit, guide cards) dims the page like the birth-form pop-ups; "Edit" on Saved profiles opens the edit pop-up there, and the chart opens only after "Update chart" | Live; founder checks | ✅ (#53, D-217; live D-218) |

## v0.7 — Interpretations (Track C; writing can start after v0.2)

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.7.1 | PROJECT | Content Style Guide (from the Saturn-in-7th sample), with the review sheet and a shared "how to review" guide (D-232); approved, `docs/content/style-guide.md` (D-236) | You approve | ✅ |
| 0.7.2 | PROJECT | Pilot batch of 10 entries (internal basis noted, no on-screen citations, D-220; all 10 approved, D-235); review sheet columns settled with the founder; then the phone declutter design (D-190, D-220 b; approved D-244, design spec §6.13) | You approve | ✅ |
| 0.7.3 | PROJECT | Remaining entries (764 in all, D-232) in batches of about 50 (D-234), tracked in a Google Sheet review sheet; a separate checking agent; all 764 written (D-241) | Batches drafted | ✅ |
| 0.7.4 | YOU | Risk-based review (D-220): the pilot, every sensitive reading, 1 in 10 of the rest; all approved (D-242) | All approved | ✅ |
| 0.7.5 | CODE | Phone declutter pass first (D-220 b); content package ("© Jathag. All rights reserved." notice, D-223) + "i" pop-ups (incl. one short on-screen explanation per kept term, D-236) + life-area pages + timing windows on pages; no per-reading Sources screen in v1.0 (D-220) | Content-coverage test passes | ✅ (D-256) |
| 0.7.5.1 | CODE | Phone declutter (design spec §6.13, D-244): section bar, section intros into "i", folded lists, one title block, facts row, Panchanga grid; plus the red "!" on form errors (D-231). No readings yet (D-246) | Founder's live check on a phone | ✅ |
| 0.7.5.2 | PROJECT + CODE | Content package: the Project exports the 764 approved readings and the on-screen texts from the review Sheet to `docs/content/`; Claude Code builds `packages/content` with the "© Jathag. All rights reserved." notice and a coverage test (every chart factor has exactly one approved reading) (D-246) | Content-coverage test passes | ✅ |
| 0.7.5.3.1 | CODE | Readings on screen, part 1 (§6.13, all screen sizes, D-250): the reading block with its "i" (FR-UI-05); "Your chart in words" on the chart page; D1 house cards (planet in house, its sign, strong/weak, "Together here" for every pair, house lord, Mahadasha by house; own-sign readings as written); Rahu and Ketu "i" pop-ups; short phone labels on the fact tiles (D-248) and the "Planets today" width (D-247) | Founder's live check | ✅ |
| 0.7.5.3.2 | CODE | Readings on screen, part 2 (D-250): Right now, Sade Sati, Transits (the four slow planets under the table), period, Sade Sati and transit cards; Mahadasha, Antardasha and Sade Sati "i" pop-ups; About and FAQ "coming" lines | Founder's live check | ✅ |
| 0.7.5.4 | CODE | "Periods that touch this area" in each house card, today to the end of the next Mahadasha; no separate life-area pages; no karaka block in v1.0 (D-246); replaces "When this house is active" (D-255); slightly smaller phone Birth star tile text (D-255) | Founder's live check; 0.7.5 ✅ | ✅ (#59, D-256) |

## v0.8 — Approximate time, settings, downloads

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.8.1 | CODE | Approximate-time experience (certain vs uncertain markers, ranges) | You test "Morning" for a known birth | ⏭ moved after launch to **1.1.12** (D-297) |
| 0.8.2 | PROJECT → CODE | **Settings (D-294, D-295):** the Settings page (birth chart format, theme, a "Show advanced options" chevron row; advanced: Lahiri, Mean node, Whole sign shown as fixed, dasha year 365.25 / 360 / 365.2422 days; reset that keeps theme and chart format); any setting that is not the default named on every chart, image and PDF; share links carry a non-default dasha year | Live; founder checks | ✅ (#72, #73, D-296) |
| 0.8.3 | PROJECT | Download pop-up, image and PDF design on the canvas page "0.8.3 Downloads" (D-259 to D-262; design spec §13) | You approve | ✅ (D-262) |
| 0.8.4.1 | CODE | "Download" in the details bar; the pop-up with "Download image"; the PNG (1080 × 1350, Rasi + the chart shown, chosen format, tinted Lagna, 8 % watermark on top); file names; made in the browser (§13.1–§13.3, §13.5) | Live; works on iPhone + Android; founder checks | ✅ (#60, D-263, D-264) |
| 0.8.4.2 | CODE | The PDF part of the pop-up (rows, chips, three-state boxes, the exact "<n> pages" count) and the A4 PDF (watermark behind the text, readings in full, last page with settings and disclaimer) (§13.2, §13.4); library chosen by the founder after Claude Code's check (D-266) | Page count equals the real PDF (tested); all combinations work on iPhone + Android; founder checks | ✅ (#61, D-267, D-270) |
| 0.8.4.2.A | CODE | Founder polish (D-268): Saved charts page (one "Saved charts" heading, no "New chart" when empty, "Make a chart" opens the pop-up); home without the "What you'll discover" label, new "Good to know" section (five questions + link to the FAQ), no solid box behind the hero text (stars and shooting star show behind it); no FAQ in the header; jathagapp@gmail.com everywhere (legal "Last updated" = merge date); gold hover on "Edit details" / "Download" | Live; founder checks | ✅ (#62, D-268 to D-270) |
| 0.8.5 | CODE | About and Privacy text fixes (D-271): no per-reading "Report an issue" (footer only, supersedes D-035); Privacy names Gmail (Google) for emails, a row for emails, downloads made on the device; About and FAQ no longer say downloads are coming; each legal part keeps its own "Last updated" date | Live; founder checks | ✅ (#63, D-272) |
| 0.8.5.A | CODE | Domain update (D-273): the site address jathag.com in the image and PDF lines, the PDF's disclaimer pointer, Privacy §1, README and CLAUDE.md | Live; founder checks | ✅ (#64, D-274) |
| 0.8.5.B | CODE | Open up (D-275): open to search engines (robots allow, sitemap, canonical https://www.jathag.com, jathag.vercel.app forwarded in code; /chart, /profiles, /settings noindex); "Beta" removed everywhere (band, header pill, meta description, image and PDF lines, PDF note, About/Terms/Disclaimer wording); founder fixes: home gap halved, 2 px header line, PDF note under the disclaimer | Live; founder checks | ✅ (#65, 6feade2, D-276, D-277) |
| 0.8.5.C | PROJECT → CODE | Logo (D-275, D-278): redrawn as a vector on the canvas (approved, D-278), then everywhere: tab and apple-touch icons, header, footer, section-divider star, logo beside the image and PDF titles (text watermark kept), share preview image; logo files © Jathag, Terms §7 "Name and logo" | Founder approves the canvas ✅; live; founder checks | ✅ (#66, a46de37, D-279, D-280) |
| 0.8.6 | PROJECT → CODE | Abuse limits (D-281, D-282, NFR-SEC-02): the Vercel Firewall rule (Project, live 10 Dec 2026: `/api/` 150 per 10 min per IP → 429; 300 at first); code: the friendly message on 429 everywhere a request can fail, `/api/chart/range` off (404) until 0.8.1, the CPU time per chart measured and reported with what the free plan's 4 CPU-hours a month allow | Rule live ✅; PR merged; founder checks; Project reviews the limit with the measurement | ✅ (#67, 4140ab0, D-282) |
| 0.8.7a | PROJECT → CODE | **Share** (D-283; was 1.1.9): a Share button with the phone's own share sheet (WhatsApp, Instagram, email…) for the chart's link, the image and the PDF; on laptops Copy link, Email, WhatsApp and the downloads; every chart has its own link that **carries the chart itself** after the "#" (nothing stored on a server); a received link opens as a "Shared chart" with "Save to my charts" (not saved automatically); Privacy update (a shared link contains the birth details). Canvas approved (D-284) | Founder approves the canvas ✅; live; founder checks | ✅ (#68, 7348fcd, D-285) |
| 0.8.7b | PROJECT → CODE | **PDF: "Include readings" switch and "All divisional charts" row** (D-283): readings off = a facts-only report (positions, degrees, nakshatra and pada, lords, dasha dates, Sade Sati, transits, Panchanga); the divisional charts row works like Dasha periods (chevron, chips for every chart, Select all / Clear, three-state box), each chosen chart drawn in the user's style; exact page count kept. Answers and canvas approved (D-286): switch at the top of the PDF part, "Divisional charts" the last row, four charts a page, the page-1 chart locked, "Star lord" and "Rules" columns | Founder approves the canvas ✅; live; founder checks ✅ | ✅ (#69, be80bf5, D-287) |
| 0.8.7c | CODE | **Analytics on early** (D-283; pulled from 1.0.5): Vercel Web Analytics (cookieless, D-258) with the Privacy update, because the Instagram account ("jathag.app") starts posting now. Plan approved (D-289): page views only, addresses stripped after "?" and "#" (sample marked), 30-day notice line, switched on in the dashboard the day after the merge | Live; notice up first; founder sees visits ✅ | ✅ (#70, 224643b, D-290) |

## v0.9 — Panchanga + legal

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 0.9.1 | CODE | Panchanga at birth (tithi, vara, nakshatra, yoga, karana); pulled forward to run alongside the v0.4 design work (D-123): engine + chart API, no screen | Matches JHora exports | ✅ |
| 0.9.2 | PROJECT | Five short "what this part means" explanations (built together with 0.9.3, one PR, D-201; words approved D-202) | You approve | ✅ (#48, D-203; live D-204) |
| 0.9.3 | PROJECT → CODE | Panchanga section after Life areas: five tiles with values, plain lines and "i" texts, sunrise line (D-201, design D-202) | Live; founder checks | ✅ (#48, D-203; live D-204) |
| 0.9.3.1 | PROJECT → CODE | Sixth Panchanga tile "Month and year": masa (amanta, adhika / nija) and samvatsara in the engine and API with JHora tests, the tile and a 3 × 2 layout (D-205) | JHora reference tests match; live; founder checks | ✅ (#49, D-206; live D-207) |
| 0.9.4 | PROJECT | Privacy, Terms of use, Disclaimer, About, FAQ, Sources and credits texts (two Google Docs, approved) + content licence (O-003: all rights reserved) + About page design (D-219 to D-227) | You decide | ✅ (D-226, D-227) |
| 0.9.5 | CODE | One About page live (intro, FAQ, Privacy, Terms of use, Disclaimer, Sources and credits; full-text pop-ups; /faq /privacy /terms /disclaimer /sources), footer "Report an issue" pop-up, text from `docs/content/about-page.md` (D-227, D-228, D-229) | Live, founder checked | ✅ |
| 0.9.6 | YOU | Decide analytics (O-005): Vercel Web Analytics, switched on at 1.0.5 with the Privacy update (D-258) | Logged | ✅ (D-258) |
| 0.9.7 | PROJECT | Polish sweep before the audit (D-258 e), split in three (D-298, D-299) | — | 🔄 |
| 0.9.7a | PROJECT → CODE | Quick fixes (D-298, D-299): the North chart line; the "How sure are you of the birth time?" block hidden until 1.1.12; "Compare charts · Coming soon" removed; the whole-chart reminder line once per page; the softer support line; Antardasha sign changes only inside the period (O-017); small fixes (unused theme-choice file, tab title, "›" wrap, "Dhanishta" break, unused healthNote) | Live; founder checks | ✅ PR #74, 0f6a3af (D-300) |
| 0.9.7a.1 | PROJECT → CODE | Follow-up after the live check (D-300): the form's "Advanced settings" renamed "More settings" (notes, FAQ too) and the header menu's link "All settings"; the chart one-liner on two lines; the Dasha periods list folded on every screen (phones 3 rows, tablet and desktop 4, "Show all") | Live; founder checks | ✅ PR #75, 6cc1f49 (uncached rebuild after a rollback, D-301) |
| 0.9.7a.1.A | PROJECT → CODE | Build cache off on Vercel so every build starts fresh (two stale-stylesheet outages, D-296, D-301), the shorter North chart line and a steady line height when switching South \| North (D-301); review before merge (D-291) | Live; founder checks | ✅ PR #76, 6c3aae8 (D-302) |
| 0.9.7a.1.B | PROJECT → CODE | Home polish (D-303): "Sky right now" with the date, the Moon's sign and a Moon drawing that looks like the Moon; "Make your own chart ↑" and "Explore the sample chart ›" at the bottom of the questions section; a clear Saturn symbol on the "Today's sky" card | Live; founder checks | ✅ PR #77, 84d5d6d (D-304) |
| 0.9.7a2.1 | PROJECT → CODE | Typed date and time entry, 12-hour (number keypad, auto-advance, a month box taking numbers and names; form, details pop-up, Edit details); same values give the same chart requests (D-299, D-305) | Live; founder checks | ✅ |
| 0.9.7a2.2 | PROJECT → CODE | Time format setting, 12-hour or 24-hour: typed in the form and shown in every time, read before the page paints (D-299, D-305) | Live; founder checks | ✅ |
| 0.9.7b.1 | PROJECT → CODE | Phone polish (D-309): section pill follows the section on screen, solid bar; no star dividers or gold labels over section headings on phones; 20 px section titles; slimmer Dasha cards; the approved phone type scale and 12 px floor (D-299); home C (slim feature boxes in one sideways row) and the swipeable home slideshow | Live; founder checks | ✅ |
| 0.9.7b.2 | PROJECT → CODE | Phone chart page as tabs (D-309): one section per screen, "Next: {section} ›", Back through the tabs; slimmer sticky chart bar on phones (D-298); tablets and computers unchanged | Live; founder checks | ✅ |
| 0.9.7b.3 | PROJECT → CODE | Swipe left and right between the phone tabs (D-309); removable on its own; Planet positions table always open on phones, no toggle (D-311) | Live; founder checks | ✅ |
| 0.9.7b.3.A | PROJECT → CODE | Back leaves the chart page: tab changes add no history entry; Back still closes an open card first (D-312) | Live; founder checks | ✅ |
| 0.9.8 | PROJECT → CODE | **Home page redesign (D-292; replaces the short "why Jathag" section of D-138 Q8, D-258 g):** hero with a "Sky right now" card on wide screens; a feature section of six cards in mixed sizes with a sample chart slideshow and a "Why we built Jathag ›" link to About; the questions section "Let's clear things up" with floating sample cards. Review before merge (D-291) | Live; founder checks | ✅ (#71, D-293) |
| 0.9.9 | PROJECT | Research: historical clocks for births in places now in Pakistan or Bangladesh and in princely states (O-007, D-258 f); a code step only if needed | You decide | ⏭ skipped by the founder (D-272); O-007 parked until a user reports it |

## v1.0 — Beta launch

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 1.0.1 | CODE | Accessibility + performance audit and fixes, in two PRs (D-314); includes (D-258): a web manifest (the share preview image moved to 0.8.5.C and the sitemap to 0.8.5.B, D-275, D-278); measuring a move of the server functions to Mumbai; real-browser tests (Playwright) | 1.0.1.a to 1.0.1.d done | 🔄 |
| 1.0.1.a | CODE | Audit and fixes (D-314): Lighthouse (phone) on five pages, axe in both themes, keyboard, 44 px tap targets, reduced motion; O-020; web manifest (`display: "browser"`); Settings description; India timing measured only; `docs/brand/` in `.gitignore`; look/words changes listed, not made | Report reviewed; merged; live | ✅ (D-315, D-316) |
| 1.0.1.b | CODE | Real-browser tests (D-314): Playwright journeys in Chromium, WebKit and Firefox at phone and desktop sizes, in CI on every push | Green in CI; merged | ✅ (D-316) |
| 1.0.1.c | CODE | Server functions in Mumbai (`vercel.json` regions `bom1`) and no layout jump while the chart page loads (D-315); review before merge; done before 1.0.1.b | Layout shift < 0.1 live; India chart time measured; merged | ✅ (D-316) |
| 1.0.1.d | CODE | Keep what visitors type, pick or tick before the page's code has started (D-316): every control in the server's HTML; no visible change; review before merge | Early-typing tests pass in three engines; merged; live | ⏳ |
| 1.0.2 | YOU | Real-device testing with a checklist from the Project | Done | ⏳ |
| 1.0.3 | PROJECT | Pre-launch review against Requirements §13 | All met | ⏳ |
| 1.0.4 | YOU | Buy the domain (done early: jathag.com, D-273); 5–10 beta testers lined up | Done | ✅ (D-283) |
| 1.0.5 | CODE | Public launch: announce it (analytics and its Privacy update moved to 0.8.7c, D-283); `noindex`, the Beta notice and the vercel.app forwarding were done early in 0.8.5.B (D-275); waits for 1.0.3's go and the testers' first replies; the lawyer question O-014 moved to v2.0 (D-314) | Live and announced | ⏳ |
| 1.0.6 | YOU + PROJECT | Collect beta feedback; plan v1.1 | Done | ⏳ |
| 1.0.7 | PROJECT | **App building: plan and user flow** (D-297): log the App brief's proposals (A-01 to A-14); framework decision (D-045, Capacitor vs React Native/Expo, WebAssembly support a must); where the engine runs (on the phone, App brief §4); iPhone test route and cost; the user-flow diagram for the Android and iPhone app (every screen and path; was 1.1.4) | You approve | ⏳ |
| 1.0.7.a | PROJECT | App screen designs on the canvas, phone-first, in batches (O-015) | You approve | ⏳ |
| 1.0.7.a1–a14 | CODE | The app, one Claude Code session per sub-step (split may change with the designs): a1 setup, app shell, first Android APK on your phone · a2 phone engine passes the 29-birth JHora tests (was 1.1.3) · a3 offline place search and the birth form · a4 saved charts and navigation · a5 drawn charts and house cards · a6 dashas and period cards · a7 transits and Sade Sati · a8 life areas and Panchanga · a9 readings · a10 settings, theme, About · a11 share, image, PDF · a12 local notifications · a13 polish, accessibility, app size · a14 signed release builds | Each sub-step on your phone | ⏳ |
| 1.0.7.b | YOU + PROJECT | Testing with the beta testers: Android APK; iPhone via TestFlight or another route (Apple Developer Program US$99/yr) | Testers' feedback in | ⏳ |
| 1.0.7.c | CODE | Fixes and changes from 1.0.7.a and 1.0.7.b | Merged | ⏳ |
| 1.0.7.d | YOU + PROJECT | Store readiness: store accounts (Google US$25, Apple), listings, privacy labels, Google Play's closed-test rule | Ready to submit | ⏳ |
| 1.0.7.e | YOU | Swiss Ephemeris licence decision before any store build reaches others (App brief §6, A-13) | Decided | ⏳ |

Marketing of the English web app may start any time after 1.0.5 (D-084). SEO/AEO and social media (Instagram) are planned in a separate, parallel chat after v1.0 (O-009); their technical groundwork goes into v0.4 and the 1.0.1 audit.

## v1.1 — Feedback fixes, compare charts, accounts, approximate time

| Step | Who | What | Done when | Status |
|---|---|---|---|---|
| 1.1.1 | YOU + PROJECT | Sort beta feedback into fixes | List agreed | ⏳ |
| 1.1.2 | CODE | Beta feedback fixes | Merged | ⏳ |
| 1.1.3 | CODE | App groundwork: the engine runs inside a phone with no internet (Swiss Ephemeris WebAssembly, D-069) and passes the 29-birth JHora tests there; a feasibility check, no app | Tests pass on the phone engine | ⏭ moved to 1.0.7.a2 (D-297) |
| 1.1.4 | PROJECT | Detailed user-flow diagram of the web site and the phone app (every screen and path), first of the spread-out app design steps (D-167) | You approve | ⏭ moved to 1.0.7 (D-297) |
| 1.1.5 | CODE | **"Compare charts"** frosted card (2–3 charts side by side, chosen from dropdowns; links between them such as vargottama highlighted), D-160, D-167 | Merged | ⏳ |
| 1.1.6 | PROJECT | Accounts plan (O-008): sign-in options (email, Google, Apple, phone number, maybe Facebook), costs, privacy and DPDP rules, what is stored | You decide | ⏳ |
| 1.1.7 | CODE | Accounts: sign-in, profiles and charts saved and synced; moving browser-saved profiles into an account | Merged; tested on phone + desktop | ⏳ |
| 1.1.8 | PROJECT | Plan scope for Learn (v1.4–v1.6) and Indian languages (v1.7–v1.9). **Reminder (O-011):** the founder wants Learn behind sign-in; discuss the middle path first (Learn free to read so search engines and AI answers can find it, sign-in adds the user's own chart to it) | You approve | ⏳ |
| 1.1.9 | — | ~~Share button~~ moved to **0.8.7a** (D-283); stored short links or custom links (jathag.com/name) only with accounts (O-008, O-018) | — | ⏭ |
| 1.1.10 | PROJECT | **Reminder: Bhava Chalit chart** (D-283, on hold): houses from the exact Lagna degree; settle the house boundaries by matching JHora's Bhava Chalit (founder checks JHora), facts only (readings stay whole-sign), a note that readings use the Rasi houses; calculation verified against JHora, then shown in the second-chart list and the PDF divisional charts | Founder decides | ⏳ |
| 1.1.11 | PROJECT | **Reminder: deeper analytics** (O-019, D-289): counting button presses and steps (made a chart, shared, downloaded) and longer history; decide Vercel paid vs Umami Cloud free with real numbers; Privacy update and notice | Decided | ⏳ |
| 1.1.12 | PROJECT → CODE | **Approximate birth time** (was 0.8.1, moved after launch, D-297): results for a time range (certain vs uncertain facts with their windows, dasha date ranges, each possible Lagna as a labelled chart; D-106, D-107, D-111, D-112, D-258 Q3); the two "Coming soon" time choices become active; `/api/chart/range` back on (review before merge, D-291) | You test "Morning" for a known birth | ⏳ |
| 1.1.13 | PROJECT | **Reminder: domain email hello@jathag.com** (founder, D-299): Gmail stays through launch; at v1.1 decide whether to move the contact address to the domain (Zoho Mail; it changes the Privacy and About texts, so review before merge, D-291) | Decided | ⏳ |
| 1.1.14 | PROJECT | **Reminder: saved-chart export and import** (D-298, D-299): a file to move saved charts between browsers; decide together with accounts (O-018), which may replace it | Decided | ⏳ |

## After v1.1 (steps are detailed when we get there)

| Milestone | What | Rough steps | Status |
|---|---|---|---|
| **v1.2** | Extra calculation options | The app designs, framework decision, phone engine and test builds moved into 1.0.7 (D-297). Left here: the extra calculation options moved out of v1 (D-131): True node, Raman and KP ayanamsas, each reference-tested before it is offered (website and app) | ⏳ |
| **v1.3** | Sign-in inside the app | The remaining screens and the test builds for friends moved into 1.0.7 (D-297). Left here: sign-in inside the app (same account as the web, after 1.1.7) and any app screens still open | ⏳ |
| **v1.4** | Basic Learn | Scope (decided after v1.1) → write → build, on web and mobile | ⏳ |
| **v1.5** | Basic Learn, more detail | Every chart term and detail: what it means and how it is calculated | ⏳ |
| **v1.6** | Interactive Learn | Simple, intuitive interactive explanations driven by the engine: how a chart is derived, how planets move between boxes, mahadasha and antardasha | ⏳ |
| **v1.7** | Indian languages, first version | Secondary-language setting (Hindi, Kannada, Telugu, Malayalam, Bengali or Tamil; off by default) showing chart terms next to the English → option to make an Indian language primary with English always secondary. Method decided after v1.1 | ⏳ |
| **v1.8** | Indian languages, step by step | Complete the interface and readings language by language | ⏳ |
| **v1.9** | Language verification | Reconciliation process and checkpoints so every term, translation and reading is correct in every language (native-speaker review) | ⏳ |
| **v2.0** | **Full launch** | Web and iOS/Android apps live in the App Store and Play Store; store accounts (Apple US$99/yr, Google US$25); marketing push | ⏳ |

- Revisit the Swiss Ephemeris licence and hosting plan if Jathag ever earns money (D-006, D-043).
