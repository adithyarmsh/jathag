// Step 0.8.5.B "Open up" (D-275, FR-HOME-05, FR-UI-03, FR-UI-07):
// A. Search engines: robots.txt allows all and names the sitemap; the sitemap lists the public pages on
//    https://www.jathag.com; every indexable page states its canonical address (the About addresses all
//    /about); the personal pages /chart, /profiles, /settings are noindex; jathag.vercel.app (and only
//    that host) is forwarded to https://www.jathag.com with the same path, permanently.
// B. "Beta" is gone: no band, no pill, no word "beta" in any text.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { metadata as aboutPage } from "../app/about/page";
import { metadata as disclaimerPage } from "../app/disclaimer/page";
import { metadata as faqPage } from "../app/faq/page";
import { metadata as homePage } from "../app/(home)/page";
import { generateMetadata as chartMetadata } from "../app/chart/page";
import { metadata as privacyPage } from "../app/privacy/page";
import { generateMetadata as profilesMetadata } from "../app/profiles/page";
import { metadata as settingsPage } from "../app/settings/page";
import sitemap from "../app/sitemap";
import { metadata as sourcesPage } from "../app/sources/page";
import { metadata as termsPage } from "../app/terms/page";
import en from "../messages/en.json";
import about from "../messages/en-about.json";
import nextConfig, { OLD_HOST, redirects, SITE_URL as CONFIG_SITE_URL } from "../next.config";
import { updatedDate } from "./about";
import { SITE_URL } from "./site";

const WEB = join(import.meta.dirname, "..");
const src = (f: string) => readFileSync(join(WEB, f), "utf8");

describe("search engines (D-275)", () => {
  it("robots.txt allows everything and names the sitemap; no beta comment", () => {
    const robots = src("app/robots.txt");
    expect(robots).toBe("User-Agent: *\nAllow: /\n\nSitemap: https://www.jathag.com/sitemap.xml\n");
  });

  it("the sitemap lists / and /about on https://www.jathag.com", () => {
    expect(sitemap().map((e) => e.url)).toEqual(["https://www.jathag.com", "https://www.jathag.com/about"]);
  });

  it("the layout makes addresses full on https://www.jathag.com and no longer says noindex site-wide", () => {
    expect(SITE_URL).toBe("https://www.jathag.com");
    const layout = src("app/layout.tsx");
    expect(layout).toContain("metadataBase: new URL(SITE_URL),");
    expect(layout).not.toMatch(/robots:/);
  });

  it("canonical per page: / is itself; /about, /faq, /privacy, /terms, /disclaimer, /sources all /about", () => {
    expect(homePage.alternates?.canonical).toBe("/");
    expect(homePage.robots).toBeUndefined();
    for (const m of [aboutPage, faqPage, privacyPage, termsPage, disclaimerPage, sourcesPage]) {
      expect(m.alternates?.canonical).toBe("/about");
      expect(m.robots).toBeUndefined();
    }
  });

  it("the personal pages /chart, /profiles and /settings are noindex", () => {
    for (const m of [chartMetadata(), profilesMetadata(), settingsPage]) expect(m.robots).toEqual({ index: false, follow: true });
  });
});

describe("jathag.vercel.app is forwarded to https://www.jathag.com (D-275)", () => {
  /** As Next matches a `has` host condition: new RegExp(`^${value}$`) on the host name. */
  const matches = (host: string) => new RegExp(`^${OLD_HOST}$`).test(host);

  it("one permanent (308) rule, every path, the same path on the official address", async () => {
    expect(CONFIG_SITE_URL).toBe(SITE_URL);
    expect(nextConfig.redirects).toBe(redirects);
    expect(await redirects()).toEqual([{ source: "/:path*", has: [{ type: "host", value: OLD_HOST }], destination: "https://www.jathag.com/:path*", permanent: true }]);
  });

  it("matches only the host jathag.vercel.app: never previews, localhost or the new domain", () => {
    expect(matches("jathag.vercel.app")).toBe(true);
    for (const host of [
      "jathag-git-085b-open-up-adithya28projects.vercel.app",
      "jathag-abc123def-adithya28projects.vercel.app",
      "jathagxvercelxapp",
      "www.jathag.vercel.app",
      "jathag.vercel.app.evil.com",
      "localhost",
      "127.0.0.1",
      "www.jathag.com",
      "jathag.com",
    ])
      expect(matches(host), host).toBe(false);
  });
});

describe("\"Beta\" is gone (D-275)", () => {
  it("no text in en.json or en-about.json contains \"beta\" (any case)", () => {
    expect(JSON.stringify(en)).not.toMatch(/beta/i);
    expect(JSON.stringify(about)).not.toMatch(/beta/i);
  });

  it("no band in the layout, no pill in the header, no beta CSS; \"Coming soon\" tags stay", () => {
    expect(src("app/layout.tsx")).not.toMatch(/beta/i);
    expect(src("components/site-header.tsx")).not.toContain("tag-beta");
    expect(src("app/globals.css")).not.toMatch(/\.beta-band|\.tag-beta/);
    expect(src("app/globals.css")).toContain(".tag-soon");
  });

  it("the new words, exactly", () => {
    const r = en.chartPage.download.report;
    expect(en.meta.description).toBe("Accurate Vedic birth charts, explained in short, honest, modern language. Free, no account, no ads.");
    expect(en.chartPage.download.bottom).toBe("jathag.com · Sidereal · Lahiri · Whole-sign houses");
    expect(r.footer).toBe("© Jathag. All rights reserved. · jathag.com");
    expect(r.contentsEnd).toBe("Settings used, the disclaimer and a short note");
    expect(r.noteHeading).toBe("Still improving.");
    expect(r.noteText).toBe("Every calculation is checked against independent reference charts. If something looks wrong, please tell us at jathagapp@gmail.com.");
  });

  it("\"Last updated\": Terms of use and Disclaimer = the 0.8.5.B merge date; Sources unchanged (Privacy moved on in 0.8.7c)", () => {
    for (const id of ["terms", "disclaimer", "sources"] as const) expect(updatedDate(id)).toBe("10 December 2026");
  });
});
