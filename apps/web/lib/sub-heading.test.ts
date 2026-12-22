// Small sub-headings inside cards and panels get a short accent-gold underline (step 0.5.2.2, D-148
// item 2): one shared class `sub-heading` in globals.css, on the listed elements only; never on the
// section eyebrows ("BIRTH CHART", "RIGHT NOW" …) or field labels.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const WEB = join(import.meta.dirname, "..");
const read = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = read("app/globals.css");

/** Where it is applied (the list in the PR report). */
const PLACES: [file: string, element: RegExp][] = [
  // Step 0.6.3.1 (spec §6.7, §9, §9.1, §9.2, §7.4): the Sade Sati rows' title (the in-place "Saturn's sign
  // changes in this period" label went with the openers), the Sade Sati card's and the transit card's
  // groups, the house card's "In today's sky" and the period cards' two new blocks
  ["app/sade-sati-section.tsx", /<h3 id="sade-sati-all-title" className=\{`sub-heading ss-rows-title mt-8\$\{rows\.length > 0 \? " max-sm:hidden" : ""\}`\}>\s*\{card\.allTitle\}/], // "Every Sade Sati, birth to 120 years: 5 periods"
  ["app/sade-sati-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.phasesHeading\}/], // "The three phases"
  ["app/sade-sati-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.movesHeading\}/], // "Saturn's moves"
  ["app/sade-sati-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.dashasHeading\}/], // "Dasha periods during this Sade Sati"
  ["app/transit-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.whereHeading\}/], // "Where it passes for you"
  ["app/transit-card.tsx", /<span className="sub-heading house-card-sub block">\{c\.sadeSatiHeading\}<\/span>/], // "Part of your Sade Sati"
  ["app/transit-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.nextHeading\}/], // "Its next sign changes"
  ["app/transit-card.tsx", /className="sub-heading house-card-sub">\s*\{view\.birthHeading\}/], // "Saturn in your birth chart"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.sky\.heading\}/], // "In today's sky"
  // Step 0.9.5 (spec §14): the About page's small headings ("What you can do today", "Coming", "How Jathag
  // works", "Who makes Jathag"), the FAQ groups and the sections inside the full-text pop-ups
  ["app/about/about-page.tsx", /<h3 className="sub-heading about-sub">\{s\.heading\}<\/h3>/], // "1. Who we are" …
  ["app/about/about-page.tsx", /<h2 className="sub-heading about-sub">\{c\.heading\}<\/h2>/], // "What you can do today", "Coming"
  ["app/about/about-page.tsx", /<h2 className="sub-heading about-sub">\{s\.heading\}<\/h2>/], // "How Jathag works", "Who makes Jathag"
  ["app/about/about-page.tsx", /<h3 className="sub-heading about-sub">\{g\.heading\}<\/h3>/], // "Getting started" …
  ["app/period-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.sadeSati\.heading\}/], // "Sade Sati during this period"
  ["app/period-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.toCome\.heading\}/], // "Sign changes still to come in this period"
  ["app/right-now.tsx", /<h3 className="type-label sub-heading">\{t\.lists\.rightNow\.comingUp\}<\/h3>/], // "Coming up" card
  ["app/transit-list.tsx", /<h3 className="type-label sub-heading max-sm:hidden">\{tr\.nextTitle\}<\/h3>/], // "Next sign changes" card
  // Step 0.6.3.2 (spec §6.8, D-191): the sign strip's block
  ["app/sign-strip.tsx", /<h3 id="strip-title" className=\{`type-label sub-heading\$\{titleOnPhones \? "" : " max-sm:hidden"\}`\}>\s*\{s\.title\}/], // "The next 10 years"
  // Step 0.5.4 (spec §7.4): the house card's inner cards ("Life areas" removed in
  // step 0.6.3.3, D-194: the area is the eyebrow now)
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.sign\.heading\}/], // "The sign here"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.planets\.heading\}/], // "Planets in this house"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.looking\.heading\}/], // "Looking at this house"
  // (the house card's "Now" / "Next" labels went with D-155's now / next block in 0.7.5.4, D-255)
  // Step 0.7.5.3.1 (spec §6.13, D-250): each reading's title, "Your chart in words" and "Together here"
  ["components/reading-block.tsx", /<Heading className="sub-heading reading-title">\s*\{view\.title\}/], // "Leo Lagna" … (+ the Sade Sati card's "Now" mark since 0.7.5.3.2)
  ["app/chart-words.tsx", /className="sub-heading reading-group-title">\s*\{t\.readings\.chartWords\}/], // "Your chart in words"
  ["app/house-card.tsx", /<h3 className="sub-heading house-card-sub">\{c\.together\}<\/h3>/], // "Together here"
  // Step 0.7.5.3.2 (D-253, spec §6.13): the reading groups of Right now, Sade Sati and Transits, and the
  // "Mahadasha" / "Antardasha" sub-groups (in their tier colours)
  ["app/section-readings.tsx", /className="sub-heading reading-group-title">\s*\{r\.periodGroup\}/], // "What this period may bring"
  ["app/section-readings.tsx", /className="sub-heading reading-subgroup-title"\s+text=\{r\.mahadashaGroup\}/], // "Mahadasha"
  ["app/section-readings.tsx", /className="sub-heading reading-subgroup-title" text=\{r\.antardashaGroup\}/], // "Antardasha"
  ["app/section-readings.tsx", /className="sub-heading reading-group-title" text=\{t\.readings\.phaseGroup\}/], // "What this phase may bring"
  ["app/section-readings.tsx", /className="sub-heading reading-group-title">\s*\{t\.readings\.slowGroup\}/], // "The slow planets, from your Moon"
  // Step 0.8.4.2 (spec §13.2): the download pop-up's "PDF report"
  ["app/download-button.tsx", /<h3 id=\{headingId\} className="sub-heading download-pdf-heading">\s*\{p\.heading\}/], // "PDF report"
  // Step 0.5.5 (D-158, spec §7.3, §7.4): the guide card's headings (one element, mapped; since 0.5.5.1 all
  // seven, the index's "Signs" and "Planets" first, D-164 item 6) and the "More about <Planet>" opener
  // label. The 0.5.3 planet list and planet pages are gone.
  ["app/guide-card.tsx", /<h2 id=\{`\$\{titleId\}-\$\{p\.key\}`\} className="sub-heading guide-sub">\s*\{p\.heading\}/], // "Signs", "Planets", "The boxes" … "The switches"
  ["app/house-card.tsx", /<span className="planet-opener-label sub-heading">\{opener\.label\}<\/span>/], // "More about Saturn"
  // Step 0.6.2 (spec §9): the period cards' three groups (the 0.5.1 "Antardashas of …" label went with the
  // in-place Antardasha grid)
  ["app/period-card.tsx", /className="sub-heading house-card-sub">\s*\{p\.heading\}/], // "Jupiter in your chart"
  ["app/period-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.areasHeading\}/], // "Areas of life this period touches"
  ["app/period-card.tsx", /className="sub-heading house-card-sub">\s*\{view\.listHeading\}/], // "Its nine Antardashas (medium-term)"
];

describe("the gold underline on small sub-headings (D-148 item 2)", () => {
  it("one shared style: a short 2 px accent line with a little space above it, decoration only", () => {
    const rule = /\n\.sub-heading::after \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain('content: "";');
    expect(rule).toContain("height: 2px;");
    expect(rule).toMatch(/margin-top: [3-6]px;/);
    // the token, so both themes follow; a reading of a dasha level may set its level's colour instead
    // (0.7.5.3.1 fix round: `--sub-heading-line`, only on .reading-block-mahadasha, = --tier-1; 0.7.5.3.2:
    // the Antardasha reading = --tier-2, and the "Mahadasha" / "Antardasha" sub-groups the same two)
    expect(rule).toContain("background: var(--sub-heading-line, var(--accent));");
    expect([...css.matchAll(/--sub-heading-line:\s*([^;]+);/g)].map((m) => m[1])).toEqual(["var(--tier-1)", "var(--tier-2)", "var(--tier-1)", "var(--tier-2)"]);
    expect(css).not.toMatch(/\.sub-heading[^{]*\{[^}]*text-decoration/); // not a link look
    expect(css.match(/\.sub-heading\b[^{]*\{/g)).toHaveLength(1); // nothing per theme or per place
  });

  it.each(PLACES)("%s has it", (file, element) => {
    expect(read(file)).toMatch(element);
  });

  it("only on those places", () => {
    const files = ["app", "components"].flatMap((d) =>
      readdirSafe(d).map((f) => `${d}/${f}`),
    );
    const count = files.reduce((n, f) => n + (read(f).match(/\bsub-heading\b/g)?.length ?? 0), 0);
    expect(count).toBe(PLACES.length);
  });

  it("never on the section eyebrows or field labels", () => {
    expect(read("app/list-bits.tsx")).toContain('<p className="type-label section-eyebrow max-sm:sr-only">{eyebrow}</p>');
    for (const f of ["app/list-bits.tsx", "app/home-view.tsx", "app/(home)/page.tsx", "app/profiles/page.tsx", "components/placeholder-page.tsx", "app/birth-form.tsx", "app/advanced-settings.tsx", "components/field.tsx"]) {
      expect(read(f), f).not.toContain("sub-heading");
    }
    expect(read("app/chart-index.tsx")).not.toMatch(/index-eyebrow|sub-heading/); // no "INDEX" eyebrow since 0.5.5.1; its headings are the guide's
    expect(read("app/guide-card.tsx")).toMatch(/<p className="house-card-eyebrow type-label">\{t\.guide\.eyebrow\}<\/p>/); // "GUIDE" too
  });
});

function readdirSafe(dir: string): string[] {
  return readdirSync(join(WEB, dir), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
}
