// Step 0.9.7b.2 Phone tabs (D-309, D-310, FR-UI-19, design spec §6.14): the tab rules (default, "Next"
// order, history state, the arriving anchor with and without a chart link), the page wiring, the CSS that
// keeps tablets and computers on the long page, the slimmer details bar and the home page's nutshell.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SECTIONS, type SectionId } from "./contents";
import { DEFAULT_TAB, nextTab, startTab, TAB_STATE, tabFromState, tabHistoryStep, withTab } from "./phone-tabs";
import { fill } from "./chart-format";
import en from "../messages/en.json";

const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const source = (p: string) => readFileSync(join(WEB, p), "utf8");
const SHARE = "#v1.eyJkIjoiMTk5MC0wNC0xMiJ9";

describe("the tab rules (lib/phone-tabs.ts)", () => {
  it("every chart opens on the Chart tab", () => {
    expect(DEFAULT_TAB).toBe("chart");
    expect(SECTIONS[0]).toBe("chart");
    expect(startTab("")).toBe("chart");
  });

  it("'Next' walks the eight sections in the pill order and stops at Planet positions", () => {
    const walk: SectionId[] = ["chart"];
    for (let t = nextTab("chart"); t; t = nextTab(t)) walk.push(t);
    expect(walk).toEqual([...SECTIONS]);
    expect(nextTab("planets")).toBeNull();
    expect(nextTab("dashas")).toBe("life-areas");
  });

  it("'Next: {section} ›' names the next pill, for every tab but the last", () => {
    const labels = SECTIONS.map((id) => nextTab(id)).filter((n): n is SectionId => n !== null)
      .map((n) => fill(en.chartPage.contents.next, { section: en.chartPage.contents.chips[n] }));
    expect(labels).toEqual([
      "Next: Now ›",
      "Next: Dashas ›",
      "Next: Life areas ›",
      "Next: Panchanga ›",
      "Next: Sade Sati ›",
      "Next: Transits ›",
      "Next: Positions ›",
    ]);
  });

  it("the history state carries the tab and keeps everything else (Next.js's own keys, a card's depth)", () => {
    const next = { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: [1], jathagHouseCard: 2 };
    const s = withTab(next, "dashas");
    expect(s).toEqual({ ...next, [TAB_STATE]: "dashas" });
    expect(next).not.toHaveProperty(TAB_STATE); // not changed in place
    expect(tabFromState(s)).toBe("dashas");
    expect(withTab(null, "transits")).toEqual({ [TAB_STATE]: "transits" });
  });

  it("an entry without a tab, or with something unknown, stands for the Chart tab", () => {
    for (const s of [null, undefined, 3, "x", {}, { [TAB_STATE]: "house" }, { [TAB_STATE]: 4 }]) expect(tabFromState(s)).toBe("chart");
  });

  it("another tab adds an entry, the same tab none, an arriving anchor replaces", () => {
    expect(tabHistoryStep("chart", "dashas")).toBe("push");
    expect(tabHistoryStep("dashas", "dashas")).toBe("none");
    expect(tabHistoryStep("chart", "transits", true)).toBe("replace");
  });

  it("Back walks back through the tabs visited, then leaves the page (a model of the history stack)", () => {
    const stack: unknown[] = [{ page: "before" }, withTab({ __NA: true }, "chart")];
    let shown = tabFromState(stack[1]);
    const choose = (id: SectionId) => {
      if (tabHistoryStep(shown, id) === "push") stack.push(withTab(stack[stack.length - 1], id));
      shown = id;
    };
    for (const id of ["right-now", "right-now", "sade-sati", "planets", "dashas"] as const) choose(id);
    const seen: SectionId[] = [];
    while (stack.length > 2) {
      stack.pop();
      seen.push(tabFromState(stack[stack.length - 1]));
    }
    expect(seen).toEqual(["planets", "sade-sati", "right-now", "chart"]);
    stack.pop(); // one more Back: the page before
    expect(stack).toEqual([{ page: "before" }]);
  });

  it("an arriving '#<section>' opens its tab, but never on a page with a chart link (§13.6)", () => {
    expect(startTab("#transits")).toBe("transits");
    expect(startTab("#panchanga")).toBe("panchanga");
    expect(startTab("#nothing")).toBe("chart");
    expect(startTab(SHARE)).toBe("chart");
  });
});

