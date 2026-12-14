// App shell (step 0.4.5, design spec §4, FR-UI-03/04/07): the header, the phone menu, the footer, the
// placeholder pages and the 404, rendered to HTML like page-width.test.ts does. What needs a real
// browser (focus moving, Esc, the scroll lock) is driven by the small rules in lib/shell.ts, tested
// here, and was checked by hand in the browser (0.4.5 PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeaderBar, PhoneMenu, type ShellText } from "../components/site-header";
import { SettingsMenu, ThemeSwitch } from "../components/settings-menu";
import { SiteFooter } from "../components/site-footer";
import { PlaceholderPage, placeholderMetadata, type PlaceholderKey } from "../components/placeholder-page";
import { SettingsPage } from "../app/settings/settings-page";
import NotFound, { metadata as notFoundMetadata } from "../app/not-found";
import en from "../messages/en.json";
import { currentPage, MENU_ROWS, SHELL_HREF, SOURCE_URL, trapFocusIndex, type ShellPage } from "./shell";
import { STEP } from "./version";

const t: ShellText = { header: en.header, menu: en.menu, footer: en.footer };
const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");

const bar = (current: ShellPage | null, open = false) => renderToStaticMarkup(createElement(HeaderBar, { t, current, open }));
const menu = (current: ShellPage | null) => renderToStaticMarkup(createElement(PhoneMenu, { t, current }));

/** Every <a> and <button> in some HTML, with its attributes and visible text. */
function controls(html: string) {
  return [...html.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/g)].map((m) => {
    const attrs = m[2]!;
    const attr = (n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(attrs)?.[1];
    const text = m[3]!.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
    return { tag: m[1]!, attrs, attr, text, name: attr("aria-label") ?? text };
  });
}
/** A CSS rule's body from globals.css (first block with that exact selector). */
function rule(selector: string) {
  const i = css.indexOf(`\n${selector} {`);
  expect(i, selector).toBeGreaterThanOrEqual(0);
  return css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
}

