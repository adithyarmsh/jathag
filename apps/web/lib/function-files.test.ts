// The files copied into the server functions (apps/web/next.config.ts, outputFileTracingIncludes /
// outputFileTracingExcludes). On 12 Dec 2026 the 0.8.2 production build restored a mixed build cache that put
// pnpm's packages inside apps/web/node_modules/.pnpm instead of the repo root; the copy rule for sweph's
// Linux binary named only the root folder, the binary was left out of the chart function and every chart
// failed until a rebuild without the cache. Every rule that points into the packages now names both folders.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, matchesGlob } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig, { inStores, PACKAGE_STORES } from "../next.config";
import { DATA_FILES, dataFilesIn, EXPECTED, problems } from "../scripts/check-function-files.mjs";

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
    for (const file of both(SWEPH)) expect(matches(includes["/api/chart/route"]!, file), file).toBe(true);
    for (const file of both(SWEPH.replace("linux-x64", "linux-arm64"))) expect(matches(includes["/api/chart/route"]!, file), file).toBe(true);
    for (const file of both(GEO)) expect(matches(includes["/api/chart/route"]!, file), file).toBe(true);
    expect(includes["/api/chart/route"]).toContain("../../packages/engine/ephe/*.se1");
  });

  it("the home page gets sweph's binary from either folder, and never geo-tz's 29 MB boundary file", () => {
    for (const file of both(SWEPH)) expect(matches(includes["/(home)/page"]!, file), file).toBe(true);
    for (const file of both(GEO)) expect(matches(excludes["/(home)/page"]!, file), file).toBe(true);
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

// O-020 (step 1.0.1.a): Turbopack finds a rule's key ANYWHERE in a function's file route, so "/" gave every
// function the ephemeris files and "/api/chart" gave the switched-off range stub all of the chart's data.
describe("each function gets its own data files and no other's (O-020)", () => {
  const app = join(import.meta.dirname, "../app");
  /** Every function's file route, as Turbopack writes it: "/about/page", "/api/chart/route". */
  const routes = readdirSync(app, { recursive: true, encoding: "utf8" })
    .filter((f) => /(^|\/)(page|route)\.tsx?$/.test(f))
    .map((f) => `/${f.replace(/\.tsx?$/, "")}`);
  /** The functions a key reaches: contained in the route; "*" inside a key stands for one path part. */
  const reached = (key: string) => {
    const re = new RegExp(key.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]*"));
    return routes.filter((r) => re.test(r));
  };

  it("each include rule reaches exactly one function", () => {
    expect(existsSync(join(app, "api/chart/range/route.ts"))).toBe(true); // the stub the old key also matched
    expect(Object.fromEntries(Object.keys(includes).map((k) => [k, reached(k)]))).toEqual({
      "/api/chart/route": ["/api/chart/route"],
      "/(home)/page": ["/(home)/page"],
      "/api/places/*": ["/api/places/[action]/route"],
    });
    expect(reached("/(home)/page")).toEqual(["/(home)/page"]);
    // why the old keys were wrong
    expect(reached("/")).toEqual(routes);
    expect(reached("/api/chart")).toContain("/api/chart/range/route");
  });

  const at = (file: string) => `/repo/${file}`;
  const SWEPH_FILES = ["linux-x64", "linux-arm64"].map((p) => at(`node_modules/.pnpm/${SWEPH.replace("linux-x64", p)}`));
  const EPHE = ["sepl_18", "semo_18"].map((f) => at(`packages/engine/ephe/${f}.se1`));
  const INDEX = at("node_modules/.pnpm/geo-tz@8.1.11/node_modules/geo-tz/data/timezones.geojson.index.json");
  const good = {
    "api/chart/route": [...EPHE, ...SWEPH_FILES, INDEX, at(`node_modules/.pnpm/${GEO}`)],
    "(home)/page": [...EPHE, ...SWEPH_FILES, INDEX],
    "api/places/[action]/route": [at("data/places/index/places.tsv.gz")],
    "api/chart/range/route": [at("apps/web/.next/server/chunks/a.js")],
    "planet/[...slug]/route": [],
  };

  it("the check after the build passes the right files and names what is missing or too much", () => {
    expect(problems(good)).toEqual([]);
    // 12 Dec 2026: the chart function without sweph's binary
    expect(problems({ ...good, "api/chart/route": good["api/chart/route"].filter((f) => !f.includes("linux-x64")) })).toEqual(["api/chart/route: MISSING sweph binary (Linux x64)"]);
    // O-020: the range stub with the chart's data
    expect(problems({ ...good, "api/chart/range/route": [good["api/chart/route"].at(-1)!] })).toEqual(["api/chart/range/route: carries geo-tz boundaries, which it never reads"]);
    const { "(home)/page": _home, ...noHome } = good;
    expect(_home).toBeDefined();
    expect(problems(noHome)).toEqual(["(home)/page: this function is not in the build"]);
    expect(dataFilesIn([at(`node_modules/.pnpm/${GEO.replace("timezones.", "timezones-now.")}`)])).toEqual(["geo-tz unused sets"]);
    for (const names of Object.values(EXPECTED)) for (const n of names) expect(Object.keys(DATA_FILES)).toContain(n);
  });

  it("the check is part of every build (here, in CI and on Vercel)", () => {
    const pkg = JSON.parse(readFileSync(join(app, "../package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts.build).toBe("next build && node scripts/check-function-files.mjs");
  });
});
