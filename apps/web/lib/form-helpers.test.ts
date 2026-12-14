// Small helpers of the full birth form (step 0.4.6): typed coordinates, the UTC-offset list, the
// remembered chart style, the first field to fix, and the "also known as" line.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { searchPlaces } from "@jathag/api";
import { PlaceIndex } from "@jathag/places";
import en from "../messages/en.json";
import { CHART_STYLE_KEY, readChartStyle, saveChartStyle } from "./chart-style";
import { formatCoordinateShort, parseCoordinate } from "./coordinates";
import { checkDate, checkTime, firstProblem } from "./form-checks";
import { alsoKnownAsLine } from "./place-suggestion";

describe("typed coordinates", () => {
  it.each([
    ["13.0827", "lat", 13.0827],
    ["-33.8688", "lat", -33.8688],
    ["−33.8688", "lat", -33.8688],
    ["13,0827", "lat", 13.0827],
    [" 80.2707 ", "lng", 80.2707],
    ["90", "lat", 90],
    ["-180", "lng", -180],
    [".5", "lng", 0.5],
  ] as const)("%s (%s) → %s", (text, axis, value) => {
    expect(parseCoordinate(text, axis)).toBe(value);
  });
  it.each([
    ["", "lat"],
    ["abc", "lat"],
    ["90.1", "lat"],
    ["-91", "lat"],
    ["180.5", "lng"],
    ["13.08 N", "lat"],
    ["1e2", "lng"],
    ["--3", "lng"],
  ] as const)("%s (%s) is refused", (text, axis) => {
    expect(parseCoordinate(text, axis)).toBeNull();
  });
  it("short form under the place: degrees and minutes", () => {
    expect(formatCoordinateShort(13.08784, "lat")).toBe("13° 05′ N");
    expect(formatCoordinateShort(80.27847, "lng")).toBe("80° 17′ E");
    expect(formatCoordinateShort(-33.8688, "lat")).toBe("33° 52′ S");
    expect(formatCoordinateShort(-74.00597, "lng")).toBe("74° 00′ W");
  });
});

describe("chart style: South the first time, then the last choice", () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
  };
  it("first visit South; after choosing North and calculating, North", () => {
    const s = memory();
    expect(readChartStyle(s)).toBe("south");
    saveChartStyle(s, "north");
    expect(readChartStyle(s)).toBe("north");
    expect([...s.m.keys()]).toEqual([CHART_STYLE_KEY]);
    expect(s.m.get("chartStyle")).toBe("north");
  });
  it("unknown values, no storage or blocked storage → South, no crash", () => {
    const s = memory();
    s.setItem(CHART_STYLE_KEY, "east");
    expect(readChartStyle(s)).toBe("south");
    expect(readChartStyle(null)).toBe("south");
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(readChartStyle(blocked)).toBe("south");
    expect(() => saveChartStyle(blocked, "north")).not.toThrow();
  });

  // 0.4.7 (D-136): saved profiles added a third key, "profiles" (the form inputs only; lib/profiles.ts).
  // 0.8.2 (D-295): the calculation settings added a fourth key, "calcSettings" (lib/calc-settings.ts).
  // 0.9.7a2.2 (D-305): the Time format added a fifth, "timeFormat" (lib/time-format.ts; "12" | "24").
  it('page code stores only "theme", "chartStyle", "profiles", "calcSettings" and "timeFormat" in the browser (no sessionStorage, no cookies)', () => {
    const WEB = join(import.meta.dirname, "..");
    const files = ["app", "components", "lib"].flatMap((d) =>
      readdirSync(join(WEB, d)).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts")).map((f) => join(WEB, d, f)),
    );
    const users = files.filter((f) => /localStorage/.test(readFileSync(f, "utf8"))).map((f) => f.slice(WEB.length + 1)).sort();
    expect(users).toEqual([
      "app/birth-form.tsx" /* a comment only: it goes through browserStore() (0.5.1) */,
      "app/layout.tsx" /* a comment only */,
      "components/profiles-store.ts",
      "components/theme-store.ts",
      "lib/calc-settings.ts" /* a comment only: it is handed a store */,
      "lib/chart-style.ts",
      "lib/profiles.ts" /* a comment only: it is handed a store */,
      "lib/theme.ts",
      "lib/time-format.ts" /* its pre-paint script reads it; writes go through saveTimeFormat (a handed store) */,
    ]);
    // birth-form.tsx and the chart page (0.5.1) reach storage only through the chart-style helpers
    // (browserStore(), safe when the browser blocks storage); profiles go through profiles-store.ts.
    const form = readFileSync(join(WEB, "app/birth-form.tsx"), "utf8");
    expect([...form.matchAll(/localStorage[^\n]*/g)].map((m) => m[0])).toEqual(['localStorage "chartStyle" (FR-IN-10), then `onDone` gets the result:']);
    // 0.5.2 (D-143 item 1): the form, the chart page's toggle and its section share ONE store for the
    // style, which reads and writes through the chart-style helpers.
    expect(form).toContain("useChartStyle()");
    expect(form).toContain("setChartStyle(chartStyle)");
    expect(readFileSync(join(WEB, "app/birth-chart-section.tsx"), "utf8")).toContain("onChange={setChartStyle}");
    const store = readFileSync(join(WEB, "components/chart-style-store.ts"), "utf8");
    expect(store).toContain("readChartStyle(store)");
    expect(store).toContain("saveChartStyle(store, style)");
    // Every key written: the four constants, nothing else.
    const keys = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/setItem\(([^,]+),/g)].map((m) => m[1]!.trim()));
    expect([...new Set(keys)].sort()).toEqual(["CALC_SETTINGS_KEY", "CHART_STYLE_KEY", "PROFILES_KEY", "THEME_KEY", "TIME_FORMAT_KEY"]);
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/sessionStorage|document\.cookie|indexedDB/);
    }
  });
});

