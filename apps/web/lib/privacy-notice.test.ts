import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import about from "../messages/en-about.json";
import { PrivacyNotice } from "../components/privacy-notice";
import {
  PRIVACY_NOTICE_DATE,
  PRIVACY_NOTICE_DAYS,
  PRIVACY_NOTICE_END,
  istDayStart,
  privacyNoticeParts,
  privacyNoticeShownAt,
} from "./privacy-notice";

const web = path.join(__dirname, "..");
const read = (f: string) => readFileSync(path.join(web, f), "utf8");
const ist = (iso: string) => Date.parse(`${iso}+05:30`);

describe("Privacy date (0.8.7c, D-289 item 4)", () => {
  it("Privacy = the 0.9.7a2.2 merge date (§4, §5: what is stored on the device); Terms, Disclaimer and Sources unchanged", () => {
    expect(en.about.lastUpdatedDates.privacy).toBe("14 December 2026");
    for (const id of ["terms", "disclaimer", "sources"] as const) expect(en.about.lastUpdatedDates[id]).toBe("10 December 2026");
  });
});

describe("the 30-day notice (D-289 item 5)", () => {
  it("has the approved words, with the Privacy date", () => {
    expect(en.about.privacyNotice).toBe("Privacy policy updated on {date}: we now count visits, without cookies.");
    const { before, link, after } = privacyNoticeParts();
    expect(before + link + after).toBe("Privacy policy updated on 11 December 2026: we now count visits, without cookies.");
    expect(link).toBe("Privacy policy");
    // The notice keeps the 0.8.7c date (visits counted): the 0.9.7a2.2 Privacy edit sends nothing new to us,
    // so it neither rewords nor restarts the notice (founder, PR #79: "No site notice").
    expect(PRIVACY_NOTICE_DATE).toBe("11 December 2026");
    expect(en.about.privacyNoticeDate).toBe("11 December 2026");
  });

  it("is derived from the date: shown through the 30th day after it (IST), gone from the next midnight", () => {
    expect(PRIVACY_NOTICE_DAYS).toBe(30);
    expect(istDayStart("11 December 2026")).toBe(ist("2026-12-11T00:00:00"));
    expect(PRIVACY_NOTICE_END).toBe(ist("2027-01-11T00:00:00"));
    expect(privacyNoticeShownAt(ist("2026-12-11T00:00:00"))).toBe(true);
    expect(privacyNoticeShownAt(ist("2026-12-25T12:00:00"))).toBe(true);
    expect(privacyNoticeShownAt(ist("2027-01-10T23:59:59"))).toBe(true);
    expect(privacyNoticeShownAt(ist("2027-01-11T00:00:00"))).toBe(false);
    expect(privacyNoticeShownAt(ist("2027-03-01T09:00:00"))).toBe(false);
  });

  it("refuses a date it cannot read", () => {
    expect(() => istDayStart("2026-12-11")).toThrow();
    expect(() => istDayStart("11 Decembre 2026")).toThrow();
  });

  it("home: the link goes to /privacy like the privacy line; About: plain text", () => {
    const home = renderToStaticMarkup(PrivacyNotice({ linked: true }));
    expect(home).toContain('href="/privacy"');
    expect(home).toContain(">Privacy policy</a> updated on 11 December 2026: we now count visits, without cookies.");
    const aboutPart = renderToStaticMarkup(PrivacyNotice({ linked: false }));
    expect(aboutPart).not.toContain("<a");
    expect(aboutPart).toContain("Privacy policy updated on 11 December 2026");
  });

  it("is decided on the server (cached, no browser storage, no request) and placed in the two places only", () => {
    const shown = read("app/privacy-notice-shown.ts");
    expect(shown).toContain('"use cache"');
    expect(shown).not.toMatch(/"use client"|localStorage|sessionStorage|fetch\(/);
    expect(read("components/privacy-notice.tsx")).not.toMatch(/"use client"|localStorage|sessionStorage|fetch\(|Date\.now/);
    // since 0.9.8 (D-292) the home page asks for the notice and the sample values together, both cached
    expect(read("app/(home)/page.tsx")).toContain("await Promise.all([privacyNoticeShown(), homeSample()])");
    expect(read("app/(home)/page.tsx")).toContain("<HomeView privacyNotice={privacyNotice} sample={sample} />");
    expect(read("app/home-view.tsx")).toContain("<BirthForm t={t} privacyNotice={privacyNotice} />");
    for (const name of ["about", "faq", "privacy", "terms", "disclaimer", "sources"]) {
      expect(read(`app/${name}/page.tsx`)).toContain("privacyNotice={await privacyNoticeShown()}");
    }
    const form = read("app/birth-form.tsx");
    expect(form.indexOf("{f.privacy}")).toBeLessThan(form.indexOf("<PrivacyNotice linked"));
    const page = read("app/about/about-page.tsx");
    expect(page).toContain('notice={id === "privacy" && privacyNotice}');
    expect(page.indexOf("<PrivacyNotice")).toBeLessThan(page.indexOf('<div className="about-short">'));
  });
});

describe("no visitor-facing text says Jathag has no analytics (0.8.7c)", () => {
  it("en.json and en-about.json", () => {
    for (const text of [JSON.stringify(en), JSON.stringify(about)]) {
      expect(text).not.toMatch(/no analytics|uses no analytics|no cookies and no analytics|and no analytics/i);
    }
    const privacy = JSON.stringify(about.legal.find((l) => l.id === "privacy"));
    expect(privacy).toContain("We count visits with Vercel Web Analytics");
    expect(privacy).toContain("**Counting visits.**");
  });
});
