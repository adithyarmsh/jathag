// The invisible fixes of the 1.0.1.a audit (D-314, NFR-ACC-01, NFR-PERF-01; notes/1.0.1-audit.md). The sizes
// and the "nothing moved" comparison were measured in a real browser; here, the rules that keep them.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuideCard } from "../app/guide-card";
import { SiteFooter } from "../components/site-footer";
import en from "../messages/en.json";

const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = source("app/globals.css");
const tap = css.slice(css.indexOf("/* ---------------------------------------------------------------- tap areas"));

describe("tap areas: 44 px without moving anything", () => {
  /** The height a control is drawn at (its rule in globals.css), and its border. */
  const drawn: Record<string, [height: number, border: number]> = {
    ".section-chip": [40, 1],
    ".area-chip": [40, 1],
    ".download-chip": [40, 1],
    ".card-jump-chip": [32, 1],
    ".download-all": [32, 0],
    ".theme-switch": [34, 1],
    ".slideshow-dot": [24, 0],
    ".download-box-button": [32, 0],
  };
  it.each(Object.entries(drawn))("%s reaches at least 44 px", (cls, [height, border]) => {
    const own = [...css.matchAll(new RegExp(`\\n\\${cls} \\{([^}]*)\\}`, "g"))].map((m) => m[1]!).join("");
    expect(own).toMatch(new RegExp(`(?:min-)?height: ${height}px`)); // still drawn as before
    const reach = new RegExp(`\\${cls}(?:,\\s*[^{}]*)? \\{ --tap: -(\\d+)px`).exec(tap);
    expect(reach, cls).not.toBeNull();
    expect(height - 2 * border + 2 * Number(reach![1])).toBeGreaterThanOrEqual(44);
  });

  it("is only an empty ::after, on phones, tablets and touch screens", () => {
    expect(tap).toContain("@media (width < 64rem), (pointer: coarse) {");
    for (const m of tap.matchAll(/::after \{([^}]*)\}/g)) {
      expect(m[1]).toContain('content: "";');
      expect(m[1]).toContain("position: absolute;");
      expect(m[1]).not.toMatch(/background|border|color|shadow/);
    }
    // the room given to a scroll box is always taken back outside it
    expect(tap).toContain("margin-block: -6px;\n    padding-block: 6px;");
    expect(tap).toContain("margin-left: -4px;\n  padding-left: 4px;");
  });
});

describe("keyboard and screen readers", () => {
  it("the guide card's text can be scrolled with the keyboard (nothing in it takes focus)", () => {
    const html = renderToStaticMarkup(
      createElement(GuideCard, { t: en, top: 60, closing: false, source: () => null, onRequestClose: () => {}, onClosed: () => {} }),
    );
    expect(html).toMatch(/<div class="house-card-scroll relative" tabindex="0" role="region" aria-labelledby="[^"]+">/);
  });

  it("the planet table's scroll box has its own name, not its section's", () => {
    expect(source("app/planet-table.tsx")).toContain('tabIndex={0} role="region" aria-label={c.title}>');
    expect(en.chart.title).not.toBe(en.chartPage.planets.heading);
  });

  it("phones: every tab has the page's h1 (hidden where the Chart tab's own is not shown)", () => {
    expect(source("app/chart-page.tsx")).toContain('phone && tab !== DEFAULT_TAB && <h1 className="sr-only">{names.heading}</h1>');
  });
});

describe("the shell's links load their pages in the background only later", () => {
  it("header, phone menu and footer use LaterLink, never next/link directly", () => {
    for (const f of ["components/site-header.tsx", "components/site-footer.tsx"]) {
      expect(source(f)).not.toContain('from "next/link"');
      expect(source(f)).toContain("<LaterLink ");
    }
    expect(source("components/later-link.tsx")).toContain("prefetch={now ? null : false}");
    // the markup is a plain link, as before
    expect(renderToStaticMarkup(createElement(SiteFooter, { t: en.footer, commit: undefined }))).toMatch(/<a class="footer-link inline-block py-1 lg:py-0" href="\/about">/);
  });
});
