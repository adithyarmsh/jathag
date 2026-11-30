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
  ["app/sade-sati-section.tsx", /<h4 id=\{`\$\{subId\}-dips`\} className="sub-list-label sub-heading mt-4">\s*\{t\.sadeSati\.crossingsHeading\}/], // "Saturn's sign changes in this period"
  ["app/dasha-list.tsx", /<p id=\{`\$\{subId\}-label`\} className="sub-list-label sub-heading">\s*\{subLabel\("antardasha"/], // "Antardashas of …" inside a Mahadasha
  ["app/chart-index.tsx", /<p className="chart-index-heading sub-heading">\{t\.index\.signs\}<\/p>/], // index "Signs"
  ["app/chart-index.tsx", /<p className="chart-index-heading sub-heading">\{t\.index\.planets\}<\/p>/], // index "Planets"
  ["app/right-now.tsx", /<h3 className="type-label sub-heading">\{t\.lists\.rightNow\.comingUp\}<\/h3>/], // "Coming up" card
  ["app/transit-list.tsx", /<h3 className="type-label sub-heading">\{tr\.nextTitle\}<\/h3>/], // "Next sign changes" card
  // Step 0.5.3 (D-151): the planet list beside the chart and the planet page's timing block
  ["app/birth-chart-section.tsx", /<h2 id="planet-list-title" className="planet-list-heading sub-heading">\s*\{t\.chartPage\.planetList\.heading\}/], // "Planets"
  ["app/planet-page.tsx", /<h3 className="tier-label sub-heading">\s*\{fill\(t\.lists\.tierLabel, \{ term: t\.lists\.termsTitle\.mahadasha/], // "Long-term · Mahadasha"
  ["app/planet-page.tsx", /<h3 className="tier-label sub-heading">\s*\{fill\(t\.lists\.tierLabel, \{ term: t\.lists\.termsTitle\.antardasha/], // "Medium-term · Antardasha"
  ["app/planet-page.tsx", /<h3 className="type-label sub-heading">\{p\.timing\.skyHeading\}<\/h3>/], // "Today in the sky"
  ["app/planet-page.tsx", /<h3 className="type-label sub-heading">\{p\.timing\.sadeSatiHeading\}<\/h3>/], // "Sade Sati" (Saturn)
  ["app/planet-page.tsx", /<h3 className="type-label sub-heading">\{p\.timing\.changeHeading\}<\/h3>/], // "Next sign change"
  // Step 0.5.4 (spec §7.4): the house card's four inner cards and its Now / Next labels
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.sign\.heading\}/], // "The sign here"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.planets\.heading\}/], // "Planets in this house"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.looking\.heading\}/], // "Looking at this house"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.lifeAreas\.heading\}/], // "Life areas"
  ["app/house-card.tsx", /<h3 className="sub-heading house-card-sub">\{c\.active\.now\}<\/h3>/], // "Now"
  ["app/house-card.tsx", /<h3 className="sub-heading house-card-sub">\{c\.active\.next\}<\/h3>/], // "Next"
];

describe("the gold underline on small sub-headings (D-148 item 2)", () => {
  it("one shared style: a short 2 px accent line with a little space above it, decoration only", () => {
    const rule = /\n\.sub-heading::after \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain('content: "";');
    expect(rule).toContain("height: 2px;");
    expect(rule).toMatch(/margin-top: [3-6]px;/);
    expect(rule).toContain("background: var(--accent);"); // the token, so both themes follow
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
    expect(read("app/list-bits.tsx")).toContain('<p className="type-label">{eyebrow}</p>');
    for (const f of ["app/list-bits.tsx", "app/page.tsx", "app/profiles/page.tsx", "components/placeholder-page.tsx", "app/birth-form.tsx", "app/advanced-settings.tsx", "components/field.tsx"]) {
      expect(read(f), f).not.toContain("sub-heading");
    }
    expect(read("app/chart-index.tsx")).toMatch(/className="index-eyebrow">/); // "INDEX" stays an eyebrow
  });
});

function readdirSafe(dir: string): string[] {
  return readdirSync(join(WEB, dir), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
}
