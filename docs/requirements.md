# JATHAG – REQUIREMENTS DOCUMENT (WEB v1)

Version 1.58 · 2026-12-15 · Source of truth together with the Product Brief and the Decisions Log. Where this document and the brief disagree, this document wins (it reflects later decisions). Every requirement has an ID (e.g. FR-CALC-03) so handoffs and tests can point to it.

Each requirement is tagged with the milestone that delivers it (see §14). How to read priorities: **"Must"** = required for the v1 beta launch. **"Should"** = wanted in v1, can slip to v1.1 if it blocks launch. **"Later"** = explicitly not in v1.

---

## 1. Purpose of web v1

A free, ad-free, private-by-default web app that turns a person's birth details into an **accurate** Vedic birth chart (verified against Jagannatha Hora) and explains it in short, modern, constructive language. Calculation accuracy is the main focus; interpretations are basic in v1.

## 2. Users

- **Primary:** curious people aged 16+, from late teens upward, with no astrology training; in India and the Indian diaspora (US, UK, Gulf, Singapore, Australia, Canada, etc.).
- **Secondary:** hobbyists who want to check settings and numbers (served by the hidden "Advanced" toggle).
- **Implication:** plain language everywhere; technical terms (e.g. "Navamsa") always come with a one-line explanation; foreign time zones and daylight saving must work perfectly.

## 3. Product principles (apply to every feature)

1. **Accuracy first.** Same inputs + same settings = same result, always. Any change to the engine must pass all reference tests.
2. **Calculation and interpretation are separate.** The engine produces numbers and facts; the content layer turns facts into words. Neither contains the other's logic.
3. **Show your working.** Every interpretation has an "i" button showing which chart factors produced it.
4. **Honest about uncertainty.** Approximate birth times show what is certain vs uncertain.
5. **Constructive, never fear-based.** No fear-selling, no remedies, no doom.
6. **Private by default.** No accounts; nothing about the user stored on our servers.
7. **Calm and trustworthy ("Still Water", D-126).** Spacious; warm paper or deep ink blue with one gold accent; no clutter, no ads, no flashing; motion only as feedback. Visual rules live in `docs/design/design-spec.md`.

---

## 4. Birth input and profiles

