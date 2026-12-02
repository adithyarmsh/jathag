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
  ["app/right-now.tsx", /<h3 className="type-label sub-heading">\{t\.lists\.rightNow\.comingUp\}<\/h3>/], // "Coming up" card
  ["app/transit-list.tsx", /<h3 className="type-label sub-heading">\{tr\.nextTitle\}<\/h3>/], // "Next sign changes" card
  // Step 0.5.4 (spec §7.4): the house card's four inner cards and its Now / Next labels
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.sign\.heading\}/], // "The sign here"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.planets\.heading\}/], // "Planets in this house"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.looking\.heading\}/], // "Looking at this house"
  ["app/house-card.tsx", /className="sub-heading house-card-sub">\s*\{c\.lifeAreas\.heading\}/], // "Life areas"
  ["app/house-card.tsx", /<h3 className="sub-heading house-card-sub">\{c\.active\.now\}<\/h3>/], // "Now"
  ["app/house-card.tsx", /<h3 className="sub-heading house-card-sub">\{c\.active\.next\}<\/h3>/], // "Next"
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
    expect(read("app/chart-index.tsx")).not.toMatch(/index-eyebrow|sub-heading/); // no "INDEX" eyebrow since 0.5.5.1; its headings are the guide's
    expect(read("app/guide-card.tsx")).toMatch(/<p className="house-card-eyebrow type-label">\{t\.guide\.eyebrow\}<\/p>/); // "GUIDE" too
  });
});

function readdirSafe(dir: string): string[] {
  return readdirSync(join(WEB, dir), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
}
