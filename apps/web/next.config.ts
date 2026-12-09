import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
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
  // geo-tz's "all" boundary data (31 MB, step 0.5.2.1) to the chart and range functions.
  outputFileTracingRoot: path.join(__dirname, "..", ".."),
  outputFileTracingIncludes: {
    "/api/chart": [
      "../../packages/engine/ephe/*.se1",
      // sweph finds its compiled binary at run time, so the tracer cannot see it (Vercel: Linux).
      "../../node_modules/.pnpm/sweph@*/node_modules/sweph/prebuilds/linux-*/sweph.node",
      // geo-tz/all reads this file in slices at run time (the tracer sees only its index).
      "../../node_modules/.pnpm/geo-tz@*/node_modules/geo-tz/data/timezones.geojson.*",
    ],
    // The range scan (step 0.3.6) is its own function and needs the same files as the chart.
    "/api/chart/range": [
      "../../packages/engine/ephe/*.se1",
      "../../node_modules/.pnpm/sweph@*/node_modules/sweph/prebuilds/linux-*/sweph.node",
      "../../node_modules/.pnpm/geo-tz@*/node_modules/geo-tz/data/timezones.geojson.*",
    ],
    // Place search and nearest place (step 0.5.2): one route, /api/places/[action], one function.
    "/api/places/*": ["../../data/places/index/places.tsv.gz"],
  },
  // geo-tz ships three boundary data sets (72 MB); the functions use only "all" (timezones.geojson.*).
  outputFileTracingExcludes: {
    "*": [
      "../../node_modules/.pnpm/geo-tz@*/node_modules/geo-tz/data/timezones-1970.*",
      "../../node_modules/.pnpm/geo-tz@*/node_modules/geo-tz/data/timezones-now.*",
    ],
  },
};

export default nextConfig;
