# JATHAG – DESIGN SPEC (Web v1)

Version 1.21 · 2026-12-07 · Roadmap step 0.4.4 (design handoff), kept up to date after each step (v1.4: D-143 to D-149, steps 0.5.2 to 0.5.2.2; v1.5: D-154/D-155, step 0.5.4 house cards; v1.6: D-158 to D-161, steps 0.5.5 planets inside house cards + centred chart section and 0.6.1 dasha rows and period cards; v1.7: D-162, 0.5.5 details; v1.8: D-164/D-165, 0.5.5.1 Rasi and Navamsa side by side; v1.9: D-167/D-168, 0.6.1 divisional charts; v1.10: D-170, 0.6.1.1.A polish and the 0.6.1.2 notes; v1.11: D-172, 0.6.1.2 long names; v1.12: D-176, 0.6.1.3 additional charts; v1.13: D-181, 0.6.2.A polish, settings menu, profiles; v1.14: D-186/D-187, 0.6.3.1 transit and Sade Sati cards; v1.15: D-191, 0.6.3.2 sign strip; v1.16: D-194, 0.6.3.3 life areas by house; v1.17: D-197/D-198, 0.6.3.3.1 fixed card headers, pop-ups, wording; v1.18: D-201/D-202, 0.9.2 + 0.9.3 Panchanga section; v1.18.1: D-203, Panchanga tiles in one row from 1088 px; v1.19: D-205, 0.9.3.1 sixth tile "Month and year", 3 × 2 layout; v1.20: D-208, 0.6.3.3.2 transit chart in the second-chart dropdown; v1.20.1: D-211, "Today's sky" listed first; v1.21: D-213, 0.6.3.4 twinkling stars, longer shooting star, "Edit details" pop-up, dimmed pop-ups for typing, Figtree). Companion to `docs/requirements.md` (v1.29), `docs/decisions-log.md` (D-125 to D-213) and `docs/roadmap.md`.

**Read this before any step that changes what users see** (0.4.5 onward). It turns the approved Design System "Still Water" (D-126 to D-128) and the approved 0.4.3 mockups (D-129 to D-131) into build rules.

## 0. How to use this spec

- **Sources, in order of authority:** (1) `docs/requirements.md` says *what* must exist; (2) this spec says *how it looks and behaves*; (3) `docs/design/tokens.json` holds the exact design values; (4) `docs/design/mockups/*.dc.html` are the approved mockups, kept as a visual and numeric reference. If (2) and (4) disagree, this spec wins. If this spec and the requirements disagree, stop and bring it to the Project chat.
- **The mockups are reference files, not code to copy.** They are written in a canvas format (`<x-dc>`, `<sc-for>`, `{{…}}` holes, a `renderVals()` script) that does not run in Next.js. Read them for layout, spacing, sizes, copy and colours; build real React components. Inline `style="…"` values in them are the intended numbers.
- **All numbers in the mockups are real engine output** for the made-up reference birth R01 (Chennai, 14 Aug 1992, 6:45 AM IST) as of 26 Nov 2026. Use R01 for screenshots and tests. Never use a real person's birth details.
- **Every user-visible word goes into `apps/web/messages/en.json`** (D-063). Copy shown in the mockups is approved wording unless this spec marks it as a placeholder.
- The founder's rule (D-128): decide and move on. Small visual differences that do not break a rule here are fine; report them in the PR.

### Mockup files (`docs/design/mockups/`)

| File | Shows | Built in |
|---|---|---|
| `HomePhone.dc.html` | Home + full birth form, phone, light \| dark | 0.4.5 (shell), 0.4.6 (form) |
| `HomeDesktop.dc.html` | Home + full birth form, desktop, light \| dark | 0.4.5, 0.4.6 |
| `FormStates.dc.html` | "Which clock?" question, Advanced settings opened, errors | 0.4.6 |
| `ChartPhone.dc.html`, `ChartDesktop.dc.html` | Chart page in the D-129 order, light \| dark | 0.5.1 (page), 0.5.2, 0.5.3, 0.6.x |
| `SouthChart.dc.html` | The drawn South Indian D1 (shared part of both chart pages) | 0.5.2 |
| `Charts.dc.html` | South and North, D1 and D9, each with its index | 0.5.2 |
| `PlanetPage.dc.html` | Planet detail page (Saturn) | 0.5.3; **removed in 0.5.5** (D-158): its facts move into the house card (§7.4) |
| `DashaTimeline.dc.html` | Dasha timeline with "You are here" | **superseded** by §6.5 and §9 (D-159); kept for reference only |
| `LifeArea.dc.html` | Life-area page (Health & wellness) | 0.7.5 |
| `AppShell.dc.html` | Header, phone menu, footer | 0.4.5 |
| `Profiles.dc.html` | Saved profiles, delete check | 0.4.7 |
| `Settings.dc.html` | Settings, beginner and advanced | 0.8.2 |
| `Downloads.dc.html` | Download sheet (phone) and dialog (desktop) | 0.8.4 |
| `States.dc.html` | Seven empty and error states | where each state occurs (see §6.12) |
| `InfoPopup.dc.html` | The "i" pop-up: a term, and "why is this shown" | 0.5.1 (terms), 0.7.5 (reasons) |
| `About.dc.html`, `Faq.dc.html` | About and FAQ pages (first-draft wording) | 0.9.5 |

**Boards approved after 0.4.4 live on the Project's design canvas, not in this folder:** "Jathag – House card (0.5.4)", page "0.5.4 House card (built)" (D-155) and page "0.5.5 + 0.6.1 (for approval)" (D-161: ChartSection, GuideCard, HousePlanets, DashaRows, PeriodCard, DashaRowsDark). Everything they show is written out in this spec (§6.3, §6.4, §6.5, §7.3, §7.4, §9); the mockup numbers are illustrative, the build takes every value from the chart response.

Phone frames are 390 px wide; desktop frames 1280 px. Detail-page boards show desktop in light mode only (D-130 item 4); dark desktop uses the same tokens.

---

## 1. Design tokens

### 1.1 How tokens become code

- `docs/design/tokens.json` is the source (copied unchanged from the Design System artifact, plus the `danger` token added in 0.6.2.A (D-181); sha256 `3248c33b…3683bc`). Tokens become **CSS custom properties with the same names** in `apps/web/app/globals.css`: colour `bg` → `--bg`, spacing `space-4` → `--space-4`, radius `radius-lg` → `--radius-lg`, shadow `shadow-card` → `--shadow-card`.
- Keep today's theme mechanism: light values on `:root`; dark values under `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }` and on `:root[data-theme="dark"]`. **Default Light (D-181):** with no stored choice the page is light (no longer the device setting). The settings menu (§4) has a two-way Light / Dark toggle; the Settings page (§12) offers **Light / Dark / Match device**, and "Match device" is stored as a choice of its own (the device rule then applies). No flash of the wrong theme on load.
- Expose the tokens to Tailwind 4 through `@theme inline` so classes like `bg-card`, `text-muted`, `rounded-lg` map to the variables. No hard-coded colours anywhere else.
- A test should parse `tokens.json` and check that every colour token exists in `globals.css` in both themes with the same value (so the file and the CSS can never drift).

### 1.2 Colours

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | #F8F4EB | #0F1322 | Page background (warm paper / deep ink blue; never pure white or black) |
| `card` | #FFFFFF | #171C30 | Outer cards, the form panel, pop-ups |
| `raised` | #FCFAF5 | #1E2440 | Inner surfaces: open rows, the chart centre, "Advanced" panels |
| `ink` | #231F1A | #EDE8DC | Body text and headings |
| `muted` | #665F54 | #A9ADBD | Secondary text, dates, one-liners |
| `line` | #E3DBC9 | #2A3050 | Hairlines, inner borders, divider lines, empty bar tracks. Decoration only: never the only edge of a control |
| `field-border` | #8C8270 | #6E7696 | Edges of inputs, unselected chips, toggles, chart grid lines |
| `accent` | #76560F | #D4AE5A | Gold **fill**: primary button, selected chip/toggle, progress fills, divider star, background stars |
| `accent-text` | #76560F | #D9B566 | Gold **text**: eyebrow labels, links, the active section in the nav, "La" in charts |
| `on-accent` | #FFFFFF | #1B1405 | Text and icons on an `accent` fill (white in light, near-black in dark, D-127) |
| `accent-soft` | #F4EAD2 | #262A3A | Quiet highlight: "You are here" row, current period, Lagna box, pop-up header band, notices |
| `focus` | #76560F | #D9B566 | Keyboard focus ring |
| `tier-1` | #76560F | #D9B566 | Mahadasha (long-term) label and bar |
| `tier-2` | #23666F | #7FC6CF | Antardasha (medium-term) label and bar |
| `tier-3` | #6B4A96 | #BCA6E6 | Pratyantardasha (short-term) label and bar |
| `error` | #A3341F | #F1A08C | Errors only (field edge 2 px + message) |
| `soon-text` / `soon-bg` | #9A3324 / #FBEEEA | #F0A596 / #3A2024 | The "Coming soon" tag only |

All text pairs were measured at WCAG AA in both themes (Design System README). Any new colour pair must be measured in both themes before use.

**Renames from today's `globals.css`:** keep `--bg --card --ink --muted --line --accent --accent-text --accent-soft --error --soon-text --soon-bg --tier-1 --tier-2 --tier-3` (new values); `--shadow` → `--shadow-card`; `--star` → `--accent` (with `--star-strength` 0.3 light / 0.38 dark kept); remove `--accent-border`, `--sun-soft`, `--soon-border`; add `--raised --field-border --on-accent --focus --shadow-pop`.

### 1.3 Type

- **Fonts:** **Fraunces** (headings, weight 400, optical size on; italic for the one emphasised phrase in a hero) and **Figtree** (everything else; 400, 500, 600; replaced Inter in 0.6.3.4, D-213; tabular figures in every aligned column of dates, ages and degrees), both through `next/font/google` (self-hosted at build, no request to Google at runtime). **Cormorant Garamond is removed.** The six Noto Serif fonts for the Indian-language words stay as they are (`:lang(..)` rules).
- **Scale** (size/line height, px):

| Token | Phone | Desktop | Font |
|---|---|---|---|
| display | 36/40 | 48/52 (home hero 56/62 as drawn) | Fraunces 400 |
| h1 | 32/38 | 36–40/42–46 | Fraunces 400 |
| h2 | 26/32 | 26–30/32–36 | Fraunces 400 |
| h3 | 20/28 | 20/28 | Fraunces 400 |
| body-lg | 17/27 (16/26 on phones is fine) | 17/27 | Figtree 400 |
| body | 15/24 | 15/24 | Figtree 400 |
| small | 13/20 | 13/20 | Figtree 400 |
| label (eyebrow) | 12/16 | 12/16 | Figtree 600, uppercase, letter-spacing 0.08em, `accent-text` |
| button | 15/20 (16 for the main action) | same | Figtree 600 |

- Degrees, dates and table numbers use `font-variant-numeric: tabular-nums`.
- Sentence case everywhere ("See my chart"). No exclamation marks, no emoji.

### 1.4 Space, shape, depth

