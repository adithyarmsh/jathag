// Old planet-page addresses (step 0.5.5, D-158, spec §8, test 6): a real 308 to /chart with only the
// profile id or "sample" (never "&edit"), or to the home page; and no planet page, route or link is left
// in the site's code apart from this redirect.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { GET, HEAD } from "../app/planet/[...slug]/route";
import { planetRedirectTarget } from "./planet-redirect";

const WEB = join(import.meta.dirname, "..");

describe("where an old /planet/ address goes", () => {
  it.each([
    ["?profile=x", "/chart?profile=x"],
    ["?profile=abc&edit", "/chart?profile=abc"],
    ["?profile=a%20b", "/chart?profile=a%20b"],
    ["?sample", "/chart?sample"],
    ["?sample=1", "/chart?sample"],
    ["", "/"],
    ["?edit", "/"],
    ["?profile=", "/"],
  ])("%s → %s", (search, target) => {
    expect(planetRedirectTarget(search)).toBe(target);
  });
});

describe("the route answers with a permanent 308 (GET and HEAD, any slug)", () => {
  it.each([
    ["http://localhost/planet/saturn?profile=x", "/chart?profile=x"],
    ["http://localhost/planet/saturn?sample", "/chart?sample"],
    ["http://localhost/planet/foo", "/"],
    ["http://localhost/planet/foo/bar?sample", "/chart?sample"],
  ])("%s", (url, location) => {
    for (const handler of [GET, HEAD]) {
      const res = handler(new Request(url));
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe(location);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });
});

/** Every source file of the site (no tests). */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(tsx?|css|json)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

describe("no planet page code is left (D-158)", () => {
  it("only the redirect route lives under app/planet/", () => {
    const files = sources(join(WEB, "app/planet")).map((f) => relative(WEB, f));
    expect(files).toEqual(["app/planet/[...slug]/route.ts"]);
  });

  it("no link, route or address to /planet/ anywhere else", () => {
    const allowed = new Set(["app/planet/[...slug]/route.ts", "lib/planet-redirect.ts"]);
    const offenders = [...sources(join(WEB, "app")), ...sources(join(WEB, "components")), ...sources(join(WEB, "lib")), join(WEB, "messages/en.json")]
      .map((f) => relative(WEB, f))
      .filter((f) => !allowed.has(f))
      .filter((f) => /\/planet\/|planetHref|planet-page|PlanetPage/.test(readFileSync(join(WEB, f), "utf8")));
    expect(offenders).toEqual([]);
  });
});
