// Step 0.8.4.2.A, founder polish (D-268, design spec §5.4, FR-UI-07, FR-HOME-02, FR-HOME-04): the home page
// ("What you'll discover" for screen readers only, "Good to know", no solid fill behind the hero), the
// details bar's gold hover, the new e-mail address and the legal parts' "Last updated" date. The Saved
// charts page and the header are tested in profiles-page.test.ts and shell.test.ts.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import about from "../messages/en-about.json";
import en from "../messages/en.json";
import Home from "../app/page";
import { GoodToKnow } from "../app/good-to-know";
import { faqIds, toggleQuestion } from "./about";
import { goodToKnowQuestions } from "./good-to-know";
import { blocksFrom, inFreeSpace, planFlight, STAR_THROUGH, type Block } from "./shooting-star";
import { seeded } from "./pdf/test-env";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));

const WEB = join(import.meta.dirname, "..");
const src = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = src("app/globals.css");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const home = renderToStaticMarkup(createElement(Home));

describe("home: \"What you'll discover\"", () => {
  it("no visible label, but a heading for screen readers with the same words; the line and the three items stay", () => {
    expect(home).toMatch(/<h2 id="features-title" class="sr-only">What you&#x27;ll discover<\/h2>/);
    expect(home).toContain(en.hero.featuresIntro);
    for (const f of en.hero.features) expect(home).toContain(`<h3 class="type-h3">${f.title}</h3>`);
  });
});

describe("home: no solid fill behind the hero text (the stars show through)", () => {
  it("the hero section, its intro and the features block have no bg-bg", () => {
    const hero = /<section aria-labelledby="hero-title" class="([^"]*)"/.exec(home)![1]!;
    const intro = /<div class="(hero-intro[^"]*)"/.exec(home)![1]!;
    expect(hero.split(" ")).not.toContain("bg-bg");
    expect(intro.split(" ")).not.toContain("bg-bg");
    const features = home.slice(home.indexOf('class="hero-features"'));
    expect(features.slice(0, features.indexOf("</section>"))).not.toMatch(/\bbg-bg\b/);
    // and no CSS rule paints them either
    expect(css).not.toMatch(/\.hero(-intro|-features)?\s*\{[^}]*background/);
  });
});

