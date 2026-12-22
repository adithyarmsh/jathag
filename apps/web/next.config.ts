import path from "node:path";
import type { NextConfig } from "next";

/** The official address (as in lib/site.ts SITE_URL; lib/open-up.test.ts checks they agree). */
export const SITE_URL = "https://www.jathag.com";
/** The old address, forwarded to the official one (D-275). Matched by Next as ^…$, dots escaped, so only
 *  this exact host name: preview deployments (jathag-git-…vercel.app, jathag-<hash>-…vercel.app) and
 *  localhost are never forwarded, and their api routes keep working. */
export const OLD_HOST = "jathag\\.vercel\\.app";

/** jathag.vercel.app/<path>?<query> → https://www.jathag.com/<path>?<query>, permanent (308). */
export async function redirects() {
  return [{ source: "/:path*", has: [{ type: "host" as const, value: OLD_HOST }], destination: `${SITE_URL}/:path*`, permanent: true }];
}

/**
 * Where pnpm keeps the installed packages ("virtual store"), as seen from apps/web. Normally the repo root
 * (../../node_modules/.pnpm), but a Vercel build that restored a mixed build cache once put it inside
 * apps/web (node_modules/.pnpm): the copy rules below then matched nothing, sweph's Linux binary was
 * missing from the chart function and every chart failed (0.8.2 production, 12 Dec 2026). Every rule
 * that points into the packages therefore names BOTH folders (lib/function-files.test.ts checks this).
 */
export const PACKAGE_STORES = ["../../node_modules/.pnpm", "node_modules/.pnpm"] as const;

/** One package file pattern ("sweph@*\/node_modules/…") in every place pnpm may have put it. */
export const inStores = (pattern: string) => PACKAGE_STORES.map((store) => `${store}/${pattern}`);

const SWEPH_BINARY = inStores("sweph@*/node_modules/sweph/prebuilds/linux-*/sweph.node");

const nextConfig: NextConfig = {
  redirects,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Workspace packages are TypeScript source (step 0.2.12).
  transpilePackages: ["@jathag/api", "@jathag/content", "@jathag/engine", "@jathag/places"],
  // Native Swiss Ephemeris binding: loaded by Node at run time, never bundled (D-069).
  // geo-tz (step 0.5.2.1, time zone of typed coordinates) reads its boundary data from files next to
  // its own code, so it is loaded by Node too.
  serverExternalPackages: ["sweph", "geo-tz"],
  // Trace files from the monorepo root, and copy each endpoint's data files into ITS function only:
  // the 21 MB place index goes to the place function (search + nearest), the 1.7 MB ephemeris files and
  // geo-tz's "all" boundary data (31 MB, step 0.5.2.1) to the chart function.
  //
  // The keys (O-020, step 1.0.1.a): Turbopack looks for the key ANYWHERE in the function's file route
  // ("/api/chart/route", "/about/page", "/(home)/page"), not only at an exact match with the web address.
  // So "/" used to match every function and "/api/chart" also the switched-off range stub, and each of
  // them carried data it never reads. Keys therefore name the whole file route; the home page sits in the
  // route group app/(home) (its address is still "/") because plain "/page" is part of every page's route.
  // A key that matches nothing is not an error in Next, so scripts/check-function-files.mjs reads the
  // finished build (it runs at the end of `pnpm build`) and fails it when a function lacks its files or
  // carries another's.
  outputFileTracingRoot: path.join(__dirname, "..", ".."),
  outputFileTracingIncludes: {
    "/api/chart/route": [
      "../../packages/engine/ephe/*.se1",
      // sweph finds its compiled binary at run time, so the tracer cannot see it (Vercel: Linux).
      ...SWEPH_BINARY,
      // geo-tz/all reads this file in slices at run time (the tracer sees only its index).
      ...inStores("geo-tz@*/node_modules/geo-tz/data/timezones.geojson.*"),
    ],
    // The home page (step 0.9.8, D-292): its server refreshes the sample chart's values at most about once
    // an hour ("use cache", app/home-sample-cached.ts), with the same engine, so it needs the same
    // ephemeris files and binary. The sample is a searched place (Chennai), so geo-tz's boundary data is
    // never read and not copied here.
    "/(home)/page": ["../../packages/engine/ephe/*.se1", ...SWEPH_BINARY],
    // The range scan (step 0.3.6) is switched off until 0.8.1 (D-281): its route answers 404 and needs
    // no files. Re-enable in 0.8.1 by putting back the chart's three lines under "/api/chart/range/route"
    // (and in scripts/check-function-files.mjs).
    // Place search and nearest place (step 0.5.2): one route, /api/places/[action], one function.
    "/api/places/*": ["../../data/places/index/places.tsv.gz"],
  },
  // geo-tz ships three boundary data sets (72 MB); the functions use only "all" (timezones.geojson.*).
  outputFileTracingExcludes: {
    // The home page (step 0.9.8) loads the chart API's code, which imports geo-tz, but its sample birth is a
    // searched place, so geo-tz never looks a place up there: its 29 MB boundary file stays out of the
    // home function (geo-tz's small index, read when the module loads, stays in).
    "/(home)/page": inStores("geo-tz@*/node_modules/geo-tz/data/timezones.geojson.geo.dat"),
    "*": [...inStores("geo-tz@*/node_modules/geo-tz/data/timezones-1970.*"), ...inStores("geo-tz@*/node_modules/geo-tz/data/timezones-now.*")],
  },
};

export default nextConfig;
