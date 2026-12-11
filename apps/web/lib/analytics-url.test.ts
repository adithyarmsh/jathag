import { describe, expect, it } from "vitest";
import { cleanAnalyticsUrl } from "./analytics-url";

const SITE = "https://www.jathag.com";

describe("cleanAnalyticsUrl (D-289 item 2)", () => {
  it.each([
    // The handoff's cases
    [`${SITE}/chart#v1.eyJkIjoiMTk5MC0wMS0wMSIsIm4iOiJBc2hhIn0`, `${SITE}/chart`],
    [`${SITE}/chart?profile=k3j2h1g0`, `${SITE}/chart`],
    [`${SITE}/?fbclid=IwAR0abc123`, `${SITE}/`],
    [`${SITE}/about#privacy`, `${SITE}/about`],
    [`${SITE}/chart?sample`, `${SITE}/chart?sample`],
    [`${SITE}/chart?sample=1`, `${SITE}/chart?sample`],
    [`${SITE}/chart?sample=anything#rasi`, `${SITE}/chart?sample`],
    // More
    [`${SITE}/chart?profile=abc&edit`, `${SITE}/chart`],
    [`${SITE}/chart?profile=abc&sample`, `${SITE}/chart?sample`],
    [`${SITE}/chart?utm_source=insta&sample=`, `${SITE}/chart?sample`],
    [`${SITE}/about#`, `${SITE}/about`],
    [`${SITE}/about?`, `${SITE}/about`],
    [`${SITE}/chart?x=1#v1.abc`, `${SITE}/chart`],
    [`${SITE}/chart#v1.abc?sample`, `${SITE}/chart`],
    [`${SITE}/about/`, `${SITE}/about/`],
    [`${SITE}/`, `${SITE}/`],
    [`${SITE}`, `${SITE}/`],
    [`${SITE}/profiles?samples=1`, `${SITE}/profiles`],
    [`${SITE}/chart?notsample=1`, `${SITE}/chart`],
    [`${SITE}/privacy?sample`, `${SITE}/privacy`],
    [`https://jathag-git-0-8-7c-analytics-adithyarmsh.vercel.app/chart?profile=x#v1.y`, `https://jathag-git-0-8-7c-analytics-adithyarmsh.vercel.app/chart`],
    [`http://localhost:3000/chart?sample#v1.z`, `http://localhost:3000/chart?sample`],
    [`https://user:pass@www.jathag.com/about?q=1`, `${SITE}/about`],
  ])("%s → %s", (input, expected) => {
    expect(cleanAnalyticsUrl(input)).toBe(expected);
  });

  it("never lets a birth date, name or share code through", () => {
    const out = cleanAnalyticsUrl(`${SITE}/chart?n=Asha&d=1990-01-01#v1.secret`);
    expect(out).not.toMatch(/Asha|1990|secret|[?#](?!sample$)/);
  });

  it("drops everything after ? or # even when the rest is not a valid address", () => {
    expect(cleanAnalyticsUrl("not a url?profile=1#v1.x")).toBe("not a url");
  });
});