describe("home: \"Good to know\" (FR-HOME-04)", () => {
  const gtk = home.slice(home.indexOf('<section aria-labelledby="good-to-know-title"'));
  const section = gtk.slice(0, gtk.indexOf("</section>") + 10);

  it("the last section of the page, after the form; heading in the section heading style", () => {
    expect(home.indexOf('aria-labelledby="good-to-know-title"')).toBeGreaterThan(home.indexOf("<form"));
    expect(home.lastIndexOf("<section")).toBe(home.indexOf('<section aria-labelledby="good-to-know-title"'));
    expect(section).toMatch(/<h2 id="good-to-know-title" class="type-h2">Good to know<\/h2>/);
    expect(en.hero.goodToKnow).toBe("Good to know");
    // phones and tablets: after the three items (order 2 > the features' 1); from 1024 px under both columns
    expect(css).toMatch(/@media \(width < 64rem\) \{\s*\.good-to-know \{\s*order: 2;/);
    expect(css).toMatch(/\.hero-features \{\s*order: 1;/);
    expect(css).toMatch(/@media \(width >= 64rem\) \{\s*\.good-to-know \{\s*grid-column: 1 \/ -1;/);
  });

  it("exactly the five Getting started questions, in order, with the About page's own words", () => {
    const qs = goodToKnowQuestions();
    expect(qs.map((q) => q.question)).toEqual(["What is Jathag?", "Is Jathag free?", "What do I need to make a chart?", "Do I need to sign up?", "Who is Jathag for?"]);
    expect(qs).toBe(about.faq.groups[0]!.questions); // the same objects the About page draws, never a copy
    const buttons = [...section.matchAll(/<button type="button" aria-expanded="(true|false)"[^>]*class="faq-button"><span>([^<]*)<\/span>/g)];
    expect(buttons.map((b) => text(b[2]!))).toEqual(qs.map((q) => q.question));
    // every answer is in the page (hidden while closed), word for word as on the About page
    for (const q of qs) for (const b of q.blocks) if ("p" in b) expect(text(section)).toContain(text(b.p.replace(/\*\*/g, "")));
    expect(buttons.every((b) => b[1] === "false")).toBe(true); // all closed at first
  });

  it("the same openers as the About FAQ: h3 + button with aria-expanded / aria-controls, answers hidden while closed", () => {
    expect(section).toContain('<div class="faq-box">');
    const q = goodToKnowQuestions()[0]!;
    expect(section).toContain(`<div id="home-${q.id}" class="faq-item"><h3 class="faq-q"><button type="button" aria-expanded="false" aria-controls="home-${q.id}-answer" class="faq-button">`);
    expect(section).toContain(`<div id="home-${q.id}-answer" class="faq-answer" hidden="">`);
  });

  it("one open at a time (the About page's rule), and an open one shows its answer", () => {
    expect(toggleQuestion(null, "faq-free")).toBe("faq-free");
    expect(toggleQuestion("faq-free", "faq-sign-up")).toBe("faq-sign-up");
    expect(toggleQuestion("faq-sign-up", "faq-sign-up")).toBeNull();
    expect(src("app/good-to-know.tsx")).toMatch(/onToggle=\{\(\) => setOpen\(\(o\) => toggleQuestion\(o, q\.id\)\)\}/);
  });

  it("no id clashes with the About page's anchors (every home id starts with home-)", () => {
    const ids = [...section.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!);
    const aboutIds = new Set(faqIds().flatMap((id) => [id, `${id}-answer`]));
    for (const id of ids) expect(aboutIds.has(id), id).toBe(false);
    const all = [...home.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!);
    expect(new Set(all).size).toBe(all.length);
  });

  it("ends with the text link \"More questions and answers ›\" to /faq, in the \"Read the full … ›\" style", () => {
    expect(section).toMatch(/<a class="advanced-toggle about-read" href="\/faq">More questions and answers ›<\/a>/);
    expect(en.hero.moreQuestions).toBe("More questions and answers ›");
  });

  it("only the five questions reach the browser: the client part imports no About texts", () => {
    for (const f of ["app/good-to-know.tsx", "app/about/about-text.tsx", "lib/about-text.ts"]) expect(src(f)).not.toMatch(/^import[^;]*(en-about\.json|lib\/about"|\.\/about")/m);
    const one = renderToStaticMarkup(createElement(GoodToKnow, { heading: "H", more: "M", newTab: "", questions: goodToKnowQuestions().slice(0, 1) }));
    expect(one.match(/class="faq-item"/g)).toHaveLength(1);
  });
});

describe("details bar buttons: gold on hover (D-268 item 4f)", () => {
  it("Edit details, Download and the sample's Download carry details-btn; nothing else does", () => {
    const page = src("app/chart-page.tsx");
    expect(page.match(/className="details-btn"/g)).toHaveLength(3);
    expect(page).toMatch(/onDone=\{edited\}\s*className="details-btn"/);
    for (const f of ["app/profiles/profile-list.tsx", "app/profiles/new-chart.tsx", "app/download-button.tsx", "app/birth-form.tsx"]) expect(src(f)).not.toContain('"details-btn"');
  });

  it("the fill only inside a hover media query; 0.3 s for background, border and text; none with reduced motion", () => {
    const fill = /@media \(hover: hover\) \{\s*\.btn\.details-btn:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\) \{\s*background-color: var\(--accent\);\s*border-color: var\(--accent\);\s*color: var\(--on-accent\);\s*\}\s*\}/;
    expect(css).toMatch(fill);
    // nowhere outside that media query
    expect(css.replace(fill, "")).not.toMatch(/\.details-btn[^{]*:hover/);
    expect(css).toMatch(/\.btn\.details-btn \{\s*transition: scale 150ms var\(--ease\), background-color 300ms var\(--ease\), border-color 300ms var\(--ease\), color 300ms var\(--ease\);/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.btn\.details-btn \{\s*transition: none;/);
    // no focus look of its own: the site's focus ring stays
    expect(css).not.toMatch(/\.details-btn[^{]*:focus/);
  });
});

describe("e-mail: jathagapp@gmail.com (D-268 item 4c)", () => {
  it("no yoloadithya@ anywhere in apps/web; the Report an issue address and the About texts use the new one", () => {
    // The whole repository: only the decisions log (history) may still name it (and this test's own words).
    const hits = execSync("git grep -l yoloadithya@ || true", { cwd: join(WEB, "../.."), encoding: "utf8" }).trim();
    expect(hits.split("\n").filter((l) => l && l !== "apps/web/lib/founder-polish.test.ts")).toEqual(["docs/decisions-log.md"]);
    expect(en.footer.report.email).toBe("jathagapp@gmail.com");
    const all = JSON.stringify(about);
    expect(all.match(/jathagapp@gmail\.com/g)!.length).toBe(12); // 0.8.5: + Privacy §8, the Google (Gmail) bullet
    // yoloadithya.com stays where it is a link to the maker's site
    expect(all).toContain("yoloadithya.com");
  });

  it("\"Last updated\" on Terms of use, Disclaimer and Sources and credits = the merge date of 0.8.4.2.A (their own dates since 0.8.5, D-271)", () => {
    for (const id of ["terms", "disclaimer", "sources"] as const) expect(en.about.lastUpdatedDates[id]).toBe("10 December 2026");
    for (const part of about.legal) expect(part.lastUpdated).toContain("{date}");
  });
});

describe("the shooting star may cross the home hero on wide screens (D-269 item 4)", () => {
  /** The element (by its opening tag's position) and where it closes, counting nested tags of the same name. */
  const closeOf = (html: string, start: number, tag: string) => {
    const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
    re.lastIndex = start;
    let depth = 0;
    for (let m = re.exec(html); m; m = re.exec(html)) {
      depth += m[0].startsWith("</") ? -1 : 1;
      if (depth === 0) return m.index;
    }
    return -1;
  };
  const heroStart = home.indexOf(`<section aria-labelledby="hero-title"`);
  const heroEnd = closeOf(home, heroStart, "section");

  it("only the hero is marked: the form card, \"Good to know\" and the rest stay blocks", () => {
    expect(home.match(new RegExp(`${STAR_THROUGH}=`, "g"))).toHaveLength(1);
    expect(home.slice(heroStart, home.indexOf(">", heroStart))).toContain(`${STAR_THROUGH}=""`);
    // the form card and "Good to know" are outside the hero, so not inside a marked part
    for (const mark of ["card-outer", 'aria-labelledby="good-to-know-title"']) {
      const at = home.indexOf(mark);
      expect(at, mark).toBeGreaterThan(heroEnd);
    }
    // the hero's own sections ("What you'll discover") are inside it: left out with it
    expect(home.indexOf('class="hero-features"')).toBeGreaterThan(heroStart);
    expect(home.indexOf('class="hero-features"')).toBeLessThan(heroEnd);
    expect(src("app/shooting-star.tsx")).toContain("el.closest(`[${STAR_THROUGH}]`) !== null");
    expect(src("app/shooting-star.tsx")).toContain('export const BLOCK_SELECTOR = "header, footer, main section, .card-outer, .details-sticky, .beta-band";');
  });

  // The home page at 1280 × 900, roughly as measured in the browser (px in the viewport).
  const header: Block = { left: 0, top: 0, right: 1280, bottom: 69 };
  const beta: Block = { left: 0, top: 69, right: 1280, bottom: 109 };
  const hero: Block = { left: 56, top: 173, right: 600, bottom: 860 };
  const features: Block = { left: 56, top: 510, right: 600, bottom: 860 };
  const form: Block = { left: 704, top: 173, right: 1224, bottom: 1100 };
  const items = [
    { rect: header, starThrough: false },
    { rect: beta, starThrough: false },
    { rect: hero, starThrough: true },
    { rect: features, starThrough: true },
    { rect: form, starThrough: false },
  ];

  it("the hero is not among the blocks passed to the planner; the form card still is", () => {
    expect(blocksFrom(items)).toEqual([header, beta, form]);
  });

  it("a flight crossing the hero area counts as free space; the form card does not", () => {
    const blocks = blocksFrom(items);
    expect(inFreeSpace(300, 400, blocks)).toBe(true); // behind the hero text
    expect(inFreeSpace(900, 400, blocks)).toBe(false); // the form card
    const rnd = seeded(42);
    const inHero = (x: number, y: number) => x >= hero.left && x <= hero.right && y >= hero.top && y <= hero.bottom;
    let crossing = 0;
    for (let i = 0; i < 200; i++) {
      const f = planFlight(1280, 900, rnd, blocks);
      if (inHero((f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2)) crossing++;
      // never through the form card (start, middle and end all outside it, as before)
      for (const [x, y] of [[f.x1, f.y1], [(f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2], [f.x2, f.y2]] as const) expect(inFreeSpace(x, y, [form])).toBe(true);
    }
    expect(crossing).toBeGreaterThan(0);
  });
});