| ID | Requirement | Priority |
|---|---|---|
| FR-IN-01 | Input form: Name (free text, used as the profile name; not required and not marked optional; left empty, the chart is still calculated and the profile is called "My chart"; never sent to the server; D-129, D-134), Date of birth, Time of birth, Place of birth, Chart style. No heading on the form card (D-134). | Must |
| FR-IN-02 | Date range supported: 1 Jan 1800 – 31 Dec 2100. Dates outside are rejected with a clear message. | Must |
| FR-IN-03 | Time of birth has four modes: (a) **Exact** time (hour, minute; seconds optional under Advanced settings) — the main form asks for this; the approximate modes are offered **only under Advanced settings** (D-106, D-134): (b) **Custom range** (from–to, e.g. 07:00–08:00); (c) **Preset (part of day)** — Morning 6 am–12 noon, Afternoon 12 noon–4 pm, Evening 4 pm–8 pm, Night 8 pm–6 am (next day), as shortcuts inside the range choice (D-129); (d) **Don't know** (whole day). Worded "I know the exact time" / "I know roughly when" / "I don't know the time". Until 0.8.1 the approximate choices are shown switched off with a "Coming soon" tag (D-132); **from 0.9.7a (D-299) the whole "How sure are you of the birth time?" block is hidden until 1.1.12**, exact time being the only mode. No "Not sure of the exact time?" link on the main form (D-134; to be reconsidered in 0.8.1). | Must |
| FR-IN-04 | Place search with type-ahead suggestions, starting at 3 characters. Each suggestion shows "Place, District, State, Country" (e.g. "Kumbakonam, Thanjavur, Tamil Nadu, India") to disambiguate duplicates: plain names without accents, repeats collapsed, the words "District"/"Division" dropped. Suggestions are ordered: places in India first (matched on all names, incl. old names, e.g. "Bombay" → Mumbai), largest population first; then places outside India (matched on their main name only), largest first; ties: cities and city neighbourhoods before villages, then alphabetical (e.g. "che" → Chennai first). (D-087, D-088) | Must |
| FR-IN-05 | Place coverage: every populated place in India in GeoNames (cities, towns, villages, neighbourhoods, including abandoned and historical places) plus worldwide places with population ≥ 500. Every populated place worldwide does not fit the free plan (D-087). | Must |
| FR-IN-06 | After a place is chosen, show its latitude, longitude and time zone in small text (expanded in advanced mode) so users can sanity-check. | Should |
| FR-IN-07 | Advanced settings → "Enter coordinates yourself", for places not found: latitude and longitude in **DMS** (degrees, minutes, seconds with N/S and E/W; the default; N and E pre-selected; an empty minutes or seconds box counts as 00) or **DD** (decimal degrees, negative = South/West) (D-142, D-143). **No time-zone field:** the chart server works out the IANA zone from the coordinates (offline) and applies the same clock rule as a searched place, incl. the India defaults (D-146, D-147); the offset used is shown on the chart page; profiles saved with a typed offset before 0.5.2.1 keep it until edited. The chart page names the spot "Near <place>" (nearest place in the index within 50 km), otherwise shows the coordinates (D-144). While used, the place search and the "Which clock?" choice step aside; closing Advanced settings turns coordinate entry off, keeping the typed values (D-148). | Must |
| FR-IN-08 | Input validation with friendly messages (e.g. missing place, impossible date like 31 Feb). | Must |
| FR-IN-10 | "Chart style": South Indian / North Indian as two option cards with small chart icons (plain label, not a question, D-134). First chart ever: South Indian pre-selected. After that: the user's last choice is pre-selected. Always visible and editable on the form; the chart page's South/North switch changes the same remembered choice (FR-CH-06, D-143). | Must |
| FR-IN-09 | **"Which clock?" for births in historical-clock windows (D-082).** Windows: anywhere in India before 1906-01-01 (IST or not sure / the town's own local time); Mumbai City + Mumbai Suburban 1906-01-01 – 1955-12-31 (IST or not sure / Bombay local time UTC+4:51); West Bengal 1906-01-01 – 1948-12-31 (IST or not sure / Calcutta local time UTC+5:53:20); anywhere in India 1941-10-01 – 1942-05-14 (IST or not sure / War Time UTC+6:30); anywhere in India 1942-09-01 – 1945-10-14 (War Time or not sure, UTC+6:30, pre-selected / IST UTC+5:30; D-086); overlaps offer all options (D-090). Default: "IST (or not sure)" (UTC+5:30), except "War Time (or not sure)" in 1942-09-01 – 1945-10-14. **From 0.4.6 (D-134):** a small circled "i" next to the date (black / ivory, D-092) shows the situation-specific note for every window and links to the choice, which sits **inside Advanced settings** and appears there only when it applies; the chart is calculated with the default unless the user changes it. No "i" and no choice outside these windows. | Should |
| FR-IN-11 | **Typed date and time (0.9.7a2, D-299; design spec §5.2):** in the home form, the details pop-up and Edit details, Day, Month, Year, Hour and Minute are typed boxes (placeholders DD, MM, YYYY, HH, MM) with the number keypad on phones, each moving to the next box when full. The Month box takes a number (8 or 08) or letters that filter the months ("J" → Jan, Jun, Jul) and opens the list "01 Jan" … "12 Dec" on a click or tap; a chosen month shows "08 · Aug"; on phones it shows the number keypad and the list on tap. 12-hour: Hour 1–12 with AM \| PM; 24-hour (FR-SET-05): Hour 0–23, no AM/PM. Errors "Day goes from 1 to 31.", "Please choose a month from the list, or type 1 to 12.", "Hour goes from 1 to 12." / "Hour goes from 0 to 23.", "Minutes go from 0 to 59."; all other checks (FR-IN-02, FR-IN-08) unchanged. **Built in 0.9.7a2.1 (D-305):** saved charts and share links keep their stored time format; the same values typed give byte-identical chart requests. | Must |
| FR-PROF-01 | Profiles saved in the browser (local storage). Unlimited profiles. Each has a user-given name. | Must |
| FR-PROF-02 | Profile list: view, open (the card's upper part or the Open button), edit (re-calculates), delete (with a confirmation inside the card that a click outside cancels; "Keep it" emphasised, Delete in red); "New chart" on this page opens the birth form in a pop-up (D-181, design spec §11). | Must |
| FR-PROF-03 | Clear notice: "Profiles are saved only in this browser. Clearing browser data removes them." | Must |
| FR-PROF-04 | Settings (chart style, theme, advanced options) saved in the browser. | Must |
| FR-PROF-05 | **Accounts (v1.1):** sign-in with email, Google, Apple, phone number, and maybe Facebook; users save profiles and charts and see them on any device. Cost, privacy and provider details decided at the start of v1.1 (O-008, D-084). | Later (v1.1) |

## 5. Calculations (the engine)

All calculations use Swiss Ephemeris (AGPL). The engine is a standalone TypeScript package with **no UI code**, version-numbered; every output includes the engine version and the settings used.

### 5.1 Core positions

| ID | Requirement | Priority |
|---|---|---|
| FR-CALC-01 | Convert local birth date/time + place to UTC using the IANA time zone database with historical offsets (incl. Indian War Time 1942–45, foreign daylight saving rules), or using an explicit UTC offset given to the second (the "Which clock?" answer, FR-IN-09, or an offset saved with a profile before 0.5.2.1, FR-IN-07). For typed coordinates the IANA zone is found from the coordinates (FR-IN-07). | Must |
| FR-CALC-02 | Sidereal longitudes (Lahiri default) for the 9 grahas: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu (Ketu = Rahu + 180°). | Must |
| FR-CALC-03 | For each graha: sign, degree within sign (deg/min/sec), nakshatra, pada, nakshatra lord, retrograde status, speed. | Must |
| FR-CALC-04 | Dignity for each graha: exalted, debilitated, moolatrikona, own sign, or neutral/friend/enemy sign (natural relationships), from a fixed, documented table. | Must |
| FR-CALC-05 | Ascendant (lagna): sign, degree, nakshatra, pada. | Must |
| FR-CALC-06 | Houses: whole sign (house 1 = lagna sign). Each house: sign, lord, occupants. | Must |
| FR-CALC-07 | Navamsa (D9) placement for lagna and all grahas. | Must |
| FR-CALC-08 | Aspects: classical graha drishti only (all → 7th; Mars + 4th, 8th; Jupiter + 5th, 9th; Saturn + 3rd, 10th). Output: which planets aspect which houses and which planets. No Rahu/Ketu aspects. | Must |
| FR-CALC-09 | Combustion (planet too close to the Sun) flag, using a documented standard set of orbs. | Should |
| FR-CALC-10 | **Divisional charts (v0.6, D-167):** all 16 Shodashavarga charts — D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, D60 — plus the additional D5, D6, D8, D11, for lagna and all grahas, using the methods of the founder's JHora export (D-070), reference-tested against the JHora answer key (signs exact). Built in 0.6.1.1–0.6.1.3. | Must (v0.6) |
| FR-CALC-11 | **Panchanga at birth (v0.9):** tithi (with paksha), vara (weekday, sunrise-based as in JHora), nakshatra, yoga, karana — reference-tested against JHora. Also (0.9.3.1, D-205) the lunar month (amanta masa, with adhika / nija) and the year of the 60-year cycle (samvatsara, from Ugadi), as JHora counts them, reference-tested. | Must (v0.9) |

### 5.2 Timing

| ID | Requirement | Priority |
|---|---|---|
| FR-TIME-01 | Vimshottari Mahadasha sequence from birth for 120 years, with dasha balance at birth based on the Moon's position in its nakshatra. Year length 365.25 days (configurable). | Must |
| FR-TIME-02 | Antardasha (Bhukti) within every Mahadasha. | Must |
| FR-TIME-03 | Pratyantardasha within every Antardasha. | Must |
| FR-TIME-04 | Exact start and end date for every period (date precision in UI, on the birth place's clock with a short note saying so, D-097; full timestamp in data). The timeline starts at the true start of the mahadasha running at birth; periods that ended before birth are marked (D-096). | Must |
| FR-TIME-05 | "Current period" at all three levels for the moment of calculation (passed to the engine as an input, D-096); "coming up" = the next start at each level. | Must |
| FR-TIME-06 | Timing-window definitions: Short-term = Pratyantardasha, Medium-term = Antardasha, Long-term = Mahadasha. | Must |
| FR-TIME-07 | Life-area windows (simple rule): a period is flagged for a life area when its ruling planet rules or occupies that area's house(s). Each flag says why in words ("Rules this house", "Sits in this house") and one "i" beside the list explains the rule (D-255). | Must |
| FR-TIME-08 | Transit-combined life-area windows (e.g. dasha + Jupiter transit). | Later |

### 5.3 Transits

| ID | Requirement | Priority |
|---|---|---|
| FR-TRAN-01 | Current sidereal positions of all 9 grahas (for "now"). | Must |
| FR-TRAN-02 | Each current planet's house counted from natal Moon (gochara) and from natal lagna. | Must |
| FR-TRAN-03 | Sign-change (ingress) dates for Saturn, Jupiter and Rahu/Ketu: the most recent one and the next ones for the coming 10 years. Every crossing is listed, including back-and-forth crossings while a planet is retrograde, each marked as enters / moves back / enters again (D-099). | Must |
| FR-TRAN-04 | Sade Sati: all past, current and future periods from birth to 120 years after birth (Saturn transiting the 12th, 1st and 2nd from the natal Moon sign), with phase (rising/peak/setting) and dates. Each period is continuous from Saturn's first entry into the 12th to its final exit from the 2nd; each phase starts at Saturn's first entry into its sign; retrograde dips are listed inside the period; a period already running at birth is marked (D-099). | Must |
| FR-TRAN-05 | Retrograde stations of transiting planets. | Later |

### 5.4 Approximate birth time

| ID | Requirement | Priority |
|---|---|---|
| FR-APX-01 | For range/preset/unknown time, the engine scans the full range and finds every moment a time-sensitive value changes (lagna sign, lagna nakshatra, D9 lagna, Moon nakshatra, Moon pada, Moon sign, dasha balance). | Must |
| FR-APX-02 | Output separates **certain** facts (same across the whole range) from **uncertain** ones, listing every possible value with the time sub-range it applies to (e.g. "Ascendant Leo if born before 07:42, Virgo after"). | Must |
| FR-APX-03 | Dasha dates for uncertain times shown as ranges (earliest–latest start date). | Must |
| FR-APX-04 | UI never presents a single "best guess" chart as if it were exact; all uncertain items carry a visible marker. | Must |

### 5.5 Settings that affect calculations

| ID | Requirement | Priority |
|---|---|---|
| FR-SET-01 | Defaults: Vedic, Sidereal, Lahiri, Rasi D1 + Navamsa D9, Vimshottari, Whole sign, Mean node, 365.25-day year. | Must |
| FR-SET-02 | Advanced toggle (hidden by default) exposes only options we verify (D-131): ayanamsa Lahiri, Mean node and whole-sign houses (shown as fixed values, for transparency); dasha year length 365.25 days (default, reference-tested) with 360 and 365.2422 as choices (marked "not checked against reference charts"); seconds in time input; manual coordinates; approximate birth time (FR-IN-03, D-106, D-129). **Since 0.8.2 (D-295; design spec §12):** the Settings page holds birth chart format, theme and, behind a "Show advanced options" chevron row, Lahiri, Mean node and Whole sign as fixed values and the dasha year choice, one setting for this browser; "(default)" beside the defaults in the advanced part; no "checked" words on that page; seconds stay on the form only; "Reset all settings" asks first and never changes the theme, the birth chart format or saved charts. | Must |
| FR-SET-04 | **More calculation options (v1.2, D-131):** True node; Raman and Krishnamurti (KP) ayanamsas. Each is reference-tested against JHora before it is offered. | Later (v1.2) |
| FR-SET-03 | Every chart screen and download shows the settings used in small text. **Since 0.8.2 (D-295; design spec §12.1):** any calculation setting that is not the default is named on every chart (a notice at the top of the chart page and in the settings line at the bottom), on the chart image and in the PDF (page 1 and the settings page), saying "not the default" and, for the dasha year, "not checked against reference charts"; a share link carries it only when it is not the default. | Must |
| FR-SET-05 | **Time format (0.9.7a2, D-299; design spec §12):** "Time format: 12-hour \| 24-hour" on the Settings page, default 12-hour, saved in this browser, kept by Reset. It sets how times are typed (FR-IN-11) and shown everywhere: the details line, the chart centre, saved charts, Panchanga times, the chart image and the PDF. A display preference: no "not the default" notice (FR-SET-03) and not carried in share links. Read before the page paints, so no time shows in 12-hour first (D-305). **Built in 0.9.7a2.2.** | Must |

### 5.6 Calculation API

| ID | Requirement | Priority |
|---|---|---|
| FR-API-01 | A server endpoint receives birth inputs + settings and returns all calculation results as structured data. | Must |
| FR-API-02 | The server does not store, log or forward birth inputs. Request logging must exclude birth details. | Must |
| FR-API-03 | Response time: under 2 seconds for an exact-time chart; under 5 seconds for a full-day "don't know" scan (target, measured on production). | Should |

---

## 6. Screens and features (web app)

### 6.1 Global

| ID | Requirement | Priority |
|---|---|---|
| FR-UI-01 | Responsive: works well from 360 px phones to large desktops. Mobile-first layout. | Must |
| FR-UI-02 | Dark and light mode; **default Light** (D-181; was the device setting); the user switches with the light/dark toggle in the header's settings menu (remembered). Dark = deep ink blue + soft gold + ivory text. Light = warm paper + near-black ink + deep gold (#76560F) with white text on gold fills (D-127). Theme choices on the Settings page: Light / Dark / Match device; the settings menu has a two-way Light / Dark toggle. All colours, type, spacing and corners come from the Design System "Still Water" (D-126 to D-128), stored in `docs/design/tokens.json` and specified in `docs/design/design-spec.md`. | Must |
| FR-UI-03 | ~~"Beta" label visible in the header.~~ Removed by D-275: no "Beta" label, band or text anywhere on the site, the image or the PDF. | Must |
| FR-UI-04 | Footer: **About Jathag · Report an issue · Source code** (AGPL link), the line "Open source (AGPL-3.0).", and "Made by Adithya" with "Adithya" underlined, linking to https://yoloadithya.com (D-068). FAQ, Privacy, Terms of use, Disclaimer and Sources & credits live inside the About page (D-221, D-222, D-226, D-227). | Must |
| FR-UI-05 | Every interpretation block has an "i" button opening a pop-up: which factors produced it (e.g. "Saturn is in your 7th house."); no per-reading citations and no link to Sources and credits (D-220, D-232; the link removed by D-252). Not on the three blocks of "Your chart in words", whose fact tiles already say it (D-251). | Must |
| FR-UI-07 | Header (one line, sticky): the logo Mark beside the wordmark, one link to home (since 0.8.5.C, D-278; no Beta badge since 0.8.5.B, D-275). Desktop: New chart, Saved charts, About and a Settings button (no FAQ link since 0.8.4.2.A, D-268; `/faq` still opens the About page at the FAQ) (Learn hidden until v1.4). Phones: a Settings button and the menu button; the menu holds the same links, and its bottom links match the footer. The Settings button opens a small menu under it with the light/dark toggle and an "Advanced settings" link to the Settings page; no separate theme button (D-181, design spec §4). | Must |
| FR-UI-08 | Hover highlight: on pointer devices, the border of every outer card/box turns the accent colour on hover (subtle transition); inner cards don't react; the same highlight appears when keyboard focus is inside the card (D-066). | Must |
| FR-UI-09 | Minimal numbering: no decorative numbers; hierarchy shown through headings, subheadings, spacing and type; numbers only where meaningful (D-067). | Must |
| FR-UI-10 | Background stars in both themes: random four-point gold stars at low opacity, behind everything, never behind card text, no clicks, hidden from screen readers (D-065, D-117, D-118); **since 0.6.3.4 (D-213)** a few stars at a time twinkle (about twice their size and brightness over about 2 s and back), off with reduced motion. | Must |
| FR-UI-06 | **"Report an issue"**: from 0.9.5 a footer link on every page opening a small pop-up (InfoPopup behaviour) with the contact address, a mailto link and "Copy email address" (D-226); from 0.9.7a its line reads "Found a mistake, or have a concern or complaint? Email us. We read every message." (D-299; the 30-day reply stays in the Privacy text). No link on the reading cards: the footer (and phone menu) link is the only one (D-271, supersedes D-035). | Must |
| FR-UI-11 | **Contents panel** on long pages (the chart page): on desktop a slim column of short dashes at the left (current one brighter) that opens a "Contents" card; on phones and tablets a round icon button at the bottom right that opens the same list as a bottom panel; the current section follows the scroll (D-138, D-139; replaces the chips and dot rail of D-125/D-127). | Must |
| FR-UI-12 | **Motion as feedback, at most six kinds** (the sixth: detail cards growing from where they were opened, D-154): content fades up once as it scrolls into view, hover grow on buttons and chips, sliding fill on toggles, openers with a drawn gold underline, progress bars filling on view; 150–400 ms ease-out, no bounce; everything respects reduced-motion and the page is readable without JavaScript (D-125, D-127); two decorative exceptions, both behind everything and off with reduced motion: a rare, faint shooting star (D-164; about 3 s and three times the distance since D-213) and twinkling background stars (D-213). | Must |
| FR-UI-13 | **One-line "what this is"** under each section heading and for each chart type and Panchanga part: knowledge first, wit second (D-125). | Must |
| FR-UI-14 | **Section divider:** a hairline with one small gold star between sections, fading in once (D-126, D-127); the star is the logo's Star since 0.8.5.C (D-278). | Must |
| FR-UI-18 | **Logo (D-278):** the Mark (eight-point star with four dots) and the Star (small version) in `accent`; on the tab and home-screen icons (Star on an ink tile), in the header and the footer, as the divider star, beside the "Jathag" title of the image and the PDF cover, and on the share preview image (1200 × 630, shown when a jathag.com link is shared). The logo files are © Jathag. All rights reserved. (not AGPL). | Must |
| FR-UI-19 | **Phone chart page (0.9.7b, D-309; design spec §6.14):** below 640 px the section pills are tabs: one section on screen at a time, "Next: {section} ›" at the end of each tab but the last, Back closes an open card first, otherwise leaves the page (tab changes add no history entry, D-312); swiping left or right on the content moves to the next or previous tab; the current pill always matches what is on screen and the bar is fully solid. Tablets and computers keep the one long page. | Must |
| FR-UI-15 | **About page and FAQ page** (own pages; About linked from the footer and the menu; FAQ answers collapsible, each question linkable) (D-125). | Must (v0.9) |
| FR-UI-16 | **Fixed card headers (D-197, D-198):** every frosted detail card (house, period, Sade Sati, transit) keeps its top row fixed while its content scrolls; period, Sade Sati and transit cards show the status as a chip beside the title and no eyebrow line; the house card's row is its house dropdown and its title is the life area. Pop-ups with the birth form close on an outside click and keep what was typed while the visitor stays on that page. Design spec §5.3, §7.4, §9, §11. | Must |
| FR-UI-17 | **Pop-ups for typing stand apart (D-213):** the birth-form pop-ups (New chart on Saved profiles, "Make your own chart" on the sample chart, "Edit details" on the chart page) dim the rest of the page (about 20% in light mode, 30% in dark) and carry a visible shadow above and below; **since 0.6.3.4.A (D-216)** every other pop-up (house, period, Sade Sati, transit and guide cards) dims the page the same way, never twice when cards stack. "Edit" on Saved profiles opens the edit pop-up on that page; the chart opens only after "Update chart". | Must |

### 6.2 Home page (B2 design, one screen, no onboarding screens)

| ID | Requirement | Priority |
|---|---|---|
| FR-HOME-01 | One screen, layout per design "B2 — Split screen" (Decisions D-048): desktop = left hero card + right form card. **Phone order (D-064):** short intro (Indian-language words + tagline) → the birth form → the "What you'll get" cards below the form. (The Coming Soon page, which has no form, shows the hero first.) **Since 0.9.8 (D-292):** three sections between header and footer on every screen size: the hero with the form, the feature section (FR-HOME-07), the questions section (FR-HOME-06); phones: intro → form → feature section → questions. | Must |
| FR-HOME-02 | Left hero: Indian-language words for "birth chart" (Hindi, Bengali, Telugu, Tamil, Kannada, Malayalam), the tagline "Know your chart, not just your sign.", a one-sentence intro, and three items (An accurate chart · Your life timeline · Plain-language explanations), without decorative numbers (D-067); since 0.8.4.2.A no visible "What you'll discover" label (D-268). **Since 0.9.8 (D-292):** the three items and their line leave the hero (the line moves to the feature section); on wide screens the "Sky right now" card (FR-HOME-08) sits under the intro. | Must |
| FR-HOME-06 | **Questions section** (D-268, D-269 as "Good to know"; this row was also numbered FR-HOME-05 until v1.50): the last home section, above the footer: the five "Getting started" questions of the About FAQ (same text, same openers, one open at a time) and a link "More questions and answers ›" to the FAQ. **Since 0.9.8 (D-292):** heading **"Let's clear things up"**; the questions as separate rounded rows in a narrower left column; on wide screens a panel "From the sample chart" on the right with three overlapping cards (Right now, Your birth day, Sade Sati) that float continuously (still with reduced motion); phones and tablets: questions only (design spec §5.5). **From 0.9.7a.1.B (D-303):** a "Make your own chart ↑" button beside "More questions and answers ›" (to the form, focus in its first box), and "Explore the sample chart ›" under the sample panel on wide screens. | Must |
| FR-HOME-07 | **Feature section** (D-292): heading "Everything your chart holds, made clear" and the line "No complicated terminology. No dramatic predictions. Just a clear look at what your chart shows."; six cards in mixed sizes, not clickable (hover: border only): An accurate chart (a sample chart slideshow: Rasi and Navamsa, South and North, every 7 s, with a filling timer bar, click to change, click the running bar to stop), Your life timeline (sample Mahadasha bar with today's marker), Plain-language readings (an approved nutshell), Today's sky, Your Panchanga, Private by design; then "Why we built Jathag ›" to About. Values that depend on today are calculated, never fixed. Design spec §5.5. **From 0.9.7a.1.B (D-303):** the "Today's sky" card's symbol is a clear Saturn. | Must |
| FR-HOME-08 | **"Sky right now"** (D-292): on wide screens (from 1024 px) a card under the hero intro: the Moon's nakshatra now, today's tithi with a Moon-phase drawing, Saturn and Jupiter with their sign and next sign-change date, and "The same sky for everyone. Make your chart to see which of your houses it touches." Calculated on our server for the current moment, refreshed at most about once an hour, no place or visitor data; hidden on phones and tablets and when the calculation fails. **From 0.9.7a.1.B (D-303):** the date of the calculation beside the label, the line "The Moon is in {sign}, in the star {nakshatra}", and a Moon drawing that fills only the lit part (faint outline for the dark part, small craters on the lit part). | Must |
| FR-HOME-09 | **Home on phones (0.9.7b.1, D-309; design spec §5.6):** the sample-chart slideshow can be swiped and has ‹ › buttons; the other five feature cards are slim boxes (icon, title, one short line) in one row that scrolls sideways; wider screens unchanged. | Must |
| FR-HOME-03 | Right card: the birth form (FR-IN-01…10) without a heading (D-134), a small "Advanced settings" link directly above the "See my chart" button (it opens inside the card; **called "More settings" from 0.9.7a.1, D-300**: every mention of the form's "Advanced settings" in this document means that panel), and the privacy line "Your details are only used to calculate your chart. Nothing is stored on our servers." under the button (D-092; kept until accounts, then reworded, O-008, D-134). **Wording from 0.6.3.3.1 (D-197; design spec §5.3):** button "Generate my chart", link "Explore a sample chart", privacy line "Your privacy matters. Your birth details are used for chart calculations and aren't saved on our servers.", label "Birth chart format", place hint "Enter the city or town where you were born.", hero and "What you'll discover" lines; header "Saved charts", footer "About Jathag". | Must |
| FR-HOME-04 | No separate welcome or chart-style screens (supersedes the earlier onboarding requirements). | Must |
| FR-HOME-05 | Progress goes live as each step is merged (Decisions D-060). Until the real form exists (v0.2), the right-hand card shows "Coming soon". Until 0.8.5.B: whole site `noindex` + `robots.txt` disallow and a Beta band. **Since 0.8.5.B (D-275): open to search engines** (robots allow, a sitemap, one canonical address https://www.jathag.com; jathag.vercel.app forwards there; personal pages /chart, /profiles, /settings stay noindex) and no Beta band. | Must |

### 6.3 Chart overview (bird's-eye view) — the home screen of a profile

| ID | Requirement | Priority |
|---|---|---|
| FR-OV-01 | Top: name, birth details, settings summary, certainty notice if time is approximate. | Must |
| FR-OV-02 | Rasi chart in the chosen style. | Must |
| FR-OV-03 | Three fact tiles under the chart: Lagna (rising sign), Moon sign, birth star (Moon nakshatra and pada), each with an "i" explaining the term; the Moon is not repeated in the chart centre (D-129). | Must |
| FR-OV-04 | Current Mahadasha / Antardasha / Pratyantardasha with end dates. | Must |
| FR-OV-05 | The contents panel (FR-UI-11) replaces link cards: Birth chart · Right now · Dashas · Life areas · Panchanga · Sade Sati · Transits · Planet positions (D-154; Panchanga from 0.9.3, D-201). | Must |
| FR-OV-06 | **Section order** on the chart page (its own page, opened by "See my chart"): birth details with Edit and Download → birth chart (with the Rasi/Navamsa and South/North switches, FR-CH-06, FR-CH-07) → Right now → Dasha periods → Life areas → Panchanga (from 0.9.3, D-201) → Sade Sati → Transits → planet positions (D-125, D-126, D-129). | Must |

### 6.4 Charts

| ID | Requirement | Priority |
|---|---|---|
| FR-CH-01 | Rasi (D1) and Navamsa (D9), switchable; North and South Indian styles, switchable. Built in 0.5.2 (D-143): D9 houses counted from the D9's own Lagna; (R) in D1 and D9, never on Rahu/Ketu; the page always opens on D1. | Must |
| FR-CH-02 | Drawn as SVG by code; crisp at any size; themed for dark/light. | Must |
| FR-CH-03 | Planet abbreviations; retrograde marked (R); lagna marked. Degrees are not shown inside the chart: the planet table carries them (D-108, kept in the 0.4.3 design). North Indian charts show short sign names (Ari … Pis) instead of sign numbers (D-130); South Indian charts show full sign names (Aries … Pisces) in the box corners (since 0.5.2; 11 units since 0.5.5, D-163). | Must |
| FR-CH-04 | Tap/click any box of the chart (D1 or D9, either style) → its house card (FR-CH-09). Planet details are inside the house card ("More about <planet>" openers); a planet's name in the planet table opens the house card where it sits with its opener open. No separate planet pages and no planet list beside the chart (D-158). | Must |
| FR-CH-05 | **Divisional chart selector (v0.6, D-167):** the right chart's title is a dropdown with every divisional chart in two groups ("Shodashavarga", "Additional charts"), always opening on Navamsa (D-9); choosing one changes only the right chart, shown in the chosen style with its short "what this chart is for" note; phones use "Rasi (D1) \| <chosen chart>" with a small arrow that opens the list. Every box opens a facts-only house card. From 0.6.3.3.2 (D-208) a group "Today's sky", listed first (D-211), holds "Transits (today)": today's planets in their signs with the birth Lagna as the 1st house, each box opening the D1 house card. | Must (v0.6) |
| FR-CH-06 | Chart style switch (South \| North) directly under the chart (on wide screens centred under both charts, D-164); changing it updates the remembered preference shared with the form (D-143). One chart is shown at a time (D-125). South and North, D1 and D9 take exactly the same space, with one caption line above the chart (chart name · date, time · place), so switching moves nothing (D-148). | Must |
| FR-CH-07 | **Chart-type switch directly below the chart:** Rasi (D1) \| Navamsa (D9) as a joined switch identical to the style switch; both span the full chart width and are stacked (chart type on top, style below) on all screens (D-146); selected = filled gold with on-accent text, hover = border + slight grow (D-125). The 16 divisional charts get their own selector in v1.1 (FR-CH-05); this switch holds only D1/D9. On wide screens, where D1 and D9 are shown side by side (FR-CH-12), this switch is not shown (D-164). | Must |
| FR-CH-08 | **An index for every drawn chart** (South and North, D1 and D9, on every page and in downloads): all twelve sign abbreviations with full names and all planet abbreviations, Lagna and (R) (D-130). On the chart page it is part of the **"How to read your chart" guide card** (FR-CH-10), opened from a link under the switches; Signs and Planets clearly separated (D-146, D-158). | Must |
| FR-CH-09 | **House card (D-154, D-155):** a card over the chart page, growing out of the tapped box, about 90% solid with the page behind blurred; a house dropdown, ✕, Esc, Back or outside click to close; the house, what it is about, its sign and lord, planets in it, planets looking at it, its life areas, when it is active (now / next periods of its lord and occupants) and "What this means for you" ("Coming soon" until v0.7). Each planet in the house has a "More about <planet>" opener: what it rules, what it looks at, who looks at it, its own periods, where it is in today's sky, Saturn's Sade Sati (D-158). The 1st-house card also gives the Lagna's degree and nakshatra. Navamsa boxes: facts only, no openers. Design spec §7.4. | Must |
| FR-CH-10 | **"How to read your chart" guide card (D-158, D-161):** a link under the chart's switches opens a frosted card explaining in simple words the boxes, the letters, where the houses start, how to open a house, and the switches, followed by the full index (FR-CH-08). Next to the link, a "Compare charts" button marked "Coming soon" (FR-CH-11). Design spec §6.3, §7.3. | Must |
| FR-CH-11 | **Compare charts (v1.1, D-160):** a wide card showing two or three charts of the same birth (e.g. D1, D9, D10) side by side, each chosen from a dropdown, to read the links between them (e.g. vargottama). Until built, a non-clickable "Compare charts" button with "Coming soon" (removed in 0.9.7a, D-299: nothing is shown until it is built); from 0.5.5.1 the right chart's title is a dropdown holding only Navamsa (D-9) and the line "All other divisional charts are coming soon.", and in v1.1 it lists the divisional charts (D-164, D-165). | Later (v1.1) |
| FR-CH-12 | **Rasi and Navamsa side by side on wide screens (D-164, D-165):** D1 ("your main chart") on the left and D9 ("read alongside your main chart", chosen in a dropdown) on the right, 440 px each, one shared caption, a note under each, the South \| North switch centred under both; narrower screens show one chart at a time with the Rasi \| Navamsa switch. Design spec §6.3. | Must |

### 6.5 Planets

| ID | Requirement | Priority |
|---|---|---|
| FR-PL-01 | Table of all 9 grahas + lagna: sign, degree, nakshatra, pada, house, dignity, retrograde, (combust). | Must |
| FR-PL-02 | Each planet's details open inside the house card where it sits ("More about <planet>", FR-CH-09), not on a separate page (D-158): positions, house, its Navamsa sign (D-162), houses it rules, aspects given and received, its periods, today's sky; the D9 placement is also drawn in the Navamsa chart and its Navamsa house cards; interpretation blocks (planet in sign, planet in house) and "i" buttons there from v0.7. | Must |

### 6.6 Life areas

**One life area per house (D-186 item 9, D-194, 2026-12-03; replaces the ten areas confirmed on 2026-11-20).** The rule is unchanged (D-028, D-104: a planet is linked when it rules or sits in the area's house; Rahu/Ketu by occupation only). Natural significators (karakas) are left to the readings (0.7.5).

| House | Life area | Short name | ID |
|---|---|---|---|
| 1 | Identity, personality & self | Self | `self` |
| 2 | Wealth, family & speech | Wealth | `wealth` |
| 3 | Communication, courage & siblings | Communication | `communication` |
| 4 | Home, mother, property & inner peace | Home | `home` |
| 5 | Intelligence, education, creativity & children | Education | `education` |
| 6 | Health, service, debts & competition (general wellness only + disclaimer) | Health | `health` |
| 7 | Marriage, relationships & partnerships | Relationships | `relationships` |
| 8 | Transformation, shared resources & the hidden | Transformation | `transformation` |
| 9 | Fortune, dharma, higher learning & mentors | Fortune | `fortune` |
| 10 | Career, profession & public reputation | Career | `career` |
| 11 | Income, gains, networks & aspirations | Gains | `gains` |
| 12 | Foreign lands, expenditure, solitude & liberation | Solitude | `solitude` |

| ID | Requirement | Priority |
|---|---|---|
| FR-LA-01 | List of the twelve life areas (one per house), each opening its house card; desktop 4 × 3 tiles, phones the active ones first with "Show all 12 areas" (D-194). No separate life-area pages: the house card is the life-area page (D-246). | Must |
| FR-LA-02 | Each house card assembles basic blocks: house sign, house lord and where it sits, planets in the house, aspects on the house — each block with an "i" button. The karaka (natural significator) block is left out of v1.0 (no approved readings for it; possible in v1.1, D-246). | Must |
| FR-LA-03 | Life-area timing windows (FR-TIME-07) shown on each page under "Periods that touch this area": the Mahadashas and the Antardashas inside them whose planet is linked, in the dasha level colours (gold long-term, teal medium-term; levels also told apart by label); the list runs from today to the end of the next Mahadasha (D-246); it sits in the house card and replaces "When this house is active" (step 0.7.5.4, D-255). | Must |
| FR-LA-04 | The Health area (6th house) carries the wellness disclaimer in its house card (and any later page) and avoids medical claims (D-194). | Must |

### 6.7 Timing

| ID | Requirement | Priority |
|---|---|---|
| FR-TM-01 | All nine Mahadashas (past, current, future) as full-width rows in the chart page's Dasha periods section: length, full dates, the person's ages, status (Done / Now / Next / Later); finished ones dulled, the current one highlighted with a progress bar; no comparison bars and no separate timeline page (D-159). **From 0.9.7a.1 (D-300) the list is folded on every screen size** with a "Show all 9 periods (…)" button: phones (< 640 px) the current Mahadasha and the next two; tablet and desktop at most one finished Mahadasha (the latest) and the three after it, or the current one and the next three when none is finished. | Must |
| FR-TM-02 | Mahadasha → Antardashas → Pratyantardashas, each with exact dates, as frosted period cards: a Mahadasha card lists its nine Antardashas, each opening an Antardasha card that lists its nine Pratyantardashas; each card shows where the period's planet sits and what it rules, and the areas of life it touches by the D-104 rule with the reason (D-159). Design spec §6.5, §9. | Must |
| FR-TM-03 | "Coming up" list: next transitions at each level with dates. | Must |
| FR-TM-04 | Short/medium/long-term labels on levels (Pratyantar/Antar/Maha). | Must |
| FR-TM-05 | Sade Sati and transits in the timeline: Mahadasha and Antardasha cards show any Sade Sati overlapping the period (dates, phase, link to the Sade Sati card), and Antardasha cards list the Saturn, Jupiter and Rahu/Ketu sign changes still to come in the period (from 0.9.7a, D-299: only those inside the Antardasha, from the later of today and its start to its end); no tag on the rows and no toggle (D-186, D-187; replaces "on the same timeline (toggleable layer)", as no timeline strip exists since D-159). Design spec §9. | Must |
| FR-TM-06 | Short interpretation for each Mahadasha (9) and basic one-liners for Antardashas. | Must |

### 6.8 Transits

Transits and Sade Sati are two sections of the chart page, not separate pages (D-130).

| ID | Requirement | Priority |
|---|---|---|
| FR-TR-01 | Today's planetary positions and which house each is in from natal Moon and lagna. Each planet opens a transit card: its houses (links), retrograde, for Saturn, Jupiter and Rahu/Ketu since when and its next sign changes, Saturn's Sade Sati link, its birth house; the five fast planets today's facts only (D-186, L7 A). Design spec §9.2. | Must |
| FR-TR-02 | Sade Sati status card (none / rising / peak / setting, with dates), and every Sade Sati from birth to 120 years as a row (dates, ages, status) opening a Sade Sati card: phases with their signs and houses, Saturn's moves, the dasha periods during it (D-186, D-187). Design spec §6.7, §9.1. | Must |
| FR-TR-03 | Upcoming major sign changes (Saturn, Jupiter, Rahu/Ketu) with dates: the next three, then "All sign changes, next 10 years" one planet at a time (Saturn · Jupiter · Rahu/Ketu switch), one line per sign with its back-and-forth crossings merged (e.g. "Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028") (D-148, D-149). **From 0.6.3.2 (D-191):** shown as "The next 10 years", three stacked strips (Saturn, Jupiter, Rahu/Ketu) with one block per sign, shaded where the planet still crosses back and forth, a Today marker, and a detail box for the chosen sign (your house, the dates, house from the Moon sign, length of stay, a link to the transit card for today's sign); the text lines stay for screen readers. Design spec §6.8. | Must |
| FR-TR-04 | One-line basic meaning per transit. | Should |
| FR-TR-05 | House cards (D1) show which planets pass through the house today, each opening its transit card (D-186). Design spec §7.4. | Must |

### 6.8a Panchanga (v0.9)

| ID | Requirement | Priority |
|---|---|---|
| FR-PAN-01 | A Panchanga section for the birth moment, its own section after Life areas with a contents entry (D-201): five tiles, tithi + paksha, vara (from sunrise, with a line when born before sunrise), nakshatra (with the Moon's pada and sign, D-202), yoga, karana, each showing the value in plain words and an "i" explaining what that part is; the sunrise the day is counted from, on the clock at birth; no auspicious/inauspicious labels, no readings of the values; hora lord and "% left" not shown; a missing Panchanga shows state F. From 0.9.3.1 (D-205) a sixth tile "Month and year" (masa and samvatsara) and a 3 × 2 layout. Design spec §6.11. | Must (v0.9) |

### 6.9 Downloads

| ID | Requirement | Priority |
|---|---|---|
| FR-DL-01 | A "Download" button (named **"Share"** since 0.8.7a, D-284; the downloads live inside it) in the birth details bar opens a pop-up with two separate actions: **"Download image"** (always the chart picture, whatever is ticked) and **"Download PDF"** (a report of what is ticked). PDF rows: Your chart in words · Houses (choose houses) · Dasha periods (choose Mahadashas) · Sade Sati · Transits · Panchanga · Planet positions · Divisional charts (choose charts, FR-DL-12); an "Include readings" switch above them (FR-DL-11); the birth charts, settings used and disclaimer are always included. Ticked at first: Your chart in words, and Sade Sati when one is running now (D-259 to D-261; design spec §13). | Must |
| FR-DL-02 | The image is one PNG (1080 × 1350 px) with the Rasi and the second chart currently shown, in the chosen chart format; the PDF is one A4 file containing the selected sections, readings in full. | Must |
| FR-DL-03 | Generated in the browser (no birth data sent anywhere for the download). | Must |
| FR-DL-04 | Downloads carry Jathag branding (the logo beside the title, D-278), a diagonal "Jathag" text watermark at 8 % (kept, D-278) (on top of the image; behind the text on every PDF page), the settings used, engine version, the date and time (with the UTC offset): when the image was made, and for the PDF the moment the chart was calculated (D-267), a short "Still improving" note (no Beta, D-275) and disclaimer. Always the light theme. | Must |
| FR-DL-05 | File names `jathag_<name>_<ddmmyyyy>.png` / `.pdf` (name in small letters, letters and digits of any script only; empty → `mychart`; sample → `sample`; birth date). Not shown in the pop-up. | Must |
| FR-DL-06 | The pop-up shows the PDF's exact page count, "<n> pages" ("Counting pages…" while it works), worked out by the same layout code as the PDF; it always equals the real page count (tested on the 29 reference births and many tick combinations; D-266, replaces "Up to <n> pages"). | Must |
| FR-DL-07 | Works on iPhone Safari and Android Chrome (real-device check) and desktop browsers (NFR-BRW-01). | Must |
| FR-DL-08 | **Share (0.8.7a, D-283, D-284):** the "Share" button opens a pop-up: (1) **link part**: "Include name" tick (on; hidden when the chart has no name); on phones (touch screens with the phone's share sheet) "Share link" opens the share sheet; elsewhere "Copy link" (→ "Copied"), "WhatsApp" (wa.me) and "Email" (mailto); message "A birth chart on Jathag:" + link, email subject "A birth chart on Jathag", body "Open it here:" + link; (2) image: phones "Share image" + "Download image", elsewhere "Download image"; (3) PDF as FR-DL-04 to 06, phones "Share PDF" + "Download PDF", elsewhere "Download PDF". The sample shares `https://www.jathag.com/chart?sample`. | Must |
| FR-DL-09 | **Chart links carry the chart (D-284):** `https://www.jathag.com/chart#v1.<code>`: the code (after "#", never sent to a server) holds the birth details, place, clock choice, chart settings and, if ticked, the name; versioned so old links keep working; nothing is stored on a server; the settings come from the link, the chart style (South/North) from the viewer. A link that cannot be read shows "This link doesn't work" (FR-DL-10). | Must |
| FR-DL-10 | **A received chart (D-284):** opens as a full chart with all readings, a "Shared chart" tag and **"Save to my charts"** in place of "Edit details"; it is **not** saved until that is pressed; saving makes it an ordinary saved chart (toast "Saved to your charts.", the address becomes its own `?id=`); sent without a name, the title is "Shared chart" (no tag); a broken link: "This link doesn't work" / "It may have been cut short when it was copied. Ask for the link again, or make your own chart." / "Make your own chart". | Must |
| FR-DL-11 | **"Include readings" switch (0.8.7b, D-283, D-286):** at the top of the PDF part, on when the pop-up opens. Off = a facts-only report: each ticked row prints only its facts (Houses as one table; Dasha periods with Antardasha dates and lengths; Sade Sati periods and phase dates; Transits table and sign changes; Panchanga as it is); no readings, nutshells, whole-chart lines, section one-liners or term texts; "Your chart in words" cannot be ticked ("Needs readings"). The PDF's Planet positions table has "Star lord" and "Rules" columns in both modes. The page count stays exact (FR-DL-06). | Must |
| FR-DL-12 | **Divisional charts row (0.8.7b, D-286):** the last PDF row, like Dasha periods (chevron, chips for the 19 charts besides the Rasi in two groups, Select all / Clear, three-state box); unticked at first, the first tick chooses D-2, D-3, D-4, D-7, D-9, D-10, D-12; the chart already on page 1 is shown ticked and locked and not printed twice. The charts print last, four to a page, in the chosen chart format, each with its name and its "what this chart is for" note. | Must |

### 6.10 Settings

| ID | Requirement | Priority |
|---|---|---|
| FR-ST-01 | Beginner settings: chart style, theme. | Must |
| FR-ST-02 | Advanced toggle → calculation settings (FR-SET-02). | Must |
| FR-ST-03 | "Reset to defaults". | Must |

### 6.11 Sources screen (low prominence)

| ID | Requirement | Priority |
|---|---|---|
| FR-SRC-01 | **Sources and credits is a part of the About page** (D-222): its "In short" box on the page, the full text in a pop-up card; reached from the About page, `/sources` and "i" pop-ups; not in the main navigation. | Must |
| FR-SRC-02 | Per-reading classical citations (text, chapter, verse) with our own short summary: **not in v1.0** (D-220 item 5); the readings are written in our own words from the Parashari tradition, and the Disclaimer and Sources and credits say so. The review sheet keeps an internal basis column so citations can be added later. No copied modern translations, ever. | Later |
| FR-SRC-03 | "How we check accuracy" in Sources and credits: ephemeris and settings used, the reference charts (made independently in Jagannatha Hora, named only here, D-225), the known small differences (D-079, D-081, D-083), and how historical Indian clocks are handled (D-082). Text: `docs/content/about-page.md`. | Must (v0.9) |

---

## 7. Interpretation content

| ID | Requirement | Priority |
|---|---|---|
| FR-CONT-01 | Style: matches the Saturn-in-7th sample: simple modern language, an "In a nutshell" line, suitable for 16+. The "whole chart matters" reminder is shown once on screen above a group of readings and written inside sensitive readings only (D-232). Terms (Lagna, nakshatra, Mahadasha, Antardasha, Sade Sati, Rahu, Ketu) are explained once on screen, not inside readings (D-236). Nutshell up to 20 words (D-234). Full rules: `docs/content/style-guide.md` (0.7.1). Lengths (D-220): full readings 60–90 words, short ones 35–55 (each with a nutshell), one-liners up to 25. Transit readings are counted from the Moon sign and say so. | Must |
| FR-CONT-02 | Tone rules: constructive; no fear; no fatalistic predictions ("you will divorce"); no remedies; death and lifespan never mentioned (D-232); doshas are not in v1.0 (D-220); health = general wellness + disclaimer. | Must |
| FR-CONT-03 | Each entry stored as data with fields: ID, factor (e.g. "saturn_house_7"), title, body, nutshell, length type, language, sensitive flag, internal basis note (never shown on the site, D-220), status (draft / founder-approved), version. | Must |
| FR-CONT-04 | v1 inventory (D-220): the 600 core readings (Lagna in 12 signs 12; planets in signs 108; planets in houses 108; house lord in house 144; Moon nakshatras 27; Mahadashas 9; Antardasha one-liners 81; transit one-liners 108; Sade Sati phases 3) plus 108 Mahadasha readings by the house their planet sits in, 21 strong or weak planet readings (7 planets × exalted, debilitated, own sign) and 35 two-planets-together readings (Rahu and Ketu are never together): **764** (D-232). Navamsa and the other divisional charts stay facts only; doshas are not in v1.0; aspects stay as facts. Already written: the divisional-chart notes (D-167) and the Panchanga explanations (v0.9). Yogas, Navamsa and aspect readings come in v1.1. | Must (one-liners may be "Should") |
| FR-CONT-05 | All content written in original words by Claude. **Risk-based review (D-220):** the founder reads the whole pilot, every reading on a sensitive topic (health, marriage and relationships, children, the 8th house, Saturn, Rahu and Ketu, Sade Sati, money troubles) and a random 1 in 10 of the rest of each batch; a separate agent that did not write them checks every reading against the style guide; automated checks on all. No citation required in v1.0 (FR-SRC-02). | Must |
| FR-CONT-06 | Content stored separately from code (`packages/content`), under **"© Jathag. All rights reserved."** (D-223, closes O-003), with its own notice in the repository so it is not read as AGPL; the code stays AGPL-3.0. | Must |
| FR-CONT-07 | Deeper, synthesised readings; per-planet readings for divisional charts other than D1/D9; other languages; AI readings. | Later |
| FR-LANG-01 | **Language-ready architecture (v0.2 onward):** engine returns stable IDs, not names; all UI strings in message files from v0.4; content entries carry a language field (Decisions D-063). | Must |
| FR-LANG-02 | **Indian languages (v1.7 → v1.9, D-084):** optional secondary language (Hindi, Kannada, Telugu, Malayalam, Bengali or Tamil), off by default, showing chart terms next to the English (e.g. "Cancer கடகம்"); option to make one of these the primary language with English always kept as secondary. v1.8 completes it step by step; v1.9 verifies every term, translation and reading with native-speaker checkpoints. Scope and method decided after v1.1. | Later (v1.7–v1.9) |
| FR-CONT-08 | **Learn section (D-084):** basic Learn (v1.4), more detailed (v1.5), interactive (v1.6), on web, iOS and Android. Explains everything shown in the chart: terms, what they mean, how they are calculated, how planets move between boxes, dashas. Scope decided after v1.1. | Later (v1.4–v1.6) |

---

## 8. Privacy, legal and safety

| ID | Requirement | Priority |
|---|---|---|
| NFR-PRIV-01 | No accounts; no birth data stored on servers; profiles only in the user's browser. (Applies until v1.0; accounts in v1.1 change this, rules decided in O-008.) | Must |
| NFR-PRIV-02 | No cookies and no ad trackers (Privacy policy §6). Visits are counted with Vercel Web Analytics only (cookieless, daily-reset hash, page views only, 0.8.7c, D-258, D-289), and every page address is stripped of everything after "?" and "#" before it is sent (only `?sample` kept as a marker). Any cookies, other analytics or advertising added later (D-223 item 4) require an updated Privacy policy and a notice on the site before they go live (Privacy §17), and consent where the law requires it. | Must |
| NFR-PRIV-03 | Privacy policy in plain language explaining exactly what is (not) collected, with an "In short" box, following India's DPDP Act and Rules (notice duties from 13 May 2027) and GDPR-style rights; Grievance Officer: Adithya, jathagapp@gmail.com, replies within 30 days (D-221, D-223). Text: `docs/content/about-page.md`. | Must |
| NFR-LEG-01 | Disclaimer: astrology is a tradition, not a science; calculations only as accurate as the details; readings in our own words, no citations; not medical, mental health, legal, financial or other professional advice (Tele-MANAS line); what Jathag does not do (D-221, D-223). | Must |
| NFR-LEG-02 | AGPL notice + public source link; credits for Swiss Ephemeris (AGPL), GeoNames (CC BY 4.0), time-zone boundaries © OpenStreetMap contributors (ODbL) via timezone-boundary-builder (O-012), IANA tz database, fonts (OFL), in Sources and credits. | Must |
| NFR-LEG-03 | Content licence notice: "© Jathag. All rights reserved." (D-223); the same for the logo files, and Terms of use §7 "Name and logo" (D-278). | Must |
| NFR-LEG-04 | **Terms of use** (D-221, D-223): 18+ or with a parent or guardian; acceptable use; ownership; no warranties; liability capped at what the user paid in 12 months or ₹1,000 for free use; exclusive jurisdiction of the courts in Bengaluru; assignment to a company or LLP allowed. | Must |
| NFR-LEG-05 | **Age:** Jathag is for people aged 18 and over; under-18s use it with a parent or guardian (D-223; readings stay suitable for 16+, D-021). | Must |
| NFR-LEG-06 | **One About page** (D-221, D-222, D-227): About Jathag, FAQ, Privacy policy, Terms of use, Disclaimer, Sources and credits, in that order; each legal part shows its "In short" box and opens its full text in a pop-up card that is only as tall as its text; `/faq`, `/privacy`, `/terms`, `/disclaimer`, `/sources` open About at that part (legal ones with the pop-up open); the privacy line under the birth form links to the Privacy part. | Must |

## 9. Quality (non-functional)

| ID | Requirement | Priority |
|---|---|---|
| NFR-ACC-01 | Accessibility: WCAG 2.2 AA colour contrast in both themes (watch gold-on-ivory in light mode); keyboard navigable with a visible focus ring; touch targets at least 44 × 44 px; reduced-motion respected; charts have text alternatives (the planet table); dasha levels never told apart by colour alone. | Must |
| NFR-PERF-01 | First screen loads in under 3 seconds on a mid-range phone on 4G. | Should |
| NFR-BRW-01 | Works on the latest 2 versions of Chrome, Safari (iOS + macOS), Firefox, Edge, Samsung Internet. | Must |
| NFR-SEC-01 | No secrets (keys, passwords) in the public repository. | Must |
| NFR-SEC-02 | **Abuse limits (D-281, step 0.8.6):** (1) a Vercel Firewall rate-limit rule "API rate limit (0.8.6)": every request whose path starts with `/api/` counts, fixed window, **150 requests per 10 minutes per IP address** (300 from 22:12 to 22:30 IST on 10 Dec 2026, lowered by D-282), then "Too Many Requests" (429) (set by the Project in the dashboard; one rate-limit rule is all the free plan allows); (2) each request stays capped in size, length and run time as today; (3) `/api/chart/range` answers 404 until 0.8.1 gives it a screen; (4) when the site gets a 429 the visitor sees **"Too many requests. Please wait a few minutes and try again."** where the request's error would show (birth form, chart page, place search, typed-coordinates place name), never a blank or a generic error; (5) reviewed with the measured CPU time per chart (about 22 ms on the founder's Mac, D-282): at 150 per 10 minutes one address cannot use the month's free CPU allowance by itself; revisit with real usage after launch. | Must |
| NFR-DET-01 | Determinism: identical inputs + settings + engine version produce byte-identical calculation output. | Must |

## 10. Accuracy and testing

| ID | Requirement | Priority |
|---|---|---|
| TEST-01 | ~25 reference births, designed by Claude, computed in JHora by the founder (Lahiri, Mean node, Whole sign, 365.25) in ONE session that exports everything needed up to v1.0: planet and lagna positions, nakshatra/pada, all 16 divisional charts, Vimshottari dasha (3 levels) and panchanga. Stored in the repository. | Must |
| TEST-02 | Tolerances: longitudes and lagna ±1 arcminute; sign, nakshatra, pada and every divisional-chart sign must match exactly; panchanga elements must match exactly; dasha/bhukti/pratyantar start dates ±1 day. | Must |
| TEST-03 | Tests run automatically on every code change (GitHub Actions, free for public repos). A change that fails any test cannot be released. | Must |
| TEST-04 | Additional automated checks: time zone conversions (incl. War Time and foreign DST), approximate-time scanning, Sade Sati dates, determinism. | Must |
| TEST-05 | Content checks: every factor the engine can produce has an approved content entry (no missing text). | Must |

Reference case coverage (Claude will specify exact births):
1. Modern births in Chennai, Delhi, Mumbai, Kolkata, Bengaluru
2. Indian War Time birth (1943)
3. Pre-independence birth (1930s)
4. Birth near midnight (date boundary)
5. Moon near a nakshatra boundary
6. Lagna near a sign boundary
7. A planet near a sign boundary
8. Rahu near a sign/nakshatra boundary
9. Several retrograde planets
10. Navamsa boundary case
11. Diaspora: USA with daylight saving
12. UK in the 1940s (double summer time)
13. Southern hemisphere (Australia)
14. High latitude (e.g. Toronto/Oslo)
15. Singapore/Malaysia (historic time zone changes)
16. Gulf (Dubai)
17. Birth around 1900
18. Birth around 2005–2010 (teen user)
19. Birth on 29 February
20. Sunrise birth
21–25. Spares for bugs found during development

## 11. Technical architecture (for Claude Code)

- **Repository:** one public GitHub repo ("monorepo") with:
  - `packages/engine` — calculation engine (TypeScript + Swiss Ephemeris). No UI code. Own version number.
  - `packages/content` — interpretation entries as data files + their schema.
  - `apps/web` — Next.js web app (UI, API endpoint, downloads).
  - `data/places` — scripts that turn GeoNames into a compact search index.
  - `tests/reference` — the 25 JHora reference cases and their expected outputs.
  - `docs/` — copies of the brief, requirements, decisions log; `CLAUDE.md` with rules for Claude Code.
  - `docs/design/` — `design-spec.md` (build rules for every screen), `tokens.json` (design values) and `mockups/` (the approved 0.4.3 mockups, reference only) (0.4.4).
- **Swiss Ephemeris in TypeScript:** via an existing JavaScript/WebAssembly binding — Claude Code to evaluate candidates in step 0.2.1 and report licence + accuracy before choosing.
- **Hosting:** Vercel Hobby (non-commercial). Preview link for every change; production on main branch. Each merged step goes live; open to search engines since 0.8.5.B (FR-HOME-05, D-275).
- **Progress tracking:** `PROGRESS.md` at the repo root, updated in every PR (Decisions D-056).
- **CI:** GitHub Actions running all tests on every change.
- **Feasibility checks in v0.2:** (a) Swiss Ephemeris binding runs inside Vercel's server functions; (b) the place index fits Vercel's function size limits.

## 12. Out of scope for web v1

Accounts and sync (v1.1) · payments and ads · offline mode · tarot · compatibility (porutham) · AI readings · Indian languages (v1.7–v1.9) · mobile apps (test builds v1.2–v1.3, public v2.0) · remedies · other house systems · other dasha systems · transit-combined life-area windows · retrograde station alerts · notifications · Learn section (v1.4–v1.6) · per-planet readings for divisional charts other than D1/D9 · True node and other ayanamsas (v1.2, FR-SET-04).

## 13. Definition of done for the v1 beta launch

- All "Must" requirements implemented.
- All reference tests and automated checks pass.
- Founder has approved every screen design and every content entry's tone.
- Tested on real phones (iOS Safari, Android Chrome) and desktop, both themes.
- Privacy, disclaimer, sources and AGPL pages live.
- 5–10 friendly beta testers have used it and critical issues are fixed.

## 14. Milestones (what ships when)

| Milestone | Delivers | Main requirement IDs |
|---|---|---|
| v0.1 Coming soon | Live holding page, repo, CI, auto-deploy, docs + progress tracking, B2-styled Coming Soon | NFR-SEC-01, FR-HOME-05 |
| v0.2 First real chart | Engine core matching JHora; place search; calculation API; minimal B2 form + planet table on the live site | FR-CALC-01…09, FR-IN-04…07, FR-API-01…03, TEST-01…04 |
| v0.3 Timing engine | Dashas (3 levels), transits, Sade Sati, life-area windows, approximate-time scanner | FR-TIME-*, FR-TRAN-*, FR-APX-01…03 |
| v0.4 Design system + app shell | Approved design system and screen mockups; design spec; app shell; full B2 home form; profiles in browser | FR-UI-01…14, FR-HOME-01…04, FR-IN-*, FR-PROF-* |
| v0.5 Chart screens | Chart page in the new order; D1/D9 charts in both styles with index; planets table; house cards with planet details; guide card | FR-OV-*, FR-CH-01…04, FR-CH-06…10, FR-CH-12, FR-PL-* |
| v0.6 Divisional charts + timing screens | All divisional charts (D2–D60 and D5, D6, D8, D11); dasha timeline; transits and Sade Sati | FR-CALC-10, FR-CH-05, FR-TM-*, FR-TR-* |
| v0.7 Interpretations | Style guide; 764 approved entries; "i" pop-ups; life-area pages | FR-CONT-*, FR-UI-05, FR-SRC-*, FR-LA-* |
| v0.8 Approximate time, settings, downloads | Beginner/advanced settings (certain/uncertain UX moved to v1.1, step 1.1.12, D-297); PNG/PDF downloads; About and Privacy text fixes (report-an-issue stays in the footer, D-271) | FR-APX-04, FR-SET-*, FR-ST-*, FR-DL-*, FR-UI-06 |
| v0.9 Panchanga + legal | Panchanga calc + card; privacy, disclaimer, about, FAQ, credits, content licence | FR-CALC-11, FR-PAN-01, FR-UI-15, NFR-PRIV-*, NFR-LEG-* |
| v1.0 Beta launch | Quality pass; domain; `noindex` removed (public launch, English web app); then the phone app planned, designed, built and tested (step 1.0.7, D-297) | NFR-ACC-01, NFR-PERF-01, NFR-BRW-01, §13 |
| v1.1 | Beta feedback fixes; Compare charts; accounts (sign-in, saved profiles and charts); approximate birth time (1.1.12, D-297; the Share button shipped in 0.8.7a; app groundwork moved to 1.0.7) | FR-CH-11, FR-PROF-05, FR-APX-01…04 |
| v1.2 | More calculation options (the mobile test build and framework decision moved to 1.0.7, D-297) | FR-SET-04 |
| v1.3 | Sign-in inside the app (the test version for friends moved to 1.0.7.b, D-297) | — |
| v1.4 | Basic Learn | FR-CONT-08 |
| v1.5 | Basic Learn, more detail | FR-CONT-08 |
| v1.6 | Interactive Learn (web, iOS, Android) | FR-CONT-08 |
| v1.7 | Indian languages: secondary-language terms; Indian primary language with English secondary | FR-LANG-02 |
| v1.8 | Indian languages, step-by-step completion | FR-LANG-02 |
| v1.9 | Verification of all languages (terms, translations, readings) | FR-LANG-02 |
| v2.0 | Full setup live on App Store, Play Store and web; marketing push | — |