describe("the first field to fix (focus after \"See my chart\")", () => {
  const months = en.form.date.months;
  const date = (d: string, m: string, y: string) => checkDate(d, m, y, { missing: en.missing, errors: en.errors, months });
  const ok = date("14", "8", "1992");
  it("in the order of the form", () => {
    expect(firstProblem(date("", "", ""), null, { manual: false, placeChosen: false })).toEqual({ field: "day", inAdvanced: false });
    expect(firstProblem(ok, checkTime("6", "45", null, en), { manual: false, placeChosen: false })).toEqual({ field: "period", inAdvanced: false });
    expect(firstProblem(ok, checkTime("", "45", "am", en), { manual: false, placeChosen: true })).toEqual({ field: "hour", inAdvanced: false });
    expect(firstProblem(ok, null, { manual: false, placeChosen: false })).toEqual({ field: "place", inAdvanced: false });
    expect(firstProblem(ok, null, { manual: false, placeChosen: true })).toBeNull();
  });
  it("typed coordinates: the place is not needed; bad coordinates open Advanced settings", () => {
    expect(firstProblem(ok, null, { manual: true, latOk: false, lngOk: true })).toEqual({ field: "lat", inAdvanced: true });
    expect(firstProblem(ok, null, { manual: true, latOk: true, lngOk: false })).toEqual({ field: "lng", inAdvanced: true });
    expect(firstProblem(ok, null, { manual: true, latOk: true, lngOk: true })).toBeNull();
  });
  it("the messages", () => {
    expect(en.missing.place).toBe("Please choose a place from the list.");
    expect(en.missing.period).toBe("Please choose AM or PM.");
    expect(en.missing.latitude).toBe("Please enter a latitude between −90 and 90, e.g. 13.0827.");
  });
});

describe('"also known as" (D-091 item 4)', () => {
  const index = new PlaceIndex(gunzipSync(readFileSync(join(import.meta.dirname, "../../../data/places/index/places.tsv.gz"))).toString("utf8"));
  it('"bombay" → Mumbai with "also known as Bombay"; "mumbai" → no second line', () => {
    const bombay = searchPlaces(index, "bombay").results[0]!;
    expect(bombay.label).toBe("Mumbai, Maharashtra, India");
    expect(alsoKnownAsLine(bombay, en.form.place)).toBe("also known as Bombay");
    const mumbai = searchPlaces(index, "mumbai").results[0]!;
    expect(mumbai.label).toBe("Mumbai, Maharashtra, India");
    expect(alsoKnownAsLine(mumbai, en.form.place)).toBeNull();
  });
});