describe("header (one line)", () => {
  it("wordmark only (no Beta pill since 0.8.5.B, D-275), linked to the home page; no tagline line any more", () => {
    const html = bar("newChart");
    const home = controls(html).find((c) => c.attr("href") === "/")!;
    expect(home.text).toContain("Jathag");
    expect(home.text).not.toMatch(/beta/i);
    expect(html).not.toContain("tag-beta");
    expect(html).not.toContain("Vedic birth charts, explained plainly");
  });

  it("desktop links in order, with the right addresses; Learn is hidden", () => {
    const nav = /<nav aria-label="Main"[\s\S]*?<\/nav>/.exec(bar(null))![0];
    const links = controls(nav).filter((c) => c.tag === "a");
    expect(links.map((l) => [l.name, l.attr("href")])).toEqual([
      ["New chart", "/"],
      ["Saved charts", "/profiles"],
      ["About", "/about"],
    ]);
    // No FAQ in the header since 0.8.4.2.A (D-268); /faq still opens the About page at the FAQ.
    expect(nav).not.toMatch(/FAQ/);
    // Settings is a button after the nav that opens the settings menu (D-181), not a link.
    expect(controls(nav).some((c) => c.name === "Settings")).toBe(false);
    expect(nav).not.toMatch(/Learn/);
  });

  it.each(["newChart", "profiles", "settings", "about"] as const)("current page %s has aria-current, the others not", (p) => {
    // The header's Settings opens a menu since 0.6.2.A (D-181), so only the phone menu marks the Settings page.
    for (const html of p === "settings" ? [menu(p)] : [bar(p), menu(p)]) {
      const current = controls(html).filter((c) => c.attr("aria-current") === "page");
      expect(current.length).toBe(1);
      expect(current[0]!.attr("href")).toBe(SHELL_HREF[p]);
    }
  });

  it("no page is current on the 404", () => {
    expect(bar(null) + menu(null)).not.toContain("aria-current");
  });

  it("menu button: closed and open states", () => {
    const closed = controls(bar(null, false)).find((c) => c.attr("aria-controls") === "site-menu")!;
    expect(closed.attr("aria-expanded")).toBe("false");
    expect(closed.name).toBe("Open menu");
    const open = controls(bar(null, true)).find((c) => c.attr("aria-controls") === "site-menu")!;
    expect(open.attr("aria-expanded")).toBe("true");
    expect(open.name).toBe("Close menu");
  });

  it("no theme button any more; two Settings buttons (desktop round, phone plain) open the settings menu (D-181)", () => {
    const html = bar(null);
    expect(html).not.toContain("theme-icon");
    const buttons = controls(html).filter((c) => c.tag === "button");
    const settings = buttons.filter((b) => b.attr("data-settings-button") === "");
    expect(settings).toHaveLength(2);
    for (const b of settings) {
      expect(b.name).toBe("Settings");
      expect(b.attr("aria-expanded")).toBe("false");
      expect(b.attr("aria-controls")).toBeTruthy();
    }
    expect(settings[0]!.attr("class")).toContain("icon-button-round");
    expect(settings[1]!.attr("class")).not.toContain("icon-button-round");
    // phones: only the Settings button and the menu button beside the wordmark
    expect(buttons.map((b) => b.name)).toEqual(["Settings", "Settings", "Open menu"]);
  });

  it("the open settings menu: Theme row with the Dark mode switch, a hairline, then All settings › (the Settings page, D-300)", () => {
    const html = renderToStaticMarkup(createElement(SettingsMenu, { t: en.header, defaultOpen: true }));
    const button = controls(html)[0]!;
    expect(button.attr("aria-expanded")).toBe("true");
    const panel = /<div id="([^"]+)" role="dialog" aria-label="Settings" class="settings-menu"[^>]*>([\s\S]*)<\/div><\/div>$/.exec(html)!;
    expect(button.attr("aria-controls")).toBe(panel[1]);
    const inside = controls(panel[2]!);
    expect(inside.map((c) => [c.tag, c.name])).toEqual([
      ["button", "Dark mode"],
      ["a", "All settings ›"],
    ]);
    expect(inside[0]!.attr("role")).toBe("switch");
    expect(inside[0]!.attr("aria-checked")).toBe("false"); // light before the browser is read (the default)
    expect(inside[1]!.attr("href")).toBe("/settings");
    expect(panel[2]).toMatch(/Theme<\/span>[\s\S]*<hr class="settings-menu-line"\/>[\s\S]*All settings/);
    const menuRule = rule(".settings-menu");
    expect(menuRule).toContain("width: 240px");
    expect(menuRule).toContain("border-radius: var(--radius-md)");
    expect(menuRule).toContain("border: 1px solid var(--line)");
    expect(menuRule).toContain("box-shadow: var(--shadow-pop)");
    expect(menuRule).toContain("right: 0");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.settings-menu \{ animation-name: settings-fade; \}/);
  });

  it("the switch: a sun and a moon, a knob that slides 240 ms to the chosen side, at least 24 px high", () => {
    const html = renderToStaticMarkup(createElement(ThemeSwitch, { label: "Dark mode" }));
    expect(html).toContain("theme-switch-sun");
    expect(html).toContain("theme-switch-moon");
    expect(html).toContain("theme-switch-knob");
    expect(rule(".theme-switch-knob")).toContain("transition: transform 240ms var(--ease)");
    expect(css).toContain(".theme-switch[data-on] .theme-switch-knob { transform: translateX(30px); }");
    expect(Number(/height: (\d+)px/.exec(rule(".theme-switch"))![1])).toBeGreaterThanOrEqual(24);
  });
});

