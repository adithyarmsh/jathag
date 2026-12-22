// The chart page never jumps while it loads, and the server functions run in Mumbai (step 1.0.1.c, D-315).
// The layout shift itself is measured in a real browser (notes/1.0.1-audit.md); here, the rules behind it.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ChartPage } from "../app/chart-page";
import en from "../messages/en.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => {}, push: () => {} }), usePathname: () => "/chart", useSearchParams: () => new URLSearchParams() }));

const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = source("app/globals.css");

describe("the chart page holds its space while it loads", () => {
  const html = renderToStaticMarkup(createElement(ChartPage, { t: en }));

  it("from the server's first picture on: a whole screen, and the details bar's place", () => {
    expect(html).toMatch(/<main class="chart-main-waiting chart-main /);
    expect(html).toContain('<div class="details-space max-sm:hidden" aria-hidden="true"></div>');
    expect(css).toContain(".chart-main-waiting { min-height: 100vh; }");
    // the "Calculating" card and its words are as before
    expect(html).toContain(en.form.calculating.title);
    expect(html).toContain(en.form.calculating.text);
  });

  it("only while loading: the loaded, unreachable and unreadable-link pages have neither", () => {
    const page = source("app/chart-page.tsx");
    expect(page).toContain('const waiting = status.kind === "loading" && !broken;');
    expect(page).toContain('${waiting ? "chart-main-waiting " : ""}');
    expect(page).toContain("{waiting && !shown && <div className=\"details-space");
    expect(page.match(/chart-main-waiting|details-space/g)).toHaveLength(2);
  });

  it("no class name of the page's frame touches a ${…} (Tailwind then does not see it and leaves its rule out)", () => {
    const frame = /<main className=\{`([^`]*)`\}/.exec(source("app/chart-page.tsx"))![1]!;
    expect(frame).toContain(" lg:pt-2");
    expect(frame).not.toMatch(/[\w\]-]\$\{|\}[\w-]*lg:/);
  });
});

describe("server functions in Mumbai", () => {
  it("apps/web/vercel.json (the project's root folder on Vercel) holds the region and nothing else", () => {
    expect(JSON.parse(source("vercel.json"))).toEqual({ regions: ["bom1"] });
    // one file only, and no function asks for another region
    expect(existsSync(join(WEB, "../../vercel.json"))).toBe(false);
    for (const f of readdirSync(join(WEB, "app"), { recursive: true, encoding: "utf8" }).filter((x) => /(route|page|layout)\.tsx?$/.test(x)))
      expect(source(`app/${f}`), f).not.toContain("preferredRegion");
  });
});