- Spacing steps: `space-1` 4 · `space-2` 8 · `space-3` 12 · `space-4` 16 · `space-5` 24 · `space-6` 32 · `space-7` 48 · `space-8` 72 px.
- Card padding: 16 phone / 24 desktop. Gap between cards 8–12 (lists) or 20–24 (side-by-side cards). Heading to content 14–16.
- Between sections: the star divider (§3.6) with **44 px above and below on phones, 64 px on desktop**, as drawn in the approved mockups (more generous than the Design System README's 48/72; the mockups win, D-131).
- Corners: `radius-sm` 8 (fields, buttons, small rows) · `radius-md` 12 (inner cards, tiles, pop-up) · `radius-lg` 16 (outer cards) · `radius-pill` (chips, toggles, bars, tags).
- Shadows: `shadow-card` on outer cards in light mode only (dark mode uses the `line` border, shadow `none`); `shadow-pop` on the "i" pop-up, dialogs and menus in both themes.

### 1.5 Layout and breakpoints

- Content width: **max 1120 px**, centred. Page side padding 16 px (phone), 24 px (tablet), auto above 1168 px.
- Breakpoints: **phone < 640 px**, **tablet 640–1023 px**, **desktop ≥ 1024 px**. Everything must work from 360 px (FR-UI-01) and never be wider than the screen (the D-119 test stays).
- **Reading pages** (planet, timeline, life area, settings, About, FAQ): one column, max 680–760 px.
- **The 1024 px problem (D-093, D-116):** at 1024–1119 px the home split must not squeeze. Rule: the two-column home layout starts at 1024 px with form column 440 px and gap 48 px; from 1200 px use 480 px and gap 80 px (as drawn). "Coming soon" tags must never stick out of their card (test at 1024 px).

### 1.6 Decoration

- **Background stars** (D-117/D-118, D-140): random four-point stars, 3.5–5.25 px, generated in the browser, **38 per 320 × 320 px**, covering the full page width; colour `--star-colour` × `--star-strength` (light: `#C49A3A` at 0.6, a lighter decoration-only gold, never used for text; dark: `accent` at 0.38). Behind everything, never behind text without a solid card, no clicks, hidden from screen readers. On the chart page (desktop) they also show in the gap above the fixed details bar (§6.1).
- **Twinkle (0.6.3.4, D-213; the second decorative exception to "nothing loops", §2):** a few background stars at a time grow to about **2× their size and brightness** (opacity capped at the full star colour) over about 1 s and back over about 1 s, ease-in-out, growing from their own centre. A new twinkle starts about every **0.6 s**, so 3–4 glow at once. Only stars on screen twinkle, taken from a **shuffled queue** so every star on screen twinkles once before any repeats; the order differs on every load. The copy in the desktop gap above the details bar (§6.1) may show the same twinkles if that comes for free; otherwise it stays still. Decoration only: no clicks, `aria-hidden`, transform and opacity only (no layout work), paused while the tab is hidden, **none with reduced motion**.
- **Section divider** (§3.6). Nothing else decorative: no gradients, no glows, no zodiac clip-art, **no left-border cards** (today's 4 px left rules on dasha tiers are replaced, §6.4), no decorative numbers (D-067).

---

## 2. Motion

At most six kinds of motion (D-125, Design System README; the sixth, the card that grows from where it was opened, added by D-154). Easing `cubic-bezier(.2,.7,.2,1)` (ease-out); no bounce, no spring, nothing loops.

| # | Motion | Spec | Where |
|---|---|---|---|
| 1 | Fade-up on scroll | 8 px up + fade in, 400 ms, once per section | Each section of the chart page and reading pages; the star divider fades only (400 ms, D-127) |
| 2 | Hover grow | Buttons × 1.02; chips, toggle options, icon buttons, the "i", contents dashes × 1.03; option cards, opener rows, full-width rows and contents items × 1.01; 150 ms, border turns `accent`. **Every clickable control** grows (D-140), one shared rule, transform only; not disabled or already-selected items; links inside running text get a colour/underline change instead | Pointer devices only |
| 3 | Sliding fill | The selected half of a toggle slides, 240 ms | South/North, AM/PM, theme |
| 4 | Opener | Content slides open 240 ms; a short gold underline draws under the summary; chevron turns 180° | All openers (dasha rows, Sade Sati periods, FAQ, Advanced settings) |
| 5 | Progress fill | Bars fill from 0 to their value, 400 ms, when they come into view | Right now tiers, dasha rows, timeline |
| 6 | Card grows from its source | A detail card grows out of the element it was opened from (Material "container transform"), about 300 ms; closing shrinks it back; reduced motion: a 150 ms fade | House card (§7.4), guide card (§7.3, grows from its link), period and Antardasha cards (§9, grow from their row); later other detail cards (D-154 design rule) |

- `prefers-reduced-motion: reduce` removes all movement and growth; only instant state changes remain. Content is fully visible without JavaScript (the fade-in is an enhancement; server-rendered HTML must not start hidden).
- **Shooting star (D-164 item 8; the one decorative exception to "nothing loops"):** a gold shooting star about once every 10–20 s (random interval, D-167), about **3 s** long since 0.6.3.4 (D-213: three times the distance, 480–960 px, at the same speed; was about 1 s and 160–320 px; where no flight that long fits, the longest that does), 2 px thick in the full star colour with a tail of about **210 px** (was 140) that fades from the full colour at the head to nothing at its end, so at least the last 30% visibly fades, in a random direction; on wide screens it flies mostly in the empty side margins and the gaps between sections (anywhere on phones); its start and end points anywhere except the top and bottom 10% of the viewport; drawn **behind everything, just above the background stars** (§1.6), never over text; no clicks, `aria-hidden`; none at all with reduced motion.
- Outer-card hover highlight (D-066, FR-UI-08) stays: border turns `accent` on pointer hover and when keyboard focus is inside.

---

## 3. Components

Build these once in `apps/web/components/` (plain React + Tailwind; no new UI library is needed, see §17). Each needs light and dark, hover, focus-visible, disabled where it applies, and a reduced-motion check. Touch targets ≥ 44 × 44 px.

### 3.1 Button
- **Primary:** `accent` fill, `on-accent` text, radius 8, height 46–50, Figtree 600. One per screen area (e.g. "See my chart", "Download PDF", "Make a chart").
- **Quiet:** `card` fill, 1 px `field-border`, `ink` text ("Edit details", "Try again", "Reset all settings").
- **Destructive confirm** (profile delete only): `ink` fill with `bg` text. `error` red is not used for buttons (errors only).
- Disabled: 50 % opacity, no hover grow.

### 3.2 Chip
- Pill, min height 40–44, padding 0 14–16, 13 px. Unselected: transparent, 1 px `field-border`, `muted` text. Selected: `accent` fill, `on-accent` text, 600 (Railway pattern, D-125).
- Uses: the divisional-chart selector (v1.1, FR-CH-05; Rasi / Navamsa is a Toggle since D-146, §3.3); other-life-area row; part-of-day shortcuts.
- Chips are `aria-pressed` buttons or links with `aria-current`.

### 3.3 Toggle (segmented)
- A pill container with 1 px `field-border` and 3 px padding; options 38 px high; selected option filled `accent` with `on-accent` text; the fill slides (motion 3). `role="radiogroup"` + `role="radio"`.
- Uses: **Rasi (D1) | Navamsa (D9)** and **South | North** directly under the drawn chart (two identical switches, each spanning the full chart width so each option is half of it, 44 px high, stacked: chart type on top, style below; on all screens, D-146); South / North in settings and downloads; **Saturn · Jupiter · Rahu/Ketu** in "All sign changes" (D-148); **DMS | DD** for typed coordinates (D-143); AM / PM (form; **neither pre-selected**, D-094); Light / Dark / Match device. Arrow keys move between options.

### 3.4 Field
- Label above (13 px, 500, `muted`), control 44 px high, 1 px `field-border`, radius 8, `card` fill, 15 px text; hint below (13 px `muted`).
- Error: 2 px `error` border + message in `error` (13 px, 500) under the field, `aria-invalid`, message linked with `aria-describedby`; focus moves to the first field with an error (D-093).
- Selects keep the native control (good on phones) styled to match; the dropdown arrow sits a few px in from the edge (D-094).

### 3.5 Card
- **Outer card:** `card`, 1 px `line`, radius 16, `shadow-card` (light only), padding 16/24.
- **Inner card / tile:** `card` or `raised`, 1 px `line`, radius 12, padding 10–16.
- **Highlighted (current):** `accent-soft` fill + 1 px `accent` border ("You are here", current Mahadasha, current Sade Sati period, "Active now" card, selected chart-style option).

### 3.6 Divider
- A hairline (`line`) on each side of one 14 px gold four-point star (`accent`), `aria-hidden`. Padding 44 px above and below on phones, 64 px on desktop (§1.4). On phones the lines are shorter (side padding 48 px), the star keeps its size (D-127). Fades in once (motion 1).
- Star path (24 × 24 viewBox): `M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z`.

### 3.7 Progress
- Track `line`, fill in the level colour, pill ends. **Heights tell the level apart, as well as label and colour:** Mahadasha 8 px (phone) / 10 px (desktop), Antardasha 6 / 7, Pratyantardasha 4 / 5. A text value always accompanies the bar ("95% · about 10 months left"). `role="progressbar"` with `aria-valuenow` or the text read out.

### 3.8 InfoPopup ("i")
- Trigger: a 44 × 44 button containing a 20 px circled "i" (outlined `accent-text`; filled `accent` with `on-accent` letter while open). `aria-label` names the question ("What is the Lagna?", "Why is this area active?"), `aria-expanded`.
- Panel: max 320–360 px, `card`, 1 px `line`, radius 12, `shadow-pop`. Header band `accent-soft` with the title in Fraunces 20/28; body 15/24; optional second line 14/22 `muted`; optional link (13 px 600 `accent-text`).
- Opens on hover and on click (pointer devices) and on tap (phones), and **floats above the page** (overlay, no layout shift; D-139). Closes with Esc, a click or tap outside, or the trigger; **a hover-opened panel closes about 0.1 s after the pointer has left both the trigger and the panel** (the grace only lets the pointer cross the gap between them; D-148, built as about 108 ms, D-149). Focus moves into a click-opened panel and back to the trigger on close. On phones it opens below its trigger at full content width; on desktop under its "i", above it when there is no room below.
- Two kinds (InfoPopup board): **a term** ("Lagna, the rising sign" + plain explanation + "More in the FAQ") and **why something is shown** (a short list of the chart facts behind it + the one rule sentence). The "why" kind is required for every interpretation and every highlight (FR-UI-05, FR-TIME-07).
- The old-clock "i" of 0.2.13 (black/ivory) **stays** next to the date (D-134); it is not this component. Its note links to the "Which clock?" choice inside Advanced settings (§5.2).

### 3.9 Opener (collapsible row)
- A full-width `<button aria-expanded>` row, min height 44–56, 1 px `line`, radius 8–12; open state `raised` fill + gold underline under the summary (motion 4); content below indented 12–16 px with a 1–2 px guide line in `line` or the level colour (timeline). Children are rendered only when opened where lists are long (729 pratyantardashas, D-113).
- Uses: Advanced settings, Sade Sati periods, FAQ answers, "All sign changes", the "More about <planet>" openers in the house card (§7.4). Dasha rows open period cards instead (§6.5, §9, D-159).

### 3.10 Contents panel (replaces the SectionNav, D-138/D-139)
- **Desktop (≥ 1024 px):** a slim sticky column at the left of the content, one short horizontal dash per section, the current one brighter/longer (`accent`), the others muted. Clicking/tapping the column or hovering it with a mouse opens a small card (eyebrow "CONTENTS", the section names, current highlighted; about 216 px wide, rows 40 px); it closes on Esc, outside click, mouse leave (hover-opened) or choosing an item. A real "Contents" button (`aria-expanded`) opens it by keyboard.
- **Phones/tablets (< 1024 px):** a round 48 px icon button at the bottom right (2 px `field-border`, icon = three short lines of different lengths, not the ≡ of the menu; accessible name "Contents") that opens the same list as a bottom panel (§3.11 sheet, rows 44 px, focus trapped).
- One level (chart page): **Birth chart · Right now · Dashas · Life areas · Panchanga · Sade Sati · Transits · Planet positions** (Panchanga from 0.9.3, D-201) (labels match the section headings, D-154). The current section is the last one whose top has passed the line where jumps land (just under the fixed details bar on desktop, under the header on phones), recomputed on scroll, resize and height changes; a chosen item is marked current at once; at the page end the last section is current. Choosing an item scrolls smoothly (instant with reduced motion), moves focus to the heading and sets the address hash.

### 3.11 Also needed (small)
- **Tag:** "Coming soon" pill (`soon-bg` / `soon-text`, 12 px 600), "Active now" pill (`accent-soft` / `accent-text`), "BETA" outline pill in the header.
- **Notice:** `accent-soft` panel, radius 12, 14/22 text (privacy notices, the wellness disclaimer with a 1 px `accent` border and an "i" icon).
- **Sheet / dialog** (Downloads): phone = bottom sheet (radius 20 20 0 0) over a 45 % ink scrim; desktop = centred dialog 520 px. Focus is trapped while open; Esc closes; `role="dialog"` with a labelled title.
- **Table:** header 12 px 600 `muted`, rows 14 px with 1 px `line` separators, padding 9–12 × 12–16; wide tables scroll sideways inside a `relative` box (D-119/D-120).

### 3.12 Sub-heading (D-148)
- A small heading that names a group **inside** a card or panel gets a short underline in `accent`, about 2 px, with a little space below the text; decoration only, never a link look; one shared style, both themes. Built on (D-149): "Saturn's sign changes in this period" (Sade Sati periods), the Antardasha label inside an open Mahadasha, the index's "Signs" and "Planets", "Coming up", "Next sign changes". New screens use it for the same kind of label.
- **Not** on section eyebrows ("BIRTH CHART", "RIGHT NOW" …), the "INDEX" eyebrow, or form labels.

---

## 4. App shell (AppShell board · step 0.4.5)

- **Header** (sticky, D-094): wordmark "Jathag" (Fraunces 24 phone / 26 desktop) + "BETA" pill, linked to home. Phones: **Settings button + menu button** (44 × 44; D-181, the theme button is gone). Desktop nav: **New chart · Saved profiles · About · FAQ** (15 px; current page underlined 2 px `accent`), then a Settings icon button (round, 1 px `line`); **no theme button** (D-181). **Settings menu (D-181):** the Settings button (desktop and phones) opens a small menu anchored right under it at the top right (a popover, not a page or full-screen dialog; `card`, radius 12, 1 px `line`, `shadow-pop`, about 240 px wide; grows from the button, motion 6 / reduced motion fade): a "Theme" row with a **light/dark toggle** (sun and moon, styled after the toggle on yoloadithya.com, rebuilt in Jathag's tokens, sliding as motion 3; a `switch` named "Dark mode"), a hairline, then **"Advanced settings ›"** (link to the Settings page, §12). Closes on outside click, Esc or choosing the link; focus moves into it and returns to the button. **Learn stays hidden** until v1.4 (FR-UI-07). One line on all widths (the two-line header of today is gone).
- **Phone menu:** opens full-screen under the header; the menu button becomes "Close" (×). Items as large rows (Fraunces 22, with a 13 px `muted` sub-line): New chart (Your birth details) · Saved profiles (count, e.g. "3 in this browser") · Settings · About · FAQ; current item on `accent-soft`. No theme row (D-181: the theme is in the settings menu). At the bottom: Disclaimer · Privacy · Sources & credits · Source code + the AGPL line. Focus is trapped while open; Esc closes.
- **Beta notice:** a thin `accent-soft` band under the header, 13 px, centred on desktop: "Jathag Beta. The stars are still aligning: we are actively refining our features and design." (scrolls away on phones, D-095).
- **Footer:** 1 px `line` top border. Line 1: About · FAQ · Disclaimer · Privacy · Sources & credits · Source code. Line 2: "Free and open source (AGPL-3.0). No ads, no account needed." Right side (desktop) / last line (phone): "v<step> · <commit> · Made by Adithya" (D-068, D-094).
- **Fonts, tokens, theme, star field, layout grid** all land in this step; existing pages keep working (the list cards are restyled to the new tokens but not rearranged until 0.5.1).
- **SEO groundwork (O-009):** every page server-rendered with its own `<title>` and meta description from `en.json`; clean URLs (`/`, `/chart`, `/profiles`, `/settings`, `/about`, `/faq`, `/life-area/health`; `/planet/…` redirects since 0.5.5, §8; no `/timeline`, D-159); the site stays `noindex` until 1.0.5.

## 5. Home page and birth form (HomePhone, HomeDesktop, FormStates · 0.4.5 layout, 0.4.6 form)

### 5.1 Layout
- **Desktop (≥ 1024):** B2 split (D-048, D-126): left column = Indian-language words (16 px `muted`), display heading "Know your chart, *not just your sign.*" (the italic phrase in `accent-text`), intro (17/27 `muted`), a short star divider, "WHAT YOU'LL GET" eyebrow and three plain items (h3 + one line, no cards): **An accurate chart** · **Your life timeline** · **Plain-language explanations** (with a "Coming soon" tag until v0.7). Right column = the form card.
- **Phones (D-064):** header → Beta band → words + heading + intro → form card (full width minus 12 px) → divider → "What you'll get" as three inner cards → footer.

### 5.2 The form (no heading, D-134)
The card has no visible heading (a hidden heading names the form for screen readers). **Field labels are 16/24, Figtree 600, `ink`** (larger than the §3.4 default, D-134); hints stay 13 px `muted`. In this order, every label from `en.json`:
1. **Name:** label "Name" only, no hint, not marked optional (D-134). Left empty, the chart is still calculated (profiles later call it "My chart").
2. **Date of birth:** Day select (only days that exist, D-094) · Month select (full names on phones, short on desktop) · Year typed (4 digits). Live validation (e.g. "February 1993 has 28 days."). **Old-clock "i"** (D-092, D-134): for births in a historical-clock window (FR-IN-09) a small circled "i" next to the date label, `ink` colour (black in light, ivory in dark), opens the situation-specific note; the note ends with the link "Change it in Advanced settings", which opens Advanced settings and moves focus to the clock choice.
3. **Time of birth:** Hour select (1–12) · Minute select (00–59) · AM | PM toggle (neither pre-selected). Hint "As written on the birth record. 12 AM = midnight · 12 PM = noon." No "Not sure of the exact time?" link (D-134).
4. **Place of birth:** under the label the hint "Type your town or city, e.g. Hyderabad."; the type-ahead search (FR-IN-04; D-091 item 4: a muted second line "also known as Bombay" when an old name matched); under the box the hint "To narrow it down, add the state or country after a comma: Hyderabad, Telangana." After choosing: "13° 05′ N · 80° 17′ E · Asia/Kolkata (UTC+5:30)" in 13 px `muted`, the offset valid on the birth date.
5. **Chart style:** two option cards, **South Indian** and **North Indian**, with small chart icons (South: 4 × 4 grid with an empty centre; North: square with diagonals and a diamond). Selected card: 2 px `accent` border on `accent-soft`. First chart: South pre-selected; then the last choice (FR-IN-10). The South | North switch on the chart page changes the same remembered choice (`chartStyle`, D-143), so the two always agree.
- **"Advanced settings"**: a small text link (13–14 px, 600, `accent-text`, with a chevron, `aria-expanded`) directly above "See my chart". It opens **inside the form card** (the card grows, motion 4, §3.9); section headings inside use the field-label size (16/24 600). In this order (D-134):
  1. **Enter coordinates yourself** (checkbox; FR-IN-07): a small **DMS | DD** toggle (§3.3), **DMS by default** (D-142, D-143). **DMS:** typed number boxes with the number keypad on phones, like the date and time fields: degrees (0–90 latitude, 0–180 longitude), minutes (0–59), seconds (0–59), plus N / S and E / W dropdowns **pre-selected N and E**; an empty minutes or seconds box counts as 00 (not labelled optional); an empty degrees box is an error. **DD:** decimal boxes (negative = South / West). Switching the format converts what is typed (a value that cannot be converted stays as typed in its own format); both send the same 6-decimal coordinates; a saved profile remembers its format, so Edit reopens it the same way. **No time-zone field** (D-146): the chart server works out the IANA zone from the coordinates (geo-tz, offline, D-147) and applies the same clock rule as a searched place (India: IST before 1906, War Time 1942-09-01 – 1945-10-14); profiles saved with a typed offset before 0.5.2.1 keep it until edited. Nothing is shown in the form about the place found (no "Near …" here, D-144). While coordinate entry is on, the place search is disabled and no clock choice applies. **Closing Advanced settings turns coordinate entry off** (D-148): the place search is usable again at once; the typed coordinates are kept, not used, and come back when the box is ticked again; no errors from hidden boxes. Editing a chart made from coordinates opens with Advanced settings open, in coordinate mode.
  2. **Which clock was the time written on?** (FR-IN-09, FormStates A panel moved here): only when the birth is in a window; one situation-specific sentence and two or three radio cards (label + UTC offset + difference from IST); default per D-082/D-086/D-090. When it does not apply, this section is not shown.
  3. **How sure are you of the birth time?** radio cards: **I know the exact time** (selected) · **I know roughly when** (From / To fields, "Or pick a part of the day:" chips Morning / Afternoon / Evening / Night, D-050/D-129, and the line "We'll show what stays the same across these two hours and what could differ. A narrow range gives a clearer chart.") · **I don't know the time**. **Until 0.8.1 the two approximate choices are shown but switched off, each with a "Coming soon" tag** (D-132).
  4. **Add seconds to the time** (checkbox): adds a Seconds select (00–59) beside the minutes.
- **See my chart** (primary, full width) and under it the privacy line (12/18 `muted`, centred): "Your details are only used to calculate your chart. Nothing is stored on our servers." (D-092; kept until accounts, D-134).
- **Errors** (FormStates C): per §3.4; place not chosen → "Please choose a place from the list."; AM/PM missing → "Please choose AM or PM."; all API error codes keep their friendly texts (0.2.13). An error inside Advanced settings opens it.

### 5.3 Wording from 0.6.3.3.1 (D-197; wins over older wording in §4, §5.1, §5.2, §11)
- **Header:** "Saved profiles" → **"Saved charts"** (header, phone menu, the page's eyebrow and its tab title "Saved charts · Jathag"; code names stay "profiles"). **Footer:** "About" → **"About Jathag"** (the header link stays "About").
- **Hero intro:** "Traditional calculations, presented with [modern clarity]. Enter your birth details and get an [accurate Vedic birth chart] in seconds." (brackets = the highlighted parts, as today).
- **"What you'll get" → "WHAT YOU'LL DISCOVER"**, with a new line under it (body `muted`): "No complicated terminology. No dramatic predictions. Just a clear look at what your chart shows."
- **Place hint** above the box: "Enter the city or town where you were born." (the comma hint under the box unchanged).
- **"Chart style" → "Birth chart format"** (form label); the chart page's South | North switch label and the Settings menu line say "chart format" too ("Birth chart format", "Chart format, advanced options").
- **Button:** "See my chart" → **"Generate my chart"**, text one step larger (about 16 → 17 px, same height); also in the New chart pop-ups; "Update chart" (edit in place) unchanged.
- **Link under it:** "See a sample chart" → **"Explore a sample chart"**.
- **Privacy line:** "Your privacy matters. Your birth details are used for chart calculations and aren't saved on our servers." (reword when accounts arrive, O-008).

## 6. Chart page (ChartPhone, ChartDesktop, SouthChart, Charts · 0.5.1–0.6.2)

Its own page (`/chart`, opened by "See my chart"), per D-129, top to bottom:

### 6.1 Birth details bar
- Phone: a card with the name (Fraunces 22), "14 Aug 1992 · 6:45 AM · Chennai, Tamil Nadu, India", and two quiet buttons: **Edit details** · **Download**. Desktop: a full-width `card` band under the header: name + details + coordinates on the left; **Edit details · Download chart · Download report** on the right. Editing recalculates (0.5.1); downloads work from 0.8.4 (before that the buttons are hidden, not dead). **Built in 0.5.1 (D-138/D-139):** "Edit details" opens the same birth form in place under the bar ("Update chart" updates the same profile); on desktop the bar is **fixed** under the header with a 24 px gap filled with `bg` (stars show there, content hides under it), and the bar, contents column and every block below share one right edge on a whole-pixel page frame (D-140); on phones it scrolls away. **Typed coordinates (D-144, D-146):** the details line names the place as "Near <place>" (nearest place in Jathag's own index within 50 km, no distance shown; looked up once and saved with the profile) or shows the coordinates when there is none, followed by the offset used ("· UTC+5:30"). The sample chart (`/chart?sample`, made-up R01) shows "Sample chart", a one-line note and "Make your own chart" instead of Edit. **From 0.6.3.3 (D-188):** "Make your own chart" opens the birth form in the Saved profiles "New chart" pop-up (§11: house-card frame, desktop centred at most 640 px; ✕ and Esc close it, an outside click does not); submitting saves the profile and opens the new chart. The header's "New chart" still goes home. **From 0.6.3.4 (D-213):** "Edit details" opens the **same pop-up** (title "Edit details", the form filled with this profile, button "Update chart" updating the same profile) instead of the form in place under the bar; ✕, Esc and an outside click close it, typed changes stay while on the page (as D-197), and arriving from Saved profiles' "Edit" opens it straight away. The page behind dims (§11, FR-UI-17).

### 6.2 Contents panel
Dash column (desktop) / round icon button (phones), §3.10 (D-138/D-139).

### 6.3 Birth chart section (0.5.5.1: Rasi and Navamsa side by side on desktop, D-164, D-165)
- **Wide screens** (from the width where two 440 px charts fit beside the contents column; Claude Code measures, about 1200 px): the section is **left-aligned** (no centred column). Top to bottom:
  1. Eyebrow "BIRTH CHART", h1 "<Name>'s chart" (or "Your chart" for "My chart"), one-liner "A map of the sky at the moment of birth, seen from <place>. Each box is a sign; the numbers count houses from the Lagna."
  2. **One shared caption line** above both charts: "<date>, <time> · <place>" (the searched place, "Near …" (D-144) or the coordinates).
  3. **Two charts side by side, each 440 px wide, 32 px apart** (never larger than the 0.5.4 drawing). **Left:** the title "Rasi (D-1)" (Fraunces 22) with "your main chart" (13 px `muted`), the D1 drawing, and under it its gold note "**Rasi, the main chart.** Where each planet stood at birth. Most readings start here." **Right:** a **native select** as the title (§3.4, about 38 px high, Fraunces 17, D-170) listing every built divisional chart (from 0.6.1.1, D-167, §7.5) in two option groups, **"Shodashavarga"** and **"Additional charts"**, and **always opening on "Navamsa (D-9)"** (a new chart, the sample, a refresh, an opened profile; the choice is never remembered), with "read alongside your main chart" (13 px `muted`) beside it; until 0.6.1.2 its list ended with the line "All other divisional charts are coming soon."; **from 0.6.1.3 (D-176) that line is removed with nothing in its place: every divisional chart is built and the list ends with "Rudramsa (D-11)"**; no greyed-out list of other charts, no per-option tags (D-165). Then the chosen chart's drawing (choosing changes only the right chart; Rasi stays on the left) and its note (§7.5); for Navamsa "**Navamsa.** Each sign split into nine parts. Read alongside the main chart, often for relationships and how strong each planet is." Every box of both charts opens its house card (§7.4). Compare charts (v1.1) adds two or three charts at once with links highlighted (FR-CH-11).
  4. **Hint** "Click any box to open that house." (13 px `muted`), centred under both charts.
  5. **South | North** switch (§3.3), 440 px wide, centred under both charts. **No Rasi | Navamsa switch** on wide screens.
  6. **"How to read your chart ›"** (14 px 600 `accent-text`, ≥ 44 px target, opens the guide card §7.3), then on its own line, not clickable (D-160, D-168): **"Compare charts"** with the red "Coming soon" tag and the text "two or three charts side by side, with links highlighted, like a planet in the same sign in each."
  7. **Three fact tiles** (Lagna · Moon sign · Birth star with pada) in one row across the width of both charts, each with an "i" in its top-right corner (§3.8); always the D1 birth facts (D-143).
- **Narrower screens (phones, tablets, small laptops):** one chart at a time, as in 0.5.5: shared caption line, the title of the shown chart ("Rasi (D-1)" "your main chart" / "Navamsa (D-9)"), the chart (full width on phones, at most 520 px), the hint ("Tap …" on touch), the chart-type switch **"Rasi (D1) | <chosen chart>"** (the second half shows the chosen chart, Navamsa by default) with a **small ▾ drawn inside the second half at its right edge** (D-170): tapping the ▾ area opens the same grouped list, a double-tap anywhere on that half also opens it, a single tap elsewhere on it switches to the chart; a visually hidden "Choose the second chart" control serves screen readers; no zoom on double-tap, the **South | North** switch, the gold note of the shown chart, "How to read your chart ›", "Compare charts" on its own line, the three tiles. The page always opens on Rasi (D1) (D-143).
- Switching South / North (or D1 / D9 where shown) never moves anything below the charts (D-148, D-149).

### 6.4 Right now
- Eyebrow "RIGHT NOW · <date>", h2 "You are in <planet>'s Mahadasha", one-liner "Life runs in nested periods, each led by a planet: a long chapter, a medium one inside it, and a short one inside that."
- **Tiers card:** three tiers, each: level label (12 px 600 uppercase in its tier colour: "LONG-TERM · MAHADASHA" / "MEDIUM-TERM · ANTARDASHA" / "SHORT-TERM · PRATYANTARDASHA"), planet name (Fraunces 24 / 21 / 18 phone; 28 / 23 / 20 desktop), the time left ("95% · about 10 months left", "5 days left"), the bar (§3.7), the dates. **No left-border rules** (replace today's 4 px rule).
- **Coming up** card: two-column rows (date in `muted` tabular, text): next short period, next Mahadasha (with its length).
- Link rows (12 px radius cards with ↓): "Sade Sati: <status>, until <date>" (jumps to the section); desktop also "Active life areas: …". Desktop: tiers card (1.5 fr) beside the coming-up column (1 fr).
- **From 0.6.2 (D-159; was 0.6.1, D-167):** each tier (Mahadasha, Antardasha, Pratyantardasha) is tappable and opens the same period card as the Dasha periods section (§9), growing from the tier.
- **0.6.3.3 (D-194):** the "Active life areas: …" link uses the twelve short names (§6.6), e.g. "Active life areas: self, communication, education, transformation, career".

### 6.5 Dasha periods (rows from 0.6.2, D-159)
- Eyebrow "DASHA PERIODS", h2 "Your life in nine chapters", one-liner "The Vimshottari cycle: 120 years of planetary periods, starting from the Moon's birth star. Tap a period to open it." ("Click" on pointer devices.) **No comparison bars** and no separate timeline page (D-159).
- **Nine Mahadasha rows, each the full content width**, a `card` button (radius 10, 1 px `line`, min height 52 px, padding 11 × 18 desktop, 10 × 12 phones), 10 px apart. Each row: **"<Planet> Mahadasha"** (Fraunces 19) with its length in `muted` ("· 16 years"); the **full dates** ("11 Oct 2011 – 11 Oct 2027", D-098 clock) and the **ages** ("age 19 to 35"); a **status** word on the right (12 px 600 uppercase): **Done**, **Now**, **Next** (the one after the current), **Later**. Desktop: one line (name · dates and ages · status); phones: two lines (name and status, then dates and ages).
- **Before birth (D-113):** the first row's ages read "began before birth · to age <n>", and its start date is the true start; its length is the full Mahadasha length.
- **Done rows** use `muted` for the name and dates, and since 0.6.2.A (D-181) the **whole row (text and box) at about 80% strength** (opacity 0.8), as long as the dates stay at AA (4.5:1) in both themes; if 0.8 fails, as faint as AA allows. **The current row** has the `accent-soft` fill with a 1 px `accent` border, status "Now" in `accent-text`, and is the only row with a progress bar (§3.7, 8 px, gold) and "<percent>% · about <time left> left" (the wording of §6.4).
- Every row opens its **period card** (§9), growing from the row (motion 6). Hover: motion 2 (×1.01, `accent` border).
- Opening a row no longer expands it in place; the in-place Antardasha grid of 0.5.1 is removed (the Antardashas are in the period card).
- **0.6.2.A (D-181):** desktop: the dates and ages sit in their own column, aligned across all nine rows, with clear space after the name (Claude Code picks the column start and reports it). Phones: the dates and ages one step smaller (about 12 px, never below 12). Rows and Antardasha rows whose period ended before birth say **"Before birth"** instead of "Done" (status word and screen-reader name).
- **0.6.3.1 (D-187):** desktop rows get **four columns**: name (296 px, as 0.6.2.A) · **dates** · **ages** · status, so every age starts on one straight line (e.g. "age 19 to 35" under "age 1 to 19"); the first row's "began before birth · to age <n>" sits in the ages column; the " · " between dates and ages goes on desktop. Claude Code picks the dates column width so the longest date range fits with clear space (about 230 px) and reports it. Phones unchanged. **No Sade Sati tag on the rows** (D-187 D1 A): Sade Sati appears only inside the period cards (§9).

### 6.6 Life areas
- Eyebrow, h2 "Which planets touch which part of life", one-liner "A planet is linked to a life area when it rules or sits in that area's houses. Marked areas are active in your current periods."
- Ten areas (names as Requirements §6.6): phone = one card with ten rows; desktop = 2-column grid of tiles. Each: name (15 px 600), the reasons in words ("Sun rules the 1st · Jupiter and Venus sit in the 1st"), an "Active now" tag where a current period's planet is linked (with the "why" pop-up, §3.8), Health with "General wellness only, not medical advice." Each area links to its page (0.7.5).
- **0.6.3.3: one life area per house (D-186 item 9, D-194; canvas page "0.6.3.3 Life areas by house (for approval)", the "Option: sleeker life areas" boards).** Heading, eyebrow and one-liner unchanged (D-194 A5 B); on phones the one-liner is hidden (B4 A).
  - **Twelve areas, in house order (A3 A):** 1st Identity, personality & self · 2nd Wealth, family & speech · 3rd Communication, courage & siblings · 4th Home, mother, property & inner peace · 5th Intelligence, education, creativity & children · 6th Health, service, debts & competition · 7th Marriage, relationships & partnerships · 8th Transformation, shared resources & the hidden · 9th Fortune, dharma, higher learning & mentors · 10th Career, profession & public reputation · 11th Income, gains, networks & aspirations · 12th Foreign lands, expenditure, solitude & liberation. **Short names (A7 A):** Self · Wealth · Communication · Home · Education · Health · Relationships · Transformation · Fortune · Career · Gains · Solitude.
  - **Tile / row (A1 A):** a `card` button (radius 10, 1 px `line`, **no change of fill or border when active**, D-194): a number circle (desktop 32 px, phones 30 px, Fraunces 16 / 15) and the heading (desktop 14 px, phones 15 px, 500); a `muted` "›" at the end. **Active** = one of the current Mahadasha, Antardasha or Pratyantardasha lords rules or sits in that house (the D-104 rule): the circle is **filled `accent`** with `on-accent` text (others: 1 px `line` outline, `muted` number) and "ACTIVE NOW" (11 px 600, `accent-text`) under the heading (B3 A: words, not colour alone). Every tile/row **opens that house card** (§7.4), growing from it (A1, motion 6); hover motion 2.
  - **Desktop (B1 A):** a **4 × 3 grid**, 10 px gaps, tiles min 68 px tall, padding 10 × 14.
  - **Phones (B2 A):** a gold line "Active now · <n> of 12" (13 px 600 `accent-text`), then **only the active houses** as slim rows (min 52 px, 8 px apart, no "ACTIVE NOW" word while collapsed: the line says it), then a full-width pill button (44 px, 1 px `line`, 14 px 600) **"Show all 12 areas ▾"** (`aria-expanded`). Tapping it opens all twelve in house order, the active ones keeping their filled circle and "ACTIVE NOW"; the button reads "Show only active areas ▴". **Motion ("lid", founder):** the active rows slide apart and the hidden rows grow open in the gaps between them (height, opacity and a slight vertical scale from about 0.7, about 340 ms ease-out); closing reverses it; reduced motion = instant. Hidden rows are out of the tab order and the accessibility tree while collapsed. Not remembered.
  - **None active (C1 A, C2 A):** no gold line; in place of the rows "No house is active in your current periods." (15 px) and under it in `muted` 13 px "Tap Show all 12 areas to see every area of your life." ("Click" on pointer devices), then the button. Happens only when no Mahadasha is running (cycle over, or a birth after the calculation moment).
  - Health/wellness: no line on the tiles; the 6th house card carries "General wellness only, not medical advice." (§7.4).

### 6.7 Sade Sati (own section, D-125/D-130)
- Eyebrow, h2 (e.g. "The last stretch of a slow phase" when setting; wording per status, never fear-based), one-liner "About seven and a half years while Saturn passes the sign before your Moon sign, the Moon sign itself, and the sign after. A time for patience and steady effort."
- **Status card:** phase name (Fraunces 20–22) + end date; a three-part bar (Rising / Peak / Setting, widths by real duration; the current phase filled `accent`, others `line`; 3 px gaps) with a "Today" marker (2 px `ink` line + label in `accent-text`); phase labels with start dates under it; one sentence on any back-and-forth crossing ("Saturn touches Aries on 3 Jun 2027, steps back into Pisces on 20 Oct 2027, and leaves for good on 23 Feb 2028.").
- "Every Sade Sati, birth to 120 years: <n> periods" then one opener per period (phone: rows; desktop: 5-column row), the current one highlighted, "Running at birth" / "Now" notes; each opens to its phases and dips (D-117).
- "None now" status: the card says so plainly and names the next period.
- **0.6.3.1 (D-186, D-187):** the **status card** becomes a button (whole card; hover motion 2) with "Open this Sade Sati ›" (`accent-text`, 600) at its right that opens the **Sade Sati card** (§9.1) of the period running now ("None now": the card names the next period and opens that one). The per-period openers go: under a §3.12 sub-heading "Every Sade Sati, birth to 120 years: <n> periods" and the line "Tap a period to open it." ("Click" on pointer devices), **every period is a row** in the style of the Dasha rows (§6.5: `card` button, radius 10, min height 52 px, 10 px apart): **years** in Fraunces 19 ("2020 – 2028") with "· about <n> years" in `muted`; the **dates** column ("24 Jan 2020 – 23 Feb 2028", D-098 clock); the **ages** column ("age 27 to 35"; a period running at birth: "running at birth · to age <n>"), aligned like §6.5 (same column positions as the Dasha rows on desktop); status **Done / Now / Next / Later** on the right. Done rows as Done Dasha rows (`muted`, opacity 0.89 light / 0.8 dark); the current one `accent-soft` with a 1 px `accent` border and the only progress bar ("<percent>% · about <time left> left", §6.4 wording). Phones: two lines (years and status; then dates and ages, 12 px). Each row opens its Sade Sati card, growing from the row. The phases and Saturn's sign changes move into the card.

### 6.8 Transits
- Eyebrow, h2 "Where the planets are today", one-liner "Today's sky laid over your chart, counted from your Moon sign and from your Lagna."
- Table: Planet · Sign · From Moon · From Lagna (ordinals "10th"); Saturn etc. "(R)" when retrograde (never on Rahu/Ketu).
- **Next sign changes** card: the next three crossings (date · text, e.g. "Rahu moves into Capricorn, Ketu into Cancer"), then **"All sign changes, next 10 years"** as an opener (D-148, D-149): inside, a joined switch **Saturn · Jupiter · Rahu/Ketu** (§3.3; Saturn first, not remembered) and **one line per sign**, the back-and-forth crossings of that sign merged in date order, e.g. "Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028". "Enters for good" only when a later sign change proves the planet stayed; otherwise "enters again" (e.g. near the end of the 10 years). Rahu/Ketu: one line per change, always "enters" (D-099): "Rahu into Capricorn, Ketu into Cancer: 5 Dec 2026". Dates never split across lines. Same dates and clock rule as before (D-098/D-099); the "Next sign changes" card itself is unchanged. Desktop: table (1.3 fr) beside the card (1 fr).
- **0.6.3.1 (D-186):** **every row of the "Planets today" table opens that planet's transit card** (§9.2), growing from the row: the planet name is a real button (keyboard and screen readers, name e.g. "Saturn in Pisces today, open"), the whole row is the pointer / touch target (≥ 44 px) with hover motion 2 and a chevron at the end. The "Next sign changes" card and "All sign changes, next 10 years" are unchanged in 0.6.3.1 (the strip is 0.6.3.2).
- **0.6.3.2 sign strip (D-186 Q5, D-191; canvas page "0.6.3.2 Sign strip (for approval)"):** the **"All sign changes, next 10 years" opener and its Saturn · Jupiter · Rahu/Ketu switch are replaced** by an always-visible block under the table and the "Next sign changes" card (full content width on desktop; under them on phones): a `card` box (radius 12, 1 px `line`, padding 18 × 20 desktop / 14 phones) with the §3.12 sub-heading **"The next 10 years"**.
  - **Time axis:** from the calculation moment to 10 calendar years later (the sign-change data begins at each planet's latest change, D-099, so the strip never starts earlier). Year labels (12 px `muted`) at 1 January of each year on desktop, every other year on phones; a year label that would come within about 70 px (desktop) / 60 px (phones) of the left edge is left out so it never touches "Today". **"Today"** (12 px 600 `accent-text`) at the left edge, and on every strip a **2 px `ink` line at its left edge**, a little taller than the strip (as the Sade Sati bar's Today marker, §6.7); never red.
  - **Three strips stacked (D-191 S1 A):** Saturn, Jupiter, Rahu / Ketu. Desktop: a 110 px name column (14 px 600) and the strip, 38 px tall; phones: the name above the strip, 44 px tall. Strip background `bg`, radius 8.
  - **Blocks:** one per sign, from the planet's first entry into the sign (clipped at today) to its first entry into the next sign (clipped at the end of the 10 years); Rahu/Ketu one block per change, named by Rahu's sign. Each block a `card` box with 1 px `line`, radius 6, the short sign name (Ari … Pis, as the North chart) centred in 12 px (11 phones) `muted`, left out when the block is too narrow to hold it (Claude Code measures). **Shaded start:** from the first entry until the planet "enters for good" (until the block's end when it has not settled inside the 10 years), 135° stripes in `accent` at about 22% (light) / 30% (dark) strength: the planet still crosses back and forth over that border.
  - **Choosing a block:** every block is a real button named with its full title and dates. Pointer devices: **hovering previews** the block in the detail box, a **click keeps it** (D-191 T2 A; no floating pop-up); touch: a tap selects; keyboard: one Tab stop per strip, arrow keys move between its blocks and select them. The selected (or hovered) block: `accent-soft` fill and a 2 px `accent` border, its name in `ink`. It opens with **Saturn's next sign** selected.
  - **Detail box** (`accent-soft`, 1 px `accent`, radius 10, `aria-live="polite"`; D-191 T3 A): line 1 (Fraunces 18) "<Planet> in <Sign> · your <nth> house" (houses counted from the Lagna, whole sign; Rahu/Ketu: "Rahu in Capricorn, Ketu in Cancer · your 6th and 12th houses"); line 2 (14 px) the dates in the merged wording of §6.8 ("Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028"; Rahu/Ketu: "Rahu into Capricorn, Ketu into Cancer: 5 Dec 2026"); line 3 (13 px `muted`) "<nth> from your Moon sign · about <n> years <m> months there" (from the first entry to the first entry into the next sign; the stay is left out when that end is beyond the data); when the block is the sign the planet is in **today**, a link **"Open <Planet>'s card →"** (Rahu/Ketu: Rahu's) opening its transit card (§9.2).
  - **Hint line** (12 px `muted`, with a small striped swatch; D-191 T4 A): "Shaded: still crossing back and forth. Hover or tap a sign for its details." (touch devices: "Shaded: still crossing back and forth. Tap a sign for its details.").
  - **Screen readers:** the merged text lines of the old opener (all three planets) stay in the page as a visually hidden list after the strips; the strips' drawing is hidden from them except the buttons. Dates on the clock at birth (D-098). No new data: everything from the chart response's sign changes.

### 6.9 Planet positions (last, D-129)
- Eyebrow, h2 "The exact numbers", one-liner. Table: Planet · Sign · Degree · Nakshatra (pada) · House · Dignity, plus Retrograde and Combust on desktop (phone: those as "(R)" in the name; the table scrolls sideways). Degrees cut off at the second (D-093).
- Under it the settings line (FR-SET-03): "Sidereal zodiac · Lahiri ayanamsa · Swiss Ephemeris · verified against independent reference charts · <coordinates> · <UTC offset>".
- **From 0.5.5 (D-158):** every planet name (Lagna included) is a button that opens the **house card** of the D1 house that planet sits in, with that planet's "More about <planet>" opener already open and scrolled into view (the Lagna opens the 1st-house card). Keyboard and screen readers reach every house card this way and through the hidden house buttons (§7.4).

### 6.10 Dates
Every date on the clock offset at birth (D-097/D-098), "14 Aug 2031" format, with the one short note near the first date list (D-113).

### 6.11 Panchanga section (0.9.2 + 0.9.3, D-201, D-202; canvas page "0.9.2 + 0.9.3 Panchanga (for approval)", boards PanchangaSection, PanchangaPhoneDark, PanchangaEdge)
- **Place:** its own section after Life areas and before Sade Sati; section id `panchanga`, contents label **"Panchanga"** (§3.10). Eyebrow "PANCHANGA", h2 **"Your birth day in the Hindu calendar"**, one-liner **"The panchanga, the traditional Hindu calendar, describes every day in five parts worked out from the Sun and the Moon. These are the five for the moment of your birth, with the lunar month and year."** (D-205; hidden on phones, as Life areas, D-194 B4 A).
- **From 640 px (D-205, replaces D-203):** six tiles in a 3 × 2 grid, 12 px apart, in the fact-tile style (§6.3 item 7: `card`, radius 12, 1 px `line`, padding 12 × 14, about 118 px tall, all tiles the same height): label (12 px 600 uppercase, letter-spacing 0.06em, `muted`), value (Fraunces 22), plain line (13/20 `muted`), an optional extra line (13/20 `ink`), and the "i" (§3.8, 44 × 44 target) in the tile's top-right corner. (Before 0.9.3.1: five tiles, one row from 1088 px and 3 + 2 below, D-203.) **Phones:** one `card` (radius 12, 1 px `line`) with six rows (five before 0.9.3.1) separated by 1 px `line`, each row min 72 px, padding 14 × 16, value Fraunces 20, the "i" at the right.
- **Under the tiles** (13/20 `muted`): **"The day is counted from sunrise: <time> on <date> (clock at birth, <offset>)."** e.g. "5:56 AM on 14 Aug 1992 (clock at birth, UTC+5:30)": `panchanga.sunrise` on the clock offset at birth (D-098), 12-hour time like the rest of the page. Left out when `weekdayFrom` is `calendarDay`.
- **The five tiles** (label · value · plain line; every word in `en.json`, D-063):
  - **TITHI:** tithi 1–14 → "Shukla <name>" · "<nth> day of the waxing Moon"; 15 → "Purnima" · "Full Moon, the last day of the waxing half"; 16–29 → "Krishna <name of tithi − 15>" · "<nth of tithi − 15> day of the waning Moon"; 30 → "Amavasya" · "New Moon, the last day of the waning half".
  - **VARA:** the English weekday · "<Sanskrit name>, the day of <planet>". **Born before sunrise** (`weekdayFrom` = `sunrise` and the calendar weekday of the birth date, as entered on the clock at birth, differs from `weekday`): extra line "Born before sunrise on <calendar weekday>, so it still counts as <weekday>." **No sunrise** (`weekdayFrom` = `calendarDay`): extra line "Counted by the calendar date: the Sun did not rise here that day."
  - **NAKSHATRA:** the name (the chart's nakshatra list) · **"Pada <n>, in <Moon sign>: your birth star"** (the Moon's pada and sign from the chart; D-202).
  - **YOGA:** the name · "<nth> of the 27 yogas".
  - **KARANA:** the name · "First half of <tithi value>" when `tithiLeftPercent` > 50, else "Second half of <tithi value>" (e.g. "Second half of Krishna Pratipada").
  - **MONTH AND YEAR (sixth tile, 0.9.3.1, D-205):** the lunar month (`lunarMonth`, amanta) · "<Samvatsara> year, <nth> of the 60-year cycle" (`samvatsara`, ordinals to 60th). In an extra month (`lunarMonthKind` = "adhika") the value is "Adhika <month>" with the extra line "An extra (adhika) month: this year repeats <month>."; in the regular month after one (`lunarMonthKind` = "nija") the value is the month with the extra line "The regular <month>; this year also had an extra one before it.". When the month cannot be worked out (the preceding New Moon falls before the ephemeris data, the first weeks of 1800) the sixth tile is left out and the five keep the 3 + 2 layout.
  - Sample chart (R01): Krishna Pratipada · Friday · Dhanishta (pada 4, Aquarius) · Shobhana · Kaulava · Shravana, "Angirasa year, 6th of the 60-year cycle" (the JHora answer key).
- **The "i" texts** (title in the header band; body; second line `muted`):
  - **Tithi, the lunar day.** "A lunar month has 30 tithis, measured by how far the Moon has moved ahead of the Sun: 12° for each. The first 15 fall in Shukla paksha, the waxing half; the last 15 in Krishna paksha, the waning half." / "A tithi does not follow the clock, so it can start at any hour and rarely matches the calendar date." Button name "What is a tithi?".
  - **Vara, the weekday.** "In the Hindu calendar a day runs from one sunrise to the next, not from midnight. Each of the seven days is named after a planet: Sunday the Sun, Monday the Moon, Tuesday Mars, and so on." / "So a birth before sunrise belongs to the day before." Button "What is the vara?".
  - **Nakshatra, the Moon's star.** "The sky is divided into 27 stars, or nakshatras, each a little over 13°. The panchanga names the one the Moon is passing through." / "It is the same as your birth star, which decides where your dasha periods begin." Button "What is the nakshatra?".
  - **Yoga, the Sun and Moon together.** "Add the positions of the Sun and the Moon, and divide the full circle into 27 equal parts. Each part is a yoga, with its own traditional name." / "This is a calendar term. It is not yoga practice, and not the planet combinations that are also called yogas." Button "What is the yoga?".
  - **Karana, half a tithi.** "Each tithi is split into two halves, called karanas. There are 11 karana names: seven repeat through the lunar month, and four come once each, around the New Moon." (no second line). Button "What is the karana?".
  - **Masa and samvatsara, month and year.** "The lunar month runs from one New Moon to the next and takes its name from where the Sun stands as it begins, from Chaitra to Phalguna. About every three years one month repeats, called adhika (extra), so the months keep pace with the seasons." / "Years are named in a cycle of 60, starting from Ugadi, the lunar New Year. Jathag counts months from New Moon to New Moon, as most of South and West India does; in North India the month name can differ in the waning half of the month." Button "What are the month and year?".
- **Names** (plain spelling like the nakshatras, no diacritics):
  - Tithi 1–14 (and 16–29): Pratipada, Dwitiya, Tritiya, Chaturthi, Panchami, Shashthi, Saptami, Ashtami, Navami, Dashami, Ekadashi, Dwadashi, Trayodashi, Chaturdashi; 15 Purnima; 30 Amavasya. Paksha words: Shukla, Krishna.
  - Weekdays 1–7 (1 = Sunday): Sunday Ravivara (the Sun) · Monday Somavara (the Moon) · Tuesday Mangalavara (Mars) · Wednesday Budhavara (Mercury) · Thursday Guruvara (Jupiter) · Friday Shukravara (Venus) · Saturday Shanivara (Saturn).
  - Yogas 1–27: Vishkambha, Priti, Ayushman, Saubhagya, Shobhana, Atiganda, Sukarma, Dhriti, Shula, Ganda, Vriddhi, Dhruva, Vyaghata, Harshana, Vajra, Siddhi, Vyatipata, Variyan, Parigha, Shiva, Siddha, Sadhya, Shubha, Shukla, Brahma, Indra, Vaidhriti.
  - Karanas 1–11 (engine IDs): Bava, Balava, Kaulava, Taitila, Gara, Vanija, Vishti, Shakuni, Chatushpada, Naga, Kimstughna.
  - Months 1–12 (amanta, D-205): Chaitra, Vaishakha, Jyeshtha, Ashadha, Shravana, Bhadrapada, Ashwin, Kartika, Margashira, Pausha, Magha, Phalguna. Word "Adhika".
  - Years 1–60 (samvatsara, Prabhava = 1987, D-205): Prabhava, Vibhava, Shukla, Pramoda, Prajapati, Angirasa, Shrimukha, Bhava, Yuva, Dhata, Ishvara, Bahudhanya, Pramathi, Vikrama, Vrisha, Chitrabhanu, Subhanu, Tarana, Parthiva, Vyaya, Sarvajit, Sarvadhari, Virodhi, Vikriti, Khara, Nandana, Vijaya, Jaya, Manmatha, Durmukhi, Hevilambi, Vilambi, Vikari, Sharvari, Plava, Shubhakrit, Shobhakrit, Krodhi, Vishvavasu, Parabhava, Plavanga, Kilaka, Saumya, Sadharana, Virodhikrit, Paridhavi, Pramadi, Ananda, Rakshasa, Nala, Pingala, Kalayukti, Siddharthi, Raudri, Durmati, Dundubhi, Rudhirodgari, Raktakshi, Krodhana, Akshaya.
- **No lucky or unlucky labels** on any value (e.g. Vishti karana, Vyatipata yoga; D-031). The hora lord and the two "% left" values stay in the data, not on screen (D-201).
- **`panchanga: null`:** the heading and one-liner stay; the tiles are replaced by state F (§6.12) in an `accent-soft` notice.
- **Screen readers:** each tile reads as one item ("Tithi: Krishna Pratipada, 1st day of the waning Moon"); the "i" buttons as §3.8; the section heading has its `-title` id for the contents panel.

### 6.12 Empty and error states (States board)
| State | Where | Content |
|---|---|---|
| A · No saved charts yet | Profiles | Gold star, h2, "Every chart you make is kept here, in this browser only.", primary "Make a chart" |
| B · Calculating | Chart page / form | "Calculating your chart…", an indeterminate gold bar, "Usually a second or two." (`aria-live="polite"`) |
| C · Could not calculate | Form / chart page | "We couldn't reach the calculator", "Your connection may have dropped for a moment. Your details are still in the form, so nothing is lost.", quiet "Try again" (`role="alert"`) |
| D · Place not found | Place search | "No places found. Try another spelling or a nearby town." + "Enter coordinates yourself" |
| E · Time happened twice | Form | The 0.2.13 repeated-time question as two quiet buttons |
| F · Part with no data | Panchanga card | "Not available for this birth: it falls before the first sunrise our data covers, on 1 Jan 1800. The rest of the chart is complete." |
| G · Page not found | 404 | "This page isn't here", "The link may be old or mistyped. Your saved charts are safe.", primary "Go to the home page" |

## 7. Drawn charts (SouthChart, Charts · 0.5.2)

### 7.1 South Indian
- 400 × 400 viewBox SVG, scaled to width; outer frame radius 10, grid lines `field-border` 1 px; centre 2 × 2 block in `raised`.
- Fixed sign boxes: Pisces top-left, Aries, Taurus, Gemini along the top; Cancer, Leo down the right; Virgo, Libra, Scorpio, Sagittarius along the bottom (right to left); Capricorn, Aquarius up the left (D-101).
- Each box: **full sign name bottom-left** ("Aries" … "Pisces"; full names since 0.5.2, D-163 corrects D-161; **11 units** since 0.5.5, `muted`: 9.02 px at 360 px, 9.85 px at 390 px; no collision in any box of the 29 reference births), **house ordinal top-right** ("1st"…"12th", from the Lagna), planets centred (17 units, 500, `ink`), two per line, "Sa (R)" for retrograde. **Lagna box:** `accent-soft` fill, a gold 1.6 px diagonal across its top-left corner, "La" on its own first line in `accent-text` 600.
- Centre: **only "Rasi (D1)" or "Navamsa (D9)"** (or the chosen divisional chart), in larger Fraunces type (D-148, D-154; about 20 units since D-170, was 24); chart name, date, time and place are in the caption line above the chart (§6.3). No Moon lines (D-129).
- **D9 (D-143):** houses counted from the D9's own Lagna, whose box gets the Lagna marks; "(R)" shown as in the D1, never on Rahu / Ketu.
- **Sizes as built (D-145):** at 390 px planets 15.2 px, sign names and ordinals 9.0 px; at 360 px 13.9 / 8.2 px. Crowded boxes shrink planet text one step at a time, never below 9.5 units. Degrees stay out of the boxes (D-108).
- The SVG has `role="img"` and a full `aria-label` sentence (chart name, date, time, place); the caption above is hidden from screen readers because the label repeats it; the planet table remains the text alternative (NFR-ACC-01).

### 7.2 North Indian
- Same frame; houses fixed: square, both diagonals, inner diamond; the 1st house is the top diamond (soft `accent-soft` fill), counting counter-clockwise.
- In each house: the **short sign name** (Ari, Tau, Gem, Can, Leo, Vir, Lib, Sco, Sag, Cap, Aqu, Pis; 11 units `muted`) placed towards the centre, planets (15 units) in the open part of the house (D-130). At 360 px: planets 12.3 px, sign names 9.0 px (D-145).
- No centre text; the caption line above the chart (§6.3) carries the chart name, date, time and place (D-145, D-148). The North chart takes exactly the same square and the same space as the South (D-148). D9 and (R) rules as §7.1.

### 7.3 Guide card "How to read your chart" with the index (0.5.5, D-158, D-161)
- Every drawn chart keeps an index (D-130). **On the chart page the index now lives inside the guide card**, opened by "How to read your chart ›" (§6.3 item 6); the separate "Index" button and its pop-up of 0.5.2.1 are removed (D-158). Downloads (0.8.4) still print the index under each chart.
- **Frame:** the same frosted dialog as the house card (§7.4: ~90% `card` + backdrop blur, ✕ / Esc / Back / outside click, focus trapped and returned to the link), growing from the link (motion 6). Phones: as the house card (full width minus 8 px each side, top corners 20 px). Desktop: a centred card at most 640 px wide (it is reading text), from under the header, top corners 16 px. Content scrolls inside.
- **Content (Index first, D-164/D-165):** eyebrow "GUIDE", h1 "How to read your chart", then the index (**Signs**, **Planets**; last bullet below), a hairline, then five short sections, each with a sub-heading (16 px / 26 px body, `ink`). **Every heading in the card (Signs, Planets, The boxes … The switches) uses the same §3.12 style and size**:
  - **The boxes:** "Each box is one sign of the zodiac, named in its corner. In the North style the names are short: Ari is Aries, Tau is Taurus, and so on."
  - **The letters:** "The letters inside are planets: Su is the Sun, Mo the Moon, Sa Saturn. "(R)" means the planet seemed to move backwards in the sky when you were born."
  - **Where it starts:** ""La" marks your Lagna, the sign rising in the east when you were born. That box is your 1st house; the houses count on from there, shown by the number in each corner. In the North style the 1st house is always the top diamond."
  - **Going deeper:** "Tap any box to open that house: what it is about, its sign, the planets in it and when it is active. Under each planet, "More about …" shows what it rules, what it looks at and its own periods." ("Click any box …" on pointer devices.)
  - **The switches:** "Rasi is your main chart. Navamsa splits each sign into nine and is read alongside it. South and North are two ways of drawing the same chart." On wide screens, where both charts show (§6.3): "Rasi, on the left, is your main chart. Navamsa, on the right, splits each sign into nine and is read alongside it. South and North are two ways of drawing the same chart." (D-165) Both wordings gain one sentence from 0.6.3.3.2 (D-208): "Transits (today), in the same list, shows where the planets are today, with your birth Lagna as the 1st house."
  - **The index, shown FIRST** (no "INDEX" eyebrow): **Signs** (the twelve "Ari Aries … Pis Pisces" pairs) and **Planets** ("La Lagna, rising sign · Su Sun · Mo Moon · Ma Mars · Me Mercury · Ju Jupiter · Ve Venus · Sa Saturn · Ra Rahu · Ke Ketu · (R) retrograde"), headings in the same style as the five sections; abbreviation 600 `ink`, name `muted`; 3 columns on phones, 4 on desktop (the 0.5.2.1 index layout).
- All words come from `en.json` (D-063).
- Tapping or clicking any box of a chart opens its house card (§7.4, FR-CH-04, D-154).

### 7.4 House card (0.5.4, D-154, D-155; planets inside from 0.5.5, D-158)
- **Opens** when any box of a drawn chart is tapped or clicked (D1 or D9, South or North): the card grows out of that box (motion 6, §2); closing shrinks it back into the box. The whole box is the target (≥ 44 px); hover on pointer devices: gold `accent` outline and a slight lift (×1.03) of the box; **the outline shows on all four sides of every box**, also where a box touches the chart's outer frame (the drawing keeps a few px of room around it; North outlines follow the triangle or diamond shape), South and North, D1 and D9 (D-164 item 7). The hint line sits directly under the chart (§6.3 item 4, D-161). It replaces the 0.5.3 box pop-up and the click-on-letters.
- **Frame:** a dialog (`role="dialog"`, labelled by its title, focus trapped, focus returns to the box) over the chart page; desktop: the page-content width (max 1120 px), from just under the header to the bottom of the screen, top corners 16 px; phones: full width minus 8 px each side, from under the header, top corners 20 px. Content scrolls inside. **Surface:** the theme's `card` colour at about 90% (light `rgba(255,255,255,0.9)`, dark `rgba(23,28,48,0.9)`) with a backdrop blur of about 18 px, 1 px `line` edge and a soft shadow; text contrast measured in both themes over the busiest part of the page; without backdrop-filter support the card is fully solid. **Closes** with the ✕ (44 px, top right), Esc, the browser Back button (opening adds a history entry; no new page) or a click/tap outside, returning to the chart at the same scroll position.
- **Top row:** a house dropdown (native select, §3.4; "1st · Leo … 12th · Cancer" in house order, the current one selected; switching changes the card's content in place) and the ✕. Eyebrow "HOUSE" ("NAVAMSA HOUSE" for D9).
- **Content (D1):** h1 "<nth> house · <Sign>"; the approved one-line house meaning (body-lg) and the house description (2–3 sentences, `muted`); four inner cards (two columns on desktop, one on phones), each with a §3.12 sub-heading: **The sign here** (sign name in Fraunces, the sign line, and "Its lord <Planet> sits in your <nth> house (<Sign>) →", which **switches the card to that house** in place, with the lord's opener open (from 0.5.5; before, it linked to the planet page); when the lord sits in this house: "Its lord <Planet> sits right here, in your <nth> house." without a link; **1st house only:** one more line "Your Lagna: <deg>°<min>′ <Sign> · <Nakshatra>, pada <n>." (the Lagna page's facts, D-158)), **Planets in this house** (each planet: name in Fraunces, its one-line nature, "In <Sign> · <Nakshatra>, pada <n> · <dignity>" with "(R)" at the end when retrograde, and from 0.5.5 a **"More about <Planet>" opener** (§3.9, closed by default, `accent-text` 600 label with the §3.12 underline) instead of the link to the planet page; none: "No planets here."). **Opener content** (D-158), each fact a 12 px 600 uppercase `muted` label over a 14 / 22 px line, indented with a 2 px `line` guide: **Navamsa** (the planet's D9 sign, e.g. "Cancer"; D-162 b), **Rules** ("Your 6th house (Capricorn) and 7th house (Aquarius)."; Rahu/Ketu: no line, D-012); **Looks at** (houses its graha drishti falls on, with signs and the planets in them; Rahu/Ketu: no line); **Looked at by** (planets whose drishti falls on its house, with the house they look from; none: "No planet looks at it."); **Its periods** (its own Mahadasha: running now with end date, next with start date and length, or the years it ran; and its Antardasha inside the current Mahadasha with dates, the house card's "when active" wording, D-155); **Today in the sky** (sign, "<nth> from the Moon", "<nth> from the Lagna", "(R)" when retrograde today; for Jupiter, Saturn, Rahu/Ketu also "next sign change <date>"); **Sade Sati** (Saturn only: the status line of §6.7 with "until <date>", linking to the Sade Sati section, which closes the card first); Sun and Moon carry "Never retrograde" where retrograde would be shown. No planet-level life areas in the opener (D-162 c; the house's life areas are in the card, a planet's in its 0.6.1 period card). Combust, when combust, follows the facts line ("Combust: close to the Sun"). Mercury, Venus etc. in the same house each get their own opener. **Looking at this house** (planets whose graha drishti falls on it, D-012, with the house they look from, plus the explainer line; none: "No planet looks at this house."), **Life areas** (the areas whose houses include this one, Requirements §6.6; Health keeps its wellness line). Then **When this house is active** (Now / Next per D-155, tier colours and labels as §6.4) and **What this means for you** (`accent-soft`, "Coming soon" tag, "A plain-language reading of <the planets in / the sign of> your <nth> house comes in a later version of Jathag.").
- **In today's sky (0.6.3.1, D-186; D1 cards only):** an inner card after "When this house is active" with the §3.12 sub-heading "In today's sky", the line "Passing through this house on <date>:" (the calculation moment, birth clock) and one 44 px link row per planet whose sign today is this house's sign (Rahu and Ketu included): the name (15 px 500) and, on the right in `muted`, "until <date>" for Saturn, Jupiter, Rahu and Ketu (their next sign change in the data) or "today" for the other five, with "→"; each opens that planet's transit card (§9.2) on top. None: "No planet is passing through this house today." Navamsa cards: no block.
- **0.6.3.3 (D-194; L2 A, A8 A):** D1 cards show the house's life area as the eyebrow: "HOUSE · <AREA HEADING IN CAPITALS>" (e.g. "HOUSE · INTELLIGENCE, EDUCATION, CREATIVITY & CHILDREN"; wraps on phones), the h1 unchanged ("5th house · Sagittarius"). The inner card **"Life areas" goes**. The **6th** card adds "General wellness only, not medical advice." (13 px `muted`) under its description (L5 A). The one-line meanings and descriptions are replaced by the approved set (D-194):
  - 1st: "You as a person: your body and energy, your personality, how you come across and how you meet life." / "The 1st house is the sign that was rising at your birth, the Lagna. It stands for you: your body and energy, your personality and the way you come across to others. Every other house is counted from here."
  - 2nd: "Money and savings, family, speech, food and the values you hold." / "The 2nd house is about what you build up and hold on to: money, savings and the things you value. It covers your family, the food you grew up with, and speech: how you use your voice."
  - 3rd: "Communication and effort, courage and initiative, siblings, short trips and hobbies." / "The 3rd house is about reaching out and trying: how you speak, write and share ideas, and the courage to act on them. It covers younger siblings, neighbours, short trips and the hobbies you put effort into."
  - 4th: "Home and family roots, mother, property and vehicles, comfort and inner peace." / "The 4th house is your base: the home you live in, property and vehicles, and the comfort you come back to. It is linked with your mother and the care you grew up with, and with a settled, peaceful heart."
  - 5th: "Intelligence and education, creativity, children, romance and joy." / "The 5th house is about the mind and what you create: intelligence, studies and the way you learn, creativity, romance and play. It is also the house of children."
  - 6th: "Health habits and daily routines, work and service, debts, competition and overcoming obstacles." / "The 6th house is about everyday effort: daily routines and health habits, the work and service you give, debts and competition. It shows how you deal with obstacles and keep going."
  - 7th: "Marriage and close relationships, business partners, contracts and how you deal with others." / (as before) "The 7th house sits opposite the Lagna, so it shows the people who stand across from you: a spouse or life partner, close business partners and anyone you make an agreement with. It describes how you meet others one to one, and what you look for in them."
  - 8th: "Deep change and renewal, hidden matters and research, inheritance and shared resources." / "The 8th house is about deep change: the endings and new starts that reshape you, and what lies beneath the surface. It covers research and hidden matters, and money you share with others, such as a partner's income, an inheritance or insurance."
  - 9th: "Good fortune and dharma, faith and beliefs, higher learning, teachers and mentors, father and long journeys." / "The 9th house is about meaning and good fortune: your dharma (the path that feels right), faith and beliefs, and the teachers and mentors who guide you. It covers higher learning, your father and long journeys that widen your view."
  - 10th: "Career and profession, achievement, reputation and public life." / "The 10th house is the top of the chart: your career and profession, the work you are known for and what you achieve. It shows your reputation and how you are seen in public life."
  - 11th: "Income and gains, rewards for your effort, friends and networks, hopes and aspirations." / "The 11th house is about what your efforts bring back: income, gains and rewards, and the hopes you work towards. It also covers friends and wider circles, the networks and communities that help you get there, and elder siblings."
  - 12th: "Spending and letting go, rest and solitude, foreign lands, spiritual life and liberation." / "The 12th house is about what you let go of and what lies beyond the everyday: spending, rest and sleep, time alone, and spiritual life with its idea of liberation (moksha). It also covers faraway places, such as living, studying or working abroad."
- **0.6.3.3.1 (D-197 Q3 A, D-198; board "HouseSticky"):** the card's **top row (house dropdown + ✕) stays fixed** at the top of the card while its content scrolls under it (sticky; a 1 px `line` appears under it once scrolled; the row's background is the card colour, near-solid). The **"HOUSE · <area>" eyebrow is removed** (amends the 0.6.3.3 bullet) and the repeated h1 "<nth> house · <Sign>" goes: **the h1 is the life area** (Fraunces, e.g. "Intelligence, education, creativity & children"), then the meaning and the description. The dialog's name: "<nth> house, <Sign>: <area>". Navamsa and other divisional cards keep their h1 ("Navamsa 5th house · Sagittarius") under the same fixed row.
- **Opened from the planet table** (§6.9): the card opens on that planet's D1 house with its opener open and scrolled into view; the hint and motion as from a box (the card grows from the table name).
- **Content (D9):** facts only (no openers, D-158): h1 "Navamsa <nth> house · <Sign>" (houses from the D9 Lagna), the sign line and lord (and where the lord sits in the D9), planets in it, and the note "Navamsa house meanings come with the readings in a later version of Jathag." No life areas or timing.
- Reduced motion: the card fades in and out (no growth). Page never wider than the screen (D-120).


### 7.5 Divisional charts (0.6.1, D-167, D-168)
- **Which and when:** 0.6.1.1 D2 Hora, D3 Drekkana, D4 Chaturthamsa, D7 Saptamsa, D10 Dasamsa, D12 Dwadasamsa; 0.6.1.2 D16 Shodasamsa, D20 Vimsamsa, D24 Chaturvimsamsa, D27 Bhamsa, D30 Trimsamsa, D40 Khavedamsa, D45 Akshavedamsa, D60 Shashtiamsa; 0.6.1.3 (group "Additional charts", after the Shodashavarga group, in this order, D-176) D5 Panchamsa, D6 Shashthamsa, D8 Ashtamsa, D11 Rudramsa. With 0.6.1.3 the list holds 19 charts (Shodashavarga D2 … D60 without D1, then the four additional). Names in the dropdown as "<Name> (D-n)"; on the phone control and centre "<Name> (Dn)".
- **Calculation:** engine and API, each sub-step for its own charts, with the JHora answer key's tests switched on for them (`tests/reference/expected/*.json` → `divisional`); methods as the founder's JHora export settings (D-070: D-2 Parasara hora, D-3 and D-4 standard Parasara, D-30 standard Trimsamsa, others JHora's traditional versions); signs must match exactly for all 29 births.
- **Drawing:** exactly as the Navamsa (§7.1, §7.2): houses counted from that chart's own Lagna, whose box gets the Lagna marks; "(R)" as in the D1, never on Rahu / Ketu; South centre "<Name> (Dn)" in the centre type (about 20 units since D-170; long names one step smaller, about 17).
- **Long names (D-172):** a name must always show in full. On the phone switch's second half and in the South centre, the font is reduced as far as needed for the whole name to fit (no lower limit; the sign-name size no longer applies), and "(Dn)" may go on a second line (e.g. "Chaturvimsamsa" / "(D24)") when that keeps the text larger; the switch keeps its height (44 px) and stays the same size as South | North. The longest 0.6.1.2 names: "Chaturvimsamsa (D24)", "Akshavedamsa (D45)", "Shashtiamsa (D60)".
- **House cards:** facts only, as the Navamsa card (§7.4 D9): eyebrow "<NAME> HOUSE", h1 "<Name> <nth> house · <Sign>", the chart's note at the top, the sign line, its lord and where the lord sits in that chart, the planets in it, and "<Name> house meanings come with the readings in a later version of Jathag."
- **Notes (founder-approved, D-168), the gold note under the right chart:**
  - **Hora (D-2).** Each sign split into two halves. Read for money and resources. In this method every planet sits in Cancer or Leo; that is expected.
  - **Drekkana (D-3).** Each sign split into three parts. Read for siblings, courage and your own effort.
  - **Chaturthamsa (D-4).** Each sign split into four parts. Read for home, property and a settled life.
  - **Saptamsa (D-7).** Each sign split into seven parts. Read for children and what you create.
  - **Dasamsa (D-10).** Each sign split into ten parts. Read for career, work and standing in public life.
  - **Dwadasamsa (D-12).** Each sign split into twelve parts. Read for parents and family roots.
  - From D16 upward each note ends with "Very sensitive to birth time: a few minutes can change this chart." Approved for 0.6.1.2 (D-170):
  - **Shodasamsa (D-16).** Each sign split into sixteen parts. Read for comforts, vehicles and everyday happiness. Very sensitive to birth time: a few minutes can change this chart.
  - **Vimsamsa (D-20).** Each sign split into twenty parts. Read for spiritual life and devotion. Very sensitive to birth time: a few minutes can change this chart.
  - **Chaturvimsamsa (D-24).** Each sign split into twenty-four parts. Read for learning and education. Very sensitive to birth time: a few minutes can change this chart.
  - **Bhamsa (D-27).** Each sign split into twenty-seven parts. Read for strengths and weaknesses. Very sensitive to birth time: a few minutes can change this chart.
  - **Trimsamsa (D-30).** Each sign split into five unequal parts. Read for difficulties and how you meet them. In this method no planet sits in Cancer or Leo; that is expected. Very sensitive to birth time: a few minutes can change this chart.
  - **Khavedamsa (D-40).** Each sign split into forty parts. Read for what comes from your mother's side of the family. Very sensitive to birth time: a few minutes can change this chart.
  - **Akshavedamsa (D-45).** Each sign split into forty-five parts. Read for character and what comes from your father's side. Very sensitive to birth time: a few minutes can change this chart.
  - **Shashtiamsa (D-60).** Each sign split into sixty parts. The finest detail of the whole chart; tradition links it to past karma. Very sensitive to birth time: a few minutes can change this chart.
  - Approved for 0.6.1.3 (D-176); these four end without the birth-time line:
  - **Panchamsa (D-5).** Each sign split into five parts. Read for fame, recognition and the good you have earned.
  - **Shashthamsa (D-6).** Each sign split into six parts. Read for daily struggles, health habits and how you overcome obstacles.
  - **Ashtamsa (D-8).** Each sign split into eight parts. Read for sudden changes and how you come through them.
  - **Rudramsa (D-11).** Each sign split into eleven parts. Read for gains and the rewards of your efforts.
- **Transit chart (0.6.3.3.2, D-208):** an option group **"Today's sky"**, listed FIRST since 0.6.3.3.2.A (D-211; before that last), then "Shodashavarga" and "Additional charts", with one entry **"Transits (today)"** (phone switch half and South centre: "Transits"). Drawn like every chart (South and North), each graha in its sign at the calculation moment (`transits.positions`), (R) when retrograde today (never Rahu/Ketu), no degrees. **The 1st house is the birth Lagna:** the natal Lagna sign's box carries the Lagna marks and houses count from it (the D1's numbers, the Transits table's "From Lagna"). **Tapping a box opens the D1 house card** of that house with its "In today's sky" block scrolled into view (no new card kind). Gold note: "**Transits (today).** Where the planets are on <date>, laid over your houses: the 1st house is your birth Lagna. The slow planets, Saturn, Jupiter, Rahu and Ketu, shape the longer stretches." (<date> = the calculation moment on the clock at birth, "4 Dec 2026"). It is one more note in the note stack, so the left and right boxes stay level. The page still always opens on Navamsa.
- **Note boxes (D-170):** the bold title on its own first line, the explanation from the next line; the left (Rasi) and right note boxes are always the same height (as tall as the tallest note), so they line up.

## 8. Planet detail page (removed in 0.5.5, D-158)
- The ten planet pages of 0.5.3 (`/planet/<slug>`, Lagna included) and the planet dropdown of 0.5.4 are removed; their facts live in the house card's "More about <planet>" openers (§7.4) and, for the Lagna, in the 1st-house card.
- **Old addresses:** any `/planet/<slug>?profile=<id>` or `?sample` address redirects (permanent, 308) to `/chart` with the same `profile` / `sample` query; an address without them redirects to the home page. Nothing is opened automatically. Unknown slugs follow the same rule (this also removes the 0.5.3 "404 with status 200" note).
- Readings for "planet in sign / planet in house" (v0.7) go into the opener, under the facts.

## 9. Period cards (0.6.2, D-159; replaces the timeline page)
- There is **no separate timeline page and no whole-life strip** (D-159). The rows of §6.5 and the tiers of §6.4 open **period cards**: the house card's frame (§7.4: frosted, ✕ / Esc / Back / outside click, focus trapped and returned) growing from the tapped row (motion 6).
- **Mahadasha card:** eyebrow "LONG-TERM · MAHADASHA · <status>" (status as the row: DONE / NOW / NEXT / LATER), h1 "<Planet> Mahadasha", ✕. Then:
  - A summary block: "<start> – <end> · <n> years · age <a> to <b>"; for the current period the progress bar and "<percent>% · about <time left> left" (`accent-soft` fill, 1 px `accent` border); for others the same block without the bar.
  - **<Planet> in your chart** (§3.12 sub-heading): its one-line nature, "Sits in your <nth> house (<Sign>) →" and "Rules your <nth> (<Sign>) and <nth> (<Sign>) →" (each opens that house card on top, with the planet's opener open where it sits; Rahu/Ketu have no "Rules" line).
  - **Areas of life this period touches** (shown as chips from 0.6.3.3, see the D-194 bullet below)**:** the life areas linked to the period's planet by the D-104 rule (it rules or occupies the area's houses), listed as "Personality & self · Health & wellness · …", then the reason in `muted`: "Because <Planet> sits in your <nth> house and rules your <nth> and <nth>." Health keeps "General wellness only, not medical advice." (FR-LA). None: "No life area is linked to <Planet> by its houses."
  - **Its nine Antardashas (medium-term):** nine 44 px rows (planet name 15 px 500, dates 13 px), done ones `muted`, the current one `accent-soft` with a 1 px `tier-2` border and "· now"; each opens an **Antardasha card** on top. A line under the list: "Tap an Antardasha to open it with its nine short Pratyantardashas."
  - **What this period means** (`accent-soft`, "Coming soon" tag, "A plain-language reading of this period comes in a later version of Jathag.").
- **Antardasha card:** eyebrow "MEDIUM-TERM · ANTARDASHA", h1 "<Planet> Antardasha", a line "in the <Planet> Mahadasha"; the summary block (dates, length in months or years, ages, progress when current); **<Planet> in your chart** and **Areas of life this period touches** as above for the Antardasha lord; **Its nine Pratyantardashas (short-term):** nine rows with dates (not tappable), done `muted`, current with a `tier-3` border, "· now" and days left; "What this period means" Coming soon. Back / ✕ returns to the Mahadasha card.
- **0.6.2.A (D-181):** **cards opened from a "Right now" tier open on their own** (no card beneath that the reader did not open): ✕ / Esc / Back / outside click return straight to the page; in such a card the line "in the <Planet> Mahadasha" is a link that opens that Mahadasha card on top (closing it returns to this card). Cards opened from the Dasha rows keep the one-level-back stack. **Summary block on phones:** two lines (dates; then length · ages), one step smaller. **"<Planet> in your chart" on phones:** the "Sits in …" and "Rules your … and … →" links keep usable targets without the tall gap between wrapped lines.
- From "Right now" (§6.4): the Mahadasha tier opens the Mahadasha card, the Antardasha tier the Antardasha card (over its Mahadasha card), the Pratyantardasha tier the Antardasha card with the current Pratyantardasha highlighted.
- Dates on the clock offset at birth (D-098) with the clock note at the end of each card; the before-birth rule (D-113) applies to the first Mahadasha and its Antardashas.
- **0.6.3.3.1 fixed header (D-197 Q2 A, D-198; board "PeriodSticky"; also §9.1 and §9.2):** on period, Sade Sati and transit cards the **top row stays fixed** while the content scrolls (sticky, 1 px `line` under it once scrolled): the h1 (Fraunces 24, e.g. "Jupiter Mahadasha", "Sade Sati 2020 – 2028", "Saturn in Pisces"), a **status chip** (11 px 600 uppercase, `accent-soft` fill, 1 px `accent`, `accent-text`: NOW / DONE / NEXT / LATER / BEFORE BIRTH / RUNNING AT BIRTH; transit cards have none) and the ✕. **The eyebrow line above the title is removed on all three** ("LONG-TERM · MAHADASHA · …", "MEDIUM-TERM · ANTARDASHA", "SADE SATI · …", "TODAY'S SKY · …"); the Antardasha card keeps its "in the <Planet> Mahadasha" line under the fixed row; the transit card's first line becomes "On <date>" (`muted`, the calculation moment, birth clock) before its summary. The words long-term / medium-term / short-term no longer appear in the cards (still in Right now and the Dasha rows).
- **Sade Sati inside period cards (0.6.3.1, D-186 Q4, D-187 D1 A; replaces FR-TM-05's "layer"):** in Mahadasha and Antardasha cards, after "Areas of life this period touches", when a Sade Sati overlaps the period: an inner card with the sub-heading "Sade Sati during this period", one line per overlapping Sade Sati: "<overlap start> – <overlap end>: <phase> phase" (several phases: "rising, peak and setting phases"; the whole period inside one phase: "<Phase> phase all through this period: Saturn in <Sign>, your <nth> house."), then the link "Open the Sade Sati of <years> →" (opens the Sade Sati card on top). No overlap: no block.
- **Sign changes still to come (Antardasha cards only, D-187 D2 A):** when Saturn, Jupiter or Rahu/Ketu change sign after the calculation moment and before the period ends (from the chart's sign-change data, which starts at each planet's latest change, D-099), an inner card "Sign changes still to come in this period": one row per change, date (`muted`, fixed column) and text in the "Next sign changes" wording ("Rahu into Capricorn, Ketu into Cancer", "Jupiter moves back into Cancer", "Saturn enters Aries", "Jupiter enters Leo for good"), then "From today on, for Saturn, Jupiter, Rahu and Ketu." Never earlier changes; none: no block.
- **Areas of life this period touches (0.6.3.3, D-194 A6 A):** chips instead of a line of names: one pill per linked house in house order, "<nth> · <Short name>" (e.g. "1st · Self", "5th · Education", "8th · Transformation"; the ordinal 600 `accent-text`), min 40 px tall, 8 px apart, wrapping; each opens that house card on top. The reason line ("Because <Planet> sits in your <nth> house and rules your <nth> and <nth>.") stays under them; the wellness line when the 6th is among them; none: "No house is linked to <Planet>." (Rahu/Ketu: by occupation only, as D-104).
- The visual sign strip is 0.6.3.2.

### 9.1 Sade Sati card (0.6.3.1, D-186, D-187)
- Opened from a Sade Sati row or the status card (§6.7) and from links in transit cards (§9.2), period cards (§9) and Saturn's "More about" opener (§7.4, which now opens this card instead of jumping to the section); the period card frame (§7.4/§9), growing from the opener, stacking like period cards (a link opens on top; ✕ / Esc / Back / outside click close one level).
- Eyebrow "SADE SATI · <NOW / DONE / NEXT / LATER>" (a period running at birth: "SADE SATI · RUNNING AT BIRTH"), h1 "Sade Sati <start year> – <end year>", ✕.
- **Summary block** (as period cards, two lines on phones): "<start> – <end>"; "about <n> years · age <a> to <b>"; when running, the bar and "<percent>% · about <time left> left" (`accent-soft`, 1 px `accent`).
- **The three phases** (sub-heading): the three-part bar of §6.7 (widths by real duration, the current phase `accent`, a "Today" marker only when running); then one block per phase, separated by `line`: "<Phase> · from <date>" (600, "· now" on the current one in `accent-text`), the sentence "Saturn in <Sign>, the sign before your Moon sign." / "…, your Moon sign." / "…, the sign after your Moon sign.", and the link "Your <nth> house (<Sign>) →" (D1 house from the Lagna; opens that house card on top).
- **Saturn's moves** (sub-heading): one line per sign in date order, merged as "All sign changes" (§6.8): "<Sign>: enters <date> · moves back <date> · enters for good <date>", ending with the sign after the setting sign; then "When Saturn enters <Sign> for good, this Sade Sati ends." Dates outside the data in words ("before 1800 (outside our data)").
- **Dasha periods during this Sade Sati** (sub-heading, D-187 D3 A): one 44 px link row per overlapping Mahadasha ("<Planet> Mahadasha" with "until <date> →" / "from <date> →" / "<start> – <end> →" in `muted`; the running one `accent-soft` with 1 px `accent`), each opening its Mahadasha card on top; under each, "Antardashas inside it: <Planet> · <Planet> · …" (or "Antardasha inside it: …") listing the overlapping Antardashas as small `accent-text` 600 links, the running one in `tier-2` with "(now)", each opening its Antardasha card on top.
- **What this Sade Sati means** (`accent-soft`, Coming soon), then the clock note. No fear-based words anywhere (D-031).

### 9.2 Transit card (0.6.3.1, D-186; L7 A)
- Opened from a "Planets today" row (§6.8) or an "In today's sky" row (§7.4); same frame and stacking.
- Eyebrow "TODAY'S SKY · <DATE>" (the calculation moment on the birth clock), h1 "<Planet> in <Sign>"; when retrograde today, a `muted` line "(R) Seems to move backwards in the sky right now." (never on Rahu/Ketu).
- **Saturn, Jupiter, Rahu, Ketu:** a summary block (`accent-soft`, 1 px `accent`): "In <Sign> since <date>" (its latest entry into this sign; a planet now back in an earlier sign: the date it moved back) and "Moves into <Sign> on <date>" (its next change in the data; a move back: "Moves back into <Sign> on <date>").
- **Where it passes for you** (sub-heading): "Your <nth> house (<Sign>), counted from your Lagna →" (opens that house card on top) and "The <nth> sign from your Moon sign (<Moon sign>)."; the five fast planets also "Also in <Sign> today: <Planet> · <Planet>" as links to those transit cards (all nine may show it; leave it out when alone).
- **Saturn only, when a Sade Sati is running:** a card-link "Part of your Sade Sati" with "<Phase> phase, until <date> →" (opens the Sade Sati card).
- **Its next sign changes** (Saturn, Jupiter, Rahu/Ketu): the next three signs as merged lines (§6.8 wording; Rahu/Ketu one line per change), then "All of <Planet>'s changes for the next 10 years are under Transits."
- **<Planet> in your birth chart** (sub-heading): "Sits in your <nth> house (<Sign>) →" (+ "(R)" when retrograde at birth; opens that house card with the planet's opener open).
- **Sun, Moon, Mars, Mercury, Venus:** no dates (L7 A); the `muted` line "<Planet> moves through a sign in a few weeks, so Jathag gives sign-change dates only for the slow planets: Saturn, Jupiter, Rahu and Ketu." (the Moon: "in about two and a half days").
- **What this transit means** (`accent-soft`, Coming soon) and the clock note (only when the card shows a date besides today).

## 10. Life-area page (LifeArea · 0.7.5)
- Back link, eyebrow "LIFE AREA", h1 (area name), one-liner naming its houses in plain words.
- **Health only:** the wellness notice directly under the title (§3.11): "**General wellness only, not medical advice.** For any health concern, please talk to a doctor." (FR-LA-04).
- "Active now" card when a current period touches the area (with the "why" pop-up).
- House tiles (one per house of the area): "1st house · Leo", what the house is about, its ruler and occupants.
- "Planets linked to this area" (link rows with reasons).
- **"Periods that touch this area"** (D-130): Mahadasha cards (label "LONG-TERM · MAHADASHA" in `tier-1` with an 8 px bar swatch, Fraunces planet name, "Now"/"Next" tag, dates, the reason) and inside each the Antardashas whose planet is linked (label "MEDIUM-TERM · ANTARDASHA" in `tier-2` with a 6 px swatch; rows with planet in `tier-2`, reason, dates). How far ahead the list goes is decided in 0.7.5 (the mockup shows today to 2046 plus a line pointing to the timeline); the rule is broad (D-105), so keep it scannable.
- "What this means for you" reading card ("Coming soon" until the content exists), then chips for the other areas.

## 11. Saved profiles (Profiles · 0.4.7)
- Eyebrow "SAVED PROFILES", h1 "Your charts", primary "New chart" (right on desktop, under the title on phones).
- Notice (FR-PROF-03, exact): "Profiles are saved only in this browser. Clearing browser data removes them."
- Profile cards (auto-fill, min 300 px): name (Fraunces 22), "date · time", place; **Open** (primary) · **Edit** · **Delete** (quiet), each 44 px. **Since 0.6.2.A (D-181):** the card's upper part (name, date · time, place) opens the chart like Open (pointer cursor and the card hover outline there; no extra tab stop, Open stays the keyboard target). **Delete** on hover and focus: 2 px border and text in the new `danger` token (light and dark values measured at AA on `card`).
- Delete asks inside the card (`role="alertdialog"`): "**Delete <name>'s profile?** It is removed from this browser and can't be brought back." with **Keep it** (filled, the emphasised choice) and **Delete** (quiet, with the `danger` hover/focus accent) (D-181; was the reverse). Focus starts on "Keep it". A click or tap anywhere outside the check, or Esc, cancels it and returns the card to normal (focus back on its Delete).
- **0.6.3.3.1 (D-197 Q1 A):** this pop-up and the sample chart's "Make your own chart" pop-up **close on an outside click** (as ✕ and Esc); what was typed stays in the form while the visitor is on the same page (reopening shows it), held only in that page's memory (never in browser storage or sent anywhere), and is gone after leaving or reloading the page. A successful submit clears it.
- **0.6.3.4 (D-213): pop-ups for typing dim the page (FR-UI-17).** The three birth-form pop-ups (this "New chart", the sample chart's "Make your own chart" and the chart page's "Edit details", §6.1) put a scrim over everything behind them, the sticky header and the stars included, and carry a visible shadow above and below. **Light:** scrim `rgba(35,31,26,0.20)`; pop-up shadow `0 -12px 32px rgba(35,31,26,0.16), 0 20px 48px rgba(35,31,26,0.22)`. **Dark:** scrim `rgba(5,7,14,0.30)`; shadow `0 -12px 32px rgba(0,0,0,0.45), 0 20px 48px rgba(0,0,0,0.55)` plus a 1 px inside edge of `ink` at 8%. The scrim fades in and out with the pop-up (instant with reduced motion); clicking it is the "outside click" that closes. House, period, Sade Sati, transit and guide cards stay as they are (no scrim). Values may be tuned by eye within ±5 points of opacity; report any change. **From 1024 px (D-214)** these three pop-ups **float in the middle of the window** instead of rising from the bottom edge: still horizontally centred at most 640 px wide, vertically centred with at least 24 px clear above and below (taller content scrolls inside), all four corners 16 px, a full 1 px border, so the shadow shows above and below. Under 1024 px they rise from the bottom as before (shadow above). The grow-from-the-button motion stays; detail cards keep their bottom position.
- **"New chart" on this page (D-181)** opens the birth form in a pop-up (the house-card frame, §7.4; phones as the house card, desktop centred, at most 640 px, content scrolls inside): the same form as the home page; submitting saves the profile and opens the chart; ✕ / Esc close it, **an outside click does not** (typed details are kept from accidental loss). The header's "New chart" still goes to the home page.
- Empty: state A.

## 12. Settings (Settings · 0.8.2)
- Eyebrow "SETTINGS", h1 "How Jathag looks and calculates", "Saved in this browser." (FR-PROF-04).
- Card 1 (beginner): Chart style (South / North toggle, "The one you grew up with") · Theme (Light / Dark / Match device; default Light, D-181) · **Show advanced options** switch (48 × 28; off by default).
- Card 2 "ADVANCED" (only when the switch is on), per FR-SET-02 v1.13 (D-131): Ayanamsa **Lahiri** ("Lahiri is the one we verify against reference charts") · Rahu and Ketu **Mean node** · Houses **Whole sign** (these three shown as fixed values, for transparency) · Dasha year **365.25 days** with 360 and 365.2422 as choices (non-default values marked "not checked against reference charts") · "Seconds in the birth time" checkbox. No True node, Raman or KP in v1 (moved to v1.2, D-131).
- "Reset all settings" (quiet) and the line "Dates are always shown on the clock used at birth, so they match what your family's records say."

## 13. Downloads (Downloads · 0.8.4)
- Trigger: the Download buttons on the chart page (§6.1). Phone: bottom sheet; desktop: dialog (§3.11).
- Title "Download", sub-line "Made in your browser. Nothing is sent anywhere." (FR-DL-03), close button.
- "What to include": one checkbox card per item (56 px, selected = `accent-soft` + `accent` border), items as FR-DL-01 (Birth chart · Navamsa chart · Planet positions · Planet readings (once v0.7 exists) · Dasha periods · Right now, Sade Sati and transits · Life areas); settings used are always printed (FR-DL-04), not a checkbox.
- Chart style toggle; a result line in an `accent-soft` notice: "**You'll get:** an image of the birth chart (PNG)." when only the birth chart is ticked, otherwise "a PDF report with …" (FR-DL-02); primary button "Download image" / "Download PDF".
- The PDF layout itself is designed in 0.8.3.

## 14. About and FAQ (About, Faq · 0.9.5; wording finalised in 0.9.4)
- **About:** centred hero (eyebrow, h1 "A birth chart, *explained plainly*", 17/27 intro), divider, four short parts (h2 + paragraph): Accurate first · Honest, never fear-based · Private by default · Free and open; then "Who makes it" (link to Adithya), the not-advice notice with a Disclaimer link, primary "Make your chart". Linked from the footer and the menu (D-125).
- **FAQ:** eyebrow, h1 "Questions people ask first", "Short answers. No question is too basic."; questions as openers (§3.9; open = `raised` + gold underline under the question + turned chevron); "Something missing? Ask or report an issue". Answers are first drafts for 0.9.4. Each question has its own anchor (`/faq#birth-time`) so "i" pop-ups can link to it ("More in the FAQ").

---

## 15. Accessibility rules (NFR-ACC-01, WCAG 2.2 AA)
- Contrast: only token pairs listed in §1.2 for text; re-measure any new pair in both themes.
- Focus: 2 px solid `focus` outline with 2 px offset on every interactive element (`:focus-visible`).
- Touch targets ≥ 44 × 44 px (chips 40 px high are allowed only inside a row with 8 px gaps; prefer 44).
- Real elements: `<button>`, `<a href>`, `<input>` + `<label>`, `<fieldset>`/`<legend>` for grouped choices; no click handlers on `div`/`span`.
- Colour is never the only signal: dasha levels also differ by label and bar height; "current" also has a text marker ("You are here", "Now", "Active now"); errors also have text.
- Every chart has a text alternative; decorative SVG is `aria-hidden`.
- Reduced motion respected (§2). Pop-ups, sheets and the phone menu manage focus and close with Esc.
- Keep the page-width test (D-120) and extend it to every new page at 360 and 390 px.

## 16. Which step builds what

| Step | Builds | Spec sections |
|---|---|---|
| 0.4.5 App shell | Tokens + fonts + theme (incl. Match device) + star recolour, header, phone menu, footer, Beta band, layout grid, Button/Chip/Toggle/Field/Card/Divider/Tag/Notice components, page shells with titles (SEO groundwork); restyle the existing home and lists to the new tokens without rearranging them | §1–§4, §15 |
| 0.4.6 Full form | Home layout (§5.1 incl. the 1024 px rule) and the full form with "Which clock?", Advanced settings, errors | §5, §6.12 B–E |
| 0.4.7 Profiles | Saved profiles page, delete check, empty state | §11, §6.12 A |
| 0.5.1 Chart page | `/chart` with details bar, SectionNav, the section order, Right now, Dasha periods, Life areas list, Sade Sati, Transits, planet table; Opener, Progress, InfoPopup (terms) | §3.7–§3.10, §6 |
| 0.5.2 Charts | South/North × D1/D9 SVG with index; DMS / DD coordinates; "Near <place>" | §5.2, §7 |
| 0.5.2.1 / 0.5.2.2 Polish | Two full-width switches under the chart, Index button, automatic time zone; caption line and equal chart size, sub-heading underline, pop-ups closing promptly, per-planet sign changes, coordinate entry off when Advanced settings closes | §3.3, §3.8, §3.12, §5.2, §6.1, §6.3, §6.8, §7 |
| 0.5.3 Planets | Planet detail pages, planet list beside the chart | §8, §6.3 |
| 0.5.4 House cards | House card from every chart box, planet-page dropdown, "Rasi (D1)" centre, contents labels, hover feedback | §2, §3.10, §7.1, §7.4, §8 |
| 0.5.5 Planets in house cards | Centred Birth chart section, guide card with the index, "Compare charts" Coming soon, full sign names in the South chart, "More about <planet>" openers, planet table opening house cards, planet pages and planet list removed with redirects | §3.9, §6.3, §6.9, §7.1, §7.3, §7.4, §8 |
| 0.5.5.1 Side by side | Rasi and Navamsa side by side on wide screens with the second-chart dropdown, one chart below that, guide card with the Index first and one heading style, hover outline on all sides, shooting star | §2, §6.3, §7.3, §7.4 |
| 0.6.1.1–0.6.1.3 Divisional charts | D2–D60 and D5, D6, D8, D11 in the right chart's grouped dropdown, phone control with the arrow, facts-only house cards, notes; shooting star tuned | §2, §6.3, §7.5 |
| 0.6.2 Dasha rows and period cards | Full-width Mahadasha rows with dates, ages and status; Mahadasha and Antardasha cards; Right now tiers opening them | §2, §6.4, §6.5, §9 |
| 0.6.3.1 Transit and Sade Sati cards | Sade Sati rows and card, transit cards, "In today's sky" in house cards, Sade Sati and sign changes inside period cards, aligned date and age columns | §6.5, §6.7, §6.8, §7.4, §9, §9.1, §9.2 |
| 0.6.3.2 Sign strip | "The next 10 years": three strips replacing the "All sign changes" opener, detail box, hover/tap | §6.8 |
| 0.6.3.3.1 Card headers and wording | Fixed top rows on house, period, Sade Sati and transit cards (status chip, no eyebrow; house-card h1 = the area); pop-ups close on outside click and keep typed details on the page; home and header wording | §5.3, §7.4, §9, §9.1, §9.2, §11 |
| 0.6.3.3 Life areas by house | Twelve areas (engine), 4 × 3 tiles / phone active rows with the "lid" opener, house-card eyebrow and new words, period-card chips, Right now short names; sample chart "Make your own chart" pop-up | §6.1, §6.4, §6.6, §7.4, §9 |
| 0.6.3.3.2 Transit chart | "Transits (today)" in the second-chart dropdown and the phone list, drawn from `transits.positions` with the birth Lagna as the 1st house, boxes opening D1 house cards, note, guide sentence | §6.3, §7.3, §7.5 |
| 0.9.2 + 0.9.3 Panchanga | Panchanga section after Life areas: five tiles with values, plain lines and "i" texts, sunrise line, state F; contents entry | §3.10, §6.11, §6.12 F |
| 0.9.3.1 Month and year | Masa and samvatsara (engine, API, JHora tests); sixth tile; 3 × 2 layout | §6.11 |
| 0.6.3.4 Quick design fixes | Twinkling stars, longer shooting star with a fading tail, "Edit details" pop-up, dimmed pop-ups for typing with a shadow, Figtree body font | §1.3, §1.6, §2, §6.1, §11 |
| 0.7.5 | Life-area pages, "why" pop-ups, readings in their slots, Sources | §10, §3.8 |
| 0.8.2 / 0.8.4 | Settings; downloads | §12, §13 |
| 0.9.5 | About, FAQ, legal pages | §14 |

## 17. Left open on purpose (decide in the named step)
- English vs Sanskrit names on screens (D-063): the mockups use English planet and sign names with Sanskrit terms for periods (Mahadasha etc.) and the Sanskrit planet name on the planet page only. Confirm in 0.5.1.
- How far ahead a life-area page lists periods (0.7.5).
- ~~Panchanga card position (0.9.3)~~: decided, its own section after Life areas (D-201).
- Exact one-liner and FAQ wording (content steps 0.7.x, 0.9.2, 0.9.4).
- UI library: D-042 listed shadcn/ui, but it was never installed and the ten components above do not need it. If a step would benefit from it (or from any new dependency), Claude Code proposes it in its plan instead of adding it silently.