describe("phone menu", () => {
  const html = menu("about");

  it("rows: New chart · Saved charts · Settings · About (no FAQ since 0.8.4.2.A, D-268), each with its sub-line", () => {
    const rows = controls(/<nav aria-label="Menu"[\s\S]*?<\/nav>/.exec(html)![0]);
    expect(rows.map((r) => r.attr("href"))).toEqual(MENU_ROWS.map((p) => SHELL_HREF[p]));
    expect(rows.map((r) => r.attr("href"))).toEqual(["/", "/profiles", "/settings", "/about"]);
    expect(html).not.toMatch(/FAQ|Common questions/);
    expect(rows[0]!.text).toBe("New chartYour birth details");
    expect(rows[1]!.text).toBe("Saved chartsKept in this browser");
  });

  it("no theme row any more (D-181: the theme is in the settings menu); Settings still goes to the page", () => {
    expect(html).not.toContain('role="radiogroup"');
    expect(html).not.toContain("Match device");
    expect(controls(html).find((c) => c.attr("href") === "/settings")!.text).toContain("Settings");
  });

  it("bottom links match the footer (0.9.5, D-227): Report an issue (its pop-up) · Source code, then the AGPL line", () => {
    const foot = controls(/<nav aria-label="More about Jathag"[\s\S]*?<\/nav>/.exec(html)![0]).filter((c) => (c.tag === "a" && !c.attr("href")?.startsWith("mailto:")) || c.attr("aria-haspopup"));
    expect(foot.map((l) => [l.tag, l.text, l.attr("href") ?? null])).toEqual([
      ["button", "Report an issue", null],
      ["a", "Source code", SOURCE_URL],
    ]);
    expect(html).toContain("Open source (AGPL-3.0).");
    expect(html).not.toMatch(/href="\/(?:disclaimer|privacy|sources|faq)"[^>]*class="footer-link/);
  });
});

describe("footer", () => {
  const html = renderToStaticMarkup(createElement(SiteFooter, { t: en.footer, commit: "7e5a8dc0123" }));

  it("line 1: About Jathag · Report an issue · Source code (0.9.5, D-226, D-227); line 2 the licence; then version and Made by Adithya", () => {
    const line1 = controls(/<nav aria-label="Footer"[\s\S]*?<\/nav>/.exec(html)![0]).filter((c) => (c.tag === "a" && !c.attr("href")?.startsWith("mailto:")) || c.attr("aria-haspopup"));
    expect(line1.map((l) => [l.tag, l.text, l.attr("href") ?? null])).toEqual([
      ["a", "About Jathag", "/about"],
      ["button", "Report an issue", null],
      ["a", "Source code", SOURCE_URL],
    ]);
    const links = controls(html).filter((c) => c.tag === "a");
    expect(links.map((l) => l.attr("href"))).toEqual(["/about", "mailto:jathagapp@gmail.com", SOURCE_URL, "https://yoloadithya.com"]);
    expect(html).toContain("<p>Open source (AGPL-3.0).</p>");
    expect(html).not.toContain("Free and open source");
    expect(html.replace(/<[^>]+>/g, "")).toContain(`v${STEP} · 7e5a8dc · Made by Adithya`);
  });

  it("Adithya opens in a new tab, safely, and says so to screen readers", () => {
    const a = controls(html).at(-1)!;
    expect(a.attr("target")).toBe("_blank");
    expect(a.attr("rel")).toBe("noopener noreferrer");
    expect(a.text).toContain(en.footer.newTab);
  });
});

describe("every interactive element has an accessible name", () => {
  // /profiles is a real page from 0.4.7 (its controls are checked in profiles-page.test.ts).
  const pages: PlaceholderKey[] = ["settings"];
  const all = [
    bar("newChart"),
    bar(null, true),
    menu("newChart"),
    renderToStaticMarkup(createElement(SiteFooter, { t: en.footer, commit: undefined })),
    renderToStaticMarkup(createElement(NotFound)),
    ...pages.map((p) => renderToStaticMarkup(createElement(PlaceholderPage, { page: p }))),
    // 0.8.2: the real Settings page
    renderToStaticMarkup(createElement(SettingsPage, { t: { page: en.pages.settings, s: en.settingsPage, theme: en.header.theme } })),
  ];
  it.each(all.map((html, i) => [i, html] as const))("block %i", (_i, html) => {
    for (const c of controls(html)) expect(c.name, c.attrs).not.toBe("");
  });
});

describe("placeholder pages and the 404", () => {
  it.each([
    // About, FAQ, Privacy, Disclaimer and Sources are the About page since 0.9.5 (lib/about-page.test.ts)
    ["settings", "Settings", "How Jathag looks and calculates"],
  ] as const)("/%s: eyebrow, h1, line, tag, button home, own title", (page, eyebrow, h1) => {
    const html = renderToStaticMarkup(createElement(PlaceholderPage, { page }));
    const text = (re: RegExp) => re.exec(html)![1]!.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
    expect(text(/class="type-label">([\s\S]*?)<\/p>/)).toBe(eyebrow);
    expect(text(/<h1[^>]*>([\s\S]*?)<\/h1>/)).toBe(h1);
    expect(html).toContain("This page is on its way.");
    expect(html).toContain('class="tag tag-soon"');
    expect(controls(html).map((c) => [c.name, c.attr("href")])).toEqual([["Back to the home page", "/"]]);
    const meta = placeholderMetadata(page);
    expect(meta.title).toBe(en.pages[page].title);
    expect(meta.description).toBe(en.pages[page].description);
  });

  it("every page title is different", () => {
    const titles = [en.meta.title, en.pages.notFound.title, ...(["profiles", "settings", "about", "faq", "privacy", "terms", "disclaimer", "sources"] as const).map((p) => en.pages[p].title)];
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("404: state G wording and a primary button home", () => {
    const html = renderToStaticMarkup(createElement(NotFound));
    expect(html).toContain("This page isn&#x27;t here");
    expect(html).toContain("The link may be old or mistyped. Your saved charts are safe.");
    const [button] = controls(html);
    expect([button!.name, button!.attr("href")]).toEqual(["Go to the home page", "/"]);
    expect(button!.attr("class")).toContain("btn-primary");
    expect(notFoundMetadata.title).toBe("Page not found · Jathag");
  });

  it("open to search engines since 0.8.5.B (D-275): no site-wide robots in the layout; robots.txt allows all", () => {
    const layout = readFileSync(join(import.meta.dirname, "../app/layout.tsx"), "utf8");
    expect(layout).not.toMatch(/robots:/);
    expect(readFileSync(join(import.meta.dirname, "../app/robots.txt"), "utf8")).toMatch(/^User-Agent: \*\nAllow: \/\n/);
  });
});

describe("touch targets (as far as CSS can tell; real sizes measured in the browser)", () => {
  it("header icon buttons are 44 × 44", () => {
    expect(rule(".icon-button")).toMatch(/width: 44px;[\s\S]*height: 44px;/);
  });
  it("desktop nav links are at least 44 high, menu rows 60", () => {
    expect(rule(".nav-link")).toContain("min-height: 44px");
    expect(rule(".menu-row")).toContain("min-height: 60px");
  });
  it("toggle: 38 px options in a pill with 3 px padding and a 1 px edge = 46 px row (spec §3.3)", () => {
    expect(rule(".toggle-option")).toContain("min-height: 38px");
    expect(rule(".toggle")).toContain("padding: 3px");
  });
  it("buttons 46 (main action 50), chips 44, fields 44", () => {
    expect(rule(".btn")).toContain("min-height: 46px");
    expect(rule(".btn-main")).toContain("min-height: 50px");
    expect(rule(".chip")).toContain("min-height: 44px");
    expect(rule(".form-input")).toContain("min-height: 44px");
  });
  it("2 px focus ring with 2 px offset on every interactive element", () => {
    expect(rule(":focus-visible")).toMatch(/outline: 2px solid var\(--focus\);\s*outline-offset: 2px;/);
  });
});

describe("shell rules", () => {
  it.each([
    ["/", "newChart"],
    ["/profiles", "profiles"],
    ["/profiles/", "profiles"],
    ["/settings", "settings"],
    ["/about", "about"],
    ["/faq", null],
    ["/disclaimer", null],
    ["/nope", null],
    [null, null],
  ] as const)("currentPage(%s) = %s", (path, page) => {
    expect(currentPage(path)).toBe(page);
  });

  it("focus trap: Tab on the last element wraps to the first, Shift+Tab on the first to the last", () => {
    expect(trapFocusIndex(4, 5, false)).toBe(0);
    expect(trapFocusIndex(0, 5, true)).toBe(4);
    expect(trapFocusIndex(2, 5, false)).toBeNull(); // the browser moves on by itself, still inside
    expect(trapFocusIndex(2, 5, true)).toBeNull();
    expect(trapFocusIndex(-1, 5, false)).toBe(0); // focus outside: pulled back in
    expect(trapFocusIndex(-1, 5, true)).toBe(4);
    expect(trapFocusIndex(-1, 0, false)).toBeNull();
  });
});

// D-181 (spec §12): the Settings page keeps all three theme choices; "Match device" is stored as its own
// choice (lib/theme.ts, tested in theme.test.ts).
describe("Settings page: chart format, time format and theme (0.8.2, 0.9.7a2.2, spec §12)", () => {
  it("Birth chart format, then Time format (12-hour | 24-hour, 0.9.7a2.2), then Light / Dark / Match device, each a radio group in the page's first card", async () => {
    const { default: SettingsPage } = await import("../app/settings/page");
    const html = renderToStaticMarkup(createElement(SettingsPage));
    expect(html).toMatch(/How Jathag looks and calculates[\s\S]*data-settings-card="main"/);
    expect(html).toMatch(/role="radiogroup" aria-label="Birth chart format"/);
    expect(html).toMatch(/role="radiogroup" aria-label="Time format"/);
    expect(html).toMatch(/role="radiogroup" aria-label="Theme"/);
    expect(html).toContain('aria-label="Chart format, time format and theme"');
    const radios = [...html.matchAll(/role="radio"[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(radios).toEqual(["South Indian", "North Indian", "12-hour", "24-hour", "Light", "Dark", "Match device"]);
    // No "(default)" mark on the Time format (spec §12).
    const row = html.slice(html.indexOf("Time format"), html.indexOf('aria-label="Theme"'));
    expect(row).toContain("How times are typed and shown.");
    expect(row).not.toContain("(default)");
  });
});
