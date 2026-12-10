// The logo (step 0.8.5.C, D-278, design spec §3.13, FR-UI-18): the shapes equal the spec, lib/logo.ts is
// their only copy, and the header, footer and divider draw them (decorative), with the header's one home
// link still named "Jathag" and the footer's lockup not a link.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { Divider } from "../components/divider";
import { LogoShape } from "../components/logo";
import { HeaderBar } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { DOT_R, LOGO_GRID, MARK_DOTS, MARK_PATH, STAR_PATH, dotPath, markPaths } from "./logo";

const web = join(import.meta.dirname, "..");
const spec = readFileSync(join(web, "../../docs/design/design-spec.md"), "utf8");
const css = readFileSync(join(web, "app/globals.css"), "utf8");
const section = spec.slice(spec.indexOf("### 3.13 Logo"), spec.indexOf("## 4. App shell"));

describe("the shapes (spec §3.13)", () => {
  it("the Mark's star, its four dots and the Star are exactly the spec's", () => {
    expect(LOGO_GRID).toBe(120);
    expect(section).toContain("viewBox `0 0 120 120`");
    expect(section).toContain(`\`${MARK_PATH}\``);
    expect(section).toContain(`\`${STAR_PATH}\``);
    expect(section).toContain(`\`r\` ${DOT_R}`);
    expect(section).toContain(MARK_DOTS.map(([x, y]) => `(${x}, ${y})`).join(", "));
    expect(MARK_DOTS).toHaveLength(4);
  });

  it("the file says the logo is © Jathag and not covered by the AGPL-3.0", () => {
    const src = readFileSync(join(web, "lib/logo.ts"), "utf8");
    expect(src.split("\n").slice(0, 2).join(" ")).toBe(
      "// The Jathag logo (the shapes in this file and the logo image files) is © Jathag. All rights reserved. // Not covered by the AGPL-3.0; see README, Licence.",
    );
  });

  it("a dot as a path is a full circle of radius 3.6 around its centre", () => {
    expect(dotPath([23.6, 23.6])).toBe("M20 23.6A3.6 3.6 0 1 0 27.2 23.6A3.6 3.6 0 1 0 20 23.6Z");
    expect(markPaths()).toHaveLength(5);
    expect(markPaths()[0]).toBe(MARK_PATH);
  });

  it("lib/logo.ts is the only copy: no other source file in apps/web holds the shapes", () => {
    // The first segments of both paths; icon.svg is made from lib/logo.ts by scripts/logo-images.mjs
    // (lib/logo-images.test.ts checks it), the PNGs are pictures.
    const marks = ["M60 4L67 46.5", "M60 4L71 40", "23.6, 23.6", "96.4, 96.4", "[23.6, 23.6]"];
    const skip = new Set(["node_modules", ".next", "public"]);
    const allowed = new Set(["lib/logo.ts", "lib/logo.test.ts", "app/icon.svg"]);
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (skip.has(name)) continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx|mjs|js|css|json|svg|md)$/.test(name)) {
          const rel = path.slice(web.length + 1);
          if (allowed.has(rel)) continue;
          const text = readFileSync(path, "utf8");
          for (const m of marks) if (text.includes(m)) found.push(`${rel}: ${m}`);
        }
      }
    };
    walk(web);
    expect(found).toEqual([]);
  });
});

describe("on the page", () => {
  const t = { header: en.header, menu: en.menu, footer: en.footer };

  it("LogoShape: inline SVG on the 120 grid, currentColor, aria-hidden, not focusable; the Mark with its dots, the Star without", () => {
    const mark = renderToStaticMarkup(createElement(LogoShape, { kind: "mark", size: 24 }));
    expect(mark).toMatch(/^<svg viewBox="0 0 120 120" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false"/);
    expect(mark).toContain(`d="${MARK_PATH}"`);
    expect(mark.match(/<circle /g)).toHaveLength(4);
    const star = renderToStaticMarkup(createElement(LogoShape, { kind: "star", size: 16 }));
    expect(star).toContain(`d="${STAR_PATH}"`);
    expect(star).not.toContain("<circle");
  });

  it("header (FR-UI-07): the gold Mark (22 px phones, 24 desktop) inside the ONE home link, which is still named \"Jathag\"", () => {
    const html = renderToStaticMarkup(createElement(HeaderBar, { t, current: null, open: false }));
    const homes = [...html.matchAll(/<a [^>]*href="\/"[^>]*>([\s\S]*?)<\/a>/g)].filter((m) => m[0].includes("brand-link"));
    expect(homes).toHaveLength(1);
    const link = homes[0]![0];
    expect(link).toMatch(/<svg[^>]*aria-hidden="true"[^>]*class="size-\[22px\] shrink-0 text-accent lg:size-6"[^>]*data-logo="mark"/);
    // The accessible name: the visible word (the Mark is hidden), plus the screen-reader "(home page)" as before.
    const name = link.replace(/<svg[\s\S]*?<\/svg>/, "").replace(/<[^>]+>/g, "").trim();
    expect(name).toBe(`${en.header.wordmark} ${en.header.homeLabel}`);
    expect(name.startsWith("Jathag")).toBe(true);
    // Mark before the word; the word's sizes as before (24 phones, 26 desktop).
    expect(link.indexOf("data-logo")).toBeLessThan(link.indexOf(">Jathag<"));
    expect(link).toContain('class="font-display text-[24px] leading-7 lg:text-[26px] lg:leading-[30px]"');
  });

  it("footer: the gold lockup (Mark 26 / 28 + \"Jathag\" 22 / 24), not a link, right above the version line", () => {
    const html = renderToStaticMarkup(createElement(SiteFooter, { t: en.footer, commit: "7e5a8dc0123" }));
    const lockup = /<p class="flex items-center gap-\[9px\] text-accent">([\s\S]*?)<\/p>/.exec(html)!;
    expect(lockup[1]).toMatch(/<svg[^>]*aria-hidden="true"[^>]*class="size-\[26px\] shrink-0 lg:size-7"[^>]*data-logo="mark"/);
    expect(lockup[1]).toContain('<span class="font-display text-[22px] leading-7 lg:text-[24px] lg:leading-[30px]">Jathag</span>');
    // Not inside any link.
    for (const a of html.matchAll(/<a\b[\s\S]*?<\/a>/g)) expect(a[0]).not.toContain("data-logo");
    // Directly followed by the version line, in a right-aligned column on desktop.
    const after = html.slice(lockup.index + lockup[0].length);
    expect(after).toMatch(/^<p class="tabular-nums">v/);
    expect(html).toContain('<div class="flex flex-col gap-3 lg:items-end lg:justify-end lg:gap-2">');
  });

  it("divider (FR-UI-14): the Star at 16 px in accent between the hairlines, decorative", () => {
    const html = renderToStaticMarkup(createElement(Divider));
    expect(html).toMatch(/^<div aria-hidden="true" class="divider"><span class="divider-line"><\/span><svg [^>]*class="divider-star" data-logo="star">/);
    expect(html).toContain(`d="${STAR_PATH}"`);
    const rule = /\n\.divider-star \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain("width: 16px;");
    expect(rule).toContain("height: 16px;");
    expect(rule).toContain("fill: var(--accent);");
  });
});
