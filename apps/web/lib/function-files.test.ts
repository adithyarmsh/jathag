// The files copied into the server functions (apps/web/next.config.ts, outputFileTracingIncludes /
// outputFileTracingExcludes). On 12 Dec 2026 the 0.8.2 production build restored a mixed build cache that put
// pnpm's packages inside apps/web/node_modules/.pnpm instead of the repo root; the copy rule for sweph's
// Linux binary named only the root folder, the binary was left out of the chart function and every chart
// failed until a rebuild without the cache. Every rule that points into the packages now names both folders.
import { matchesGlob } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig, { inStores, PACKAGE_STORES } from "../next.config";

const includes = nextConfig.outputFileTracingIncludes as Record<string, string[]>;
const excludes = nextConfig.outputFileTracingExcludes as Record<string, string[]>;
const matches = (patterns: string[], file: string) => patterns.some((p) => matchesGlob(file, p));

/** The same package file in both places pnpm may put it (paths as seen from apps/web). */
const both = (file: string) => [`../../node_modules/.pnpm/${file}`, `node_modules/.pnpm/${file}`];
const SWEPH = "sweph@2.10.3-8/node_modules/sweph/prebuilds/linux-x64/sweph.node";
const GEO = "geo-tz@8.1.11/node_modules/geo-tz/data/timezones.geojson.geo.dat";

describe("package files reach the functions wherever pnpm put the packages", () => {
  it("the two folders: the repo root and apps/web", () => {
    expect(PACKAGE_STORES).toEqual(["../../node_modules/.pnpm", "node_modules/.pnpm"]);
    expect(inStores("x@*/y")).toEqual(["../../node_modules/.pnpm/x@*/y", "node_modules/.pnpm/x@*/y"]);
  });

  it("the chart function gets sweph's Linux binary and geo-tz's boundary data from either folder", () => {
    for (const file of both(SWEPH)) expect(matches(includes["/api/chart"]!, file), file).toBe(true);
    for (const file of both(SWEPH.replace("linux-x64", "linux-arm64"))) expect(matches(includes["/api/chart"]!, file), file).toBe(true);
    for (const file of both(GEO)) expect(matches(includes["/api/chart"]!, file), file).toBe(true);
    expect(includes["/api/chart"]).toContain("../../packages/engine/ephe/*.se1");
  });

  it("the home page gets sweph's binary from either folder, and never geo-tz's 29 MB boundary file", () => {
    for (const file of both(SWEPH)) expect(matches(includes["/"]!, file), file).toBe(true);
    for (const file of both(GEO)) expect(matches(excludes["/"]!, file), file).toBe(true);
  });

  it("the two unused geo-tz data sets stay out of every function, from either folder", () => {
    for (const set of ["timezones-1970", "timezones-now"])
      for (const file of both(`geo-tz@8.1.11/node_modules/geo-tz/data/${set}.geojson.geo.dat`)) expect(matches(excludes["*"]!, file), file).toBe(true);
  });

  it("every rule into the packages names both folders (none for one folder only)", () => {
    for (const list of [...Object.values(includes), ...Object.values(excludes)]) {
      const intoPackages = list.filter((p) => p.includes("node_modules/.pnpm/"));
      const tails = intoPackages.map((p) => p.replace(/^(\.\.\/\.\.\/)?node_modules\/\.pnpm\//, ""));
      for (const tail of new Set(tails)) expect(intoPackages.filter((p) => p.endsWith(`.pnpm/${tail}`)).sort(), tail).toEqual(inStores(tail).sort());
    }
  });
});
