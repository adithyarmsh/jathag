// Checks which data files the finished build put into each server function (O-020, step 1.0.1.a). Runs at the
// end of `pnpm build` (locally, in CI and on Vercel), reading the lists Next writes next to each function
// (.next/server/app/**/*.nft.json), the same lists Vercel copies the files from. It fails the build, so a
// function that lost its data (every chart failing, 12 Dec 2026, D-296) or carries data it never reads
// never goes live. The rules that put the files there are in next.config.ts (outputFileTracingIncludes).
//
// Run by hand after a build:  node apps/web/scripts/check-function-files.mjs

import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The data files that matter, by the end of their path. */
export const DATA_FILES = {
  "ephemeris (planets)": /\/packages\/engine\/ephe\/sepl_18\.se1$/,
  "ephemeris (Moon)": /\/packages\/engine\/ephe\/semo_18\.se1$/,
  "sweph binary (Linux x64)": /\/sweph\/prebuilds\/linux-x64\/sweph\.node$/,
  "sweph binary (Linux arm64)": /\/sweph\/prebuilds\/linux-arm64\/sweph\.node$/,
  "geo-tz index": /\/geo-tz\/data\/timezones\.geojson\.index\.json$/,
  "geo-tz boundaries": /\/geo-tz\/data\/timezones\.geojson\.geo\.dat$/,
  "geo-tz unused sets": /\/geo-tz\/data\/timezones-(1970|now)\./,
  "place index": /\/data\/places\/index\/places\.tsv\.gz$/,
};

const EPHEMERIS = ["ephemeris (planets)", "ephemeris (Moon)", "sweph binary (Linux x64)", "sweph binary (Linux arm64)"];

/** What each function carries: exactly this, and every function not named here none of it. */
export const EXPECTED = {
  "api/chart/route": [...EPHEMERIS, "geo-tz index", "geo-tz boundaries"],
  // The home page's sample chart is a searched place: geo-tz's small index loads with the code, its
  // boundaries are never read.
  "(home)/page": [...EPHEMERIS, "geo-tz index"],
  "api/places/[action]/route": ["place index"],
};

/** The data files in a function's file list. */
export function dataFilesIn(files) {
  const paths = files.map((f) => f.replaceAll("\\", "/"));
  return Object.keys(DATA_FILES).filter((name) => paths.some((p) => DATA_FILES[name].test(p)));
}

/** Everything wrong with the functions given ({ "api/chart/route": [files] }), in words; empty = all right. */
export function problems(functions) {
  const out = [];
  for (const name of Object.keys(EXPECTED)) if (!(name in functions)) out.push(`${name}: this function is not in the build`);
  for (const [name, files] of Object.entries(functions)) {
    const has = dataFilesIn(files);
    const wanted = EXPECTED[name] ?? [];
    for (const w of wanted) if (!has.includes(w)) out.push(`${name}: MISSING ${w}`);
    for (const h of has) if (!wanted.includes(h)) out.push(`${name}: carries ${h}, which it never reads`);
  }
  return out;
}

function builtFunctions() {
  const root = fileURLToPath(new URL("../.next/server/app/", import.meta.url));
  return Object.fromEntries(
    globSync("**/*.js.nft.json", { cwd: root }).map((f) => {
      const file = path.join(root, f);
      const { files } = JSON.parse(readFileSync(file, "utf8"));
      return [f.replaceAll("\\", "/").replace(/\.js\.nft\.json$/, ""), files.map((x) => path.resolve(path.dirname(file), x))];
    }),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const functions = builtFunctions();
  const wrong = problems(functions);
  if (wrong.length) {
    console.error(`Function files: ${wrong.length} problem(s) (apps/web/scripts/check-function-files.mjs):\n  ${wrong.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`Function files: all ${Object.keys(functions).length} functions carry exactly the data files they need.`);
}
