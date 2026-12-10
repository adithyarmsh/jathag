// Step 0.8.5.A "Domain update" (D-273): the site names itself "jathag.com" in text (the chart image's
// bottom line, the PDF footer and its pointer to the legal texts, Privacy §1); no text says "vercel.app";
// the site stays hidden from search engines on every address (robots.txt and noindex unchanged, D-258).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import about from "../messages/en-about.json";
import { legalPart } from "./about";

const WEB = join(import.meta.dirname, "..");

describe("the site address in text is jathag.com (D-273)", () => {
  it("no text in en.json or en-about.json says vercel.app", () => {
    expect(JSON.stringify(en)).not.toMatch(/vercel\.app/i);
    expect(JSON.stringify(about)).not.toMatch(/vercel\.app/i);
  });

  it("image bottom line, PDF footer and the PDF's pointer to the legal texts", () => {
    expect(en.chartPage.download.bottom).toBe("jathag.com · Sidereal · Lahiri · Whole-sign houses · Beta");
    expect(en.chartPage.download.report.footer).toBe("© Jathag. All rights reserved. · Beta · jathag.com");
    expect(en.chartPage.download.report.disclaimerPointer).toBe("The full Privacy policy, Terms of use and Disclaimer are at jathag.com/about.");
  });

  it("Privacy §1 names jathag.com; its Last updated date is the 0.8.5.A merge date", () => {
    const s1 = legalPart("privacy").sections[0]!;
    expect(JSON.stringify(s1)).toContain("currently free to use, at jathag.com (");
    expect(en.about.lastUpdatedDates.privacy).toBe("10 December 2026");
  });
});

describe("still hidden from search engines on every address", () => {
  it("robots.txt disallows everything and the layout says noindex, nofollow", () => {
    expect(readFileSync(join(WEB, "app/robots.txt"), "utf8")).toMatch(/User-Agent: \*\s+Disallow: \//);
    expect(readFileSync(join(WEB, "app/layout.tsx"), "utf8")).toContain("robots: { index: false, follow: false }");
  });
});