describe("the chart page's wiring (app/chart-page.tsx, app/contents-panel.tsx)", () => {
  const page = source("app/chart-page.tsx");
  const panel = source("app/contents-panel.tsx");

  it("the eight sections each sit in a TabPane, in the pill order", () => {
    const ids = [...page.matchAll(/<TabPane id="([a-z-]+)" tab=\{tab\}/g)].map((m) => m[1]);
    expect(ids).toEqual([...SECTIONS]);
  });

  it("a tab change never touches the address: pushState / replaceState with no URL", () => {
    expect(page).toContain('window.history.pushState(withTab(window.history.state, id), "");');
    expect(page).toContain('window.history.replaceState(withTab(window.history.state, id), "");');
    // a reload opens the Chart tab
    expect(page).toContain('window.history.replaceState(withTab(window.history.state, DEFAULT_TAB), "");');
  });

  it("on phones goToSection opens a tab before any scroll or '#section' address write", () => {
    const fn = panel.slice(panel.indexOf("export function goToSection("));
    const phone = fn.indexOf("window.matchMedia(PHONE_QUERY).matches");
    expect(phone).toBeGreaterThan(0);
    expect(phone).toBeLessThan(fn.indexOf("scrollIntoView"));
    expect(phone).toBeLessThan(fn.indexOf("replaceState"));
    expect(fn.slice(phone, fn.indexOf("return;", phone))).toContain("TAB_CHOSEN");
  });

  it("the current pill on phones is the tab shown", () => {
    expect(page).toContain("<SectionBar t={p.contents} active={phone ? tab : active} />");
  });

  it("an arriving anchor replaces the entry (Back still leaves the page)", () => {
    expect(page).toMatch(/goToSection\(startTab\(window\.location\.hash\), \{ instant: true, focus: false, replace: true \}\)/);
  });

  it("a section fading up shows at once on phones (components/reveal.tsx)", () => {
    expect(source("components/reveal.tsx")).toContain("if (window.matchMedia(PHONE_QUERY).matches) return;");
    expect(page).toContain('if (section?.dataset.reveal === "wait") delete section.dataset.reveal;');
  });
});

describe("the CSS: phones only (tablets and computers keep the long page)", () => {
  it("a pane is no box at all from 640 px; only below it are the other tabs and the dividers hidden", () => {
    expect(css).toMatch(/\n\.tab-pane \{\s*display: contents;\s*\}/);
    expect(css).toMatch(/\n\.next-tab \{\s*display: none;\s*\}/);
    expect(css).toMatch(/@media \(width < 40rem\) \{\s*\.tab-pane\[data-tab-off\] \{\s*display: none;\s*\}\s*\.chart-divider \{\s*display: none;\s*\}/);
  });

  it("'Next' is a full-width quiet button: accent-soft fill, radius 12, 48 px, never under 12 px text", () => {
    const rule = css.match(/ {2}\.next-tab \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("width: 100%;");
    expect(rule).toContain("min-height: 48px;");
    expect(rule).toContain("border-radius: var(--radius-md);");
    expect(rule).toContain("background-color: var(--accent-soft);");
    expect(rule).toContain("font-size: 15px;");
    expect(css).toMatch(/--radius-md: 12px;/);
  });
});

describe("the details on phones (D-298, founder's option A) and the home nutshell (D-310)", () => {
  const page = source("app/chart-page.tsx");
  it("no details bar on phones for any chart; tablets and computers keep it", () => {
    expect(page).toContain('<div ref={barRef} className="details-sticky max-sm:hidden">');
    expect(page).toContain('<div className="flex shrink-0 flex-wrap gap-2">{detailButtons(false)}</div>');
  });

  it("the Chart tab: the date line under the name, then the buttons as a plain row (no card)", () => {
    const block = page.slice(page.indexOf('<div className="chart-title-block sm:hidden" data-phone-details="">'));
    expect(block.indexOf("detailsLine(shown.birth, t, timeFormat)")).toBeLessThan(block.indexOf("{detailButtons(true)}"));
    const row = block.slice(block.indexOf("data-phone-buttons"), block.indexOf("{detailButtons(true)}"));
    expect(row).not.toContain("card");
    // a received chart's tag comes before its buttons
    expect(block.indexOf("data-shared-tag")).toBeLessThan(block.indexOf("{detailButtons(true)}"));
  });

  it("only the copy on screen opens 'Edit details' on arrival (&edit), never both", () => {
    expect(page).toContain("startOpen={editOnArrival === shown.id && phone === onPhone}");
  });

  it("no nutshell box under the phone feature row any more", () => {
    expect(source("app/home-features.tsx")).not.toContain("nutshell-phone");
    expect(css).not.toContain("nutshell-phone");
  });
});
