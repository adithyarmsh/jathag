// Step 0.8.2 (D-294, D-295, FR-SET-02, FR-SET-03, design spec §12, §12.1): the calculation settings store,
// the Settings page, the chart request, the chart memory, the "not the default" words on the chart page
// and the image, and the share link's dasha-year key. The PDF's lines and page counts are in
// lib/pdf/not-default.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { NotDefaultNotice } from "../app/not-default-notice";
import { PlanetTable } from "../app/planet-table";
import { SettingsPage } from "../app/settings/settings-page";
import {
  allDefault,
  CALC_SETTINGS_KEY,
  DASHA_YEARS,
  DEFAULT_CALC_SETTINGS,
  nonDefaultDashaYear,
  readCalcSettings,
  resetCalcSettings,
  saveCalcSettings,
} from "./calc-settings";
import { pageSettingsLine, settingsLine } from "./chart-format";
import { chartImageModel, chartImageOps } from "./chart-image";
import { forgetChart, keepChart, recallChart } from "./chart-memory";
import { chartSourceFromUrl, requestFromBirth, resultFits, SAMPLE_BIRTH, wantedDashaYear } from "./chart-page";
import { CHART_STYLE_KEY } from "./chart-style";
import type { Messages } from "./i18n";
import { PROFILES_KEY } from "./profiles";
import { decodeShareHash, encodeShareCode, shareLink, SHARE_PREFIX } from "./share-link";
import { THEME_KEY } from "./theme";

const t = en as unknown as Messages;
const WEB = join(import.meta.dirname, "..");
const ASOF = "2026-11-30T12:00:00Z";
const PLACE = { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" };
const sample = (dashaYear?: "360" | "365.2422"): ChartResponse =>
  calculateChartResponse({ date: "1992-08-14", time: "06:45", place: PLACE, ...(dashaYear ? { settings: { dashaYear } } : {}) }, { asOf: ASOF });

/** A stand-in localStorage. */
function memoryStore(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}
const blocked = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("the calculation settings store (one versioned entry, D-295)", () => {
  it("defaults when nothing, blocked storage or bad data", () => {
    expect(readCalcSettings(null)).toEqual(DEFAULT_CALC_SETTINGS);
    expect(readCalcSettings(memoryStore())).toEqual({ dashaYear: "365.25" });
    expect(readCalcSettings(blocked)).toEqual(DEFAULT_CALC_SETTINGS);
    expect(() => saveCalcSettings(blocked, { dashaYear: "360" })).not.toThrow();
    for (const bad of ["{", "null", "[]", '"360"', '{"dashaYear":"360"}', '{"version":2,"dashaYear":"360"}', '{"version":1,"dashaYear":"361"}', '{"version":1,"dashaYear":360}', '{"version":1}'])
      expect(readCalcSettings(memoryStore({ [CALC_SETTINGS_KEY]: bad })), bad).toEqual(DEFAULT_CALC_SETTINGS);
  });

  it('saved at once as {"version":1,"dashaYear":…} under "calcSettings", and read back', () => {
    const s = memoryStore();
    for (const y of DASHA_YEARS) {
      saveCalcSettings(s, { dashaYear: y });
      expect(s.map.get("calcSettings")).toBe(`{"version":1,"dashaYear":"${y}"}`);
      expect(readCalcSettings(s)).toEqual({ dashaYear: y });
    }
  });

  it("reset puts the dasha year back and never touches the theme, the chart format or saved charts", () => {
    const others = { [THEME_KEY]: "dark", [CHART_STYLE_KEY]: "north", [PROFILES_KEY]: '{"version":1,"profiles":[]}' };
    const s = memoryStore({ ...others });
    saveCalcSettings(s, { dashaYear: "365.2422" });
    saveCalcSettings(s, resetCalcSettings());
    expect(readCalcSettings(s)).toEqual(DEFAULT_CALC_SETTINGS);
    for (const [k, v] of Object.entries(others)) expect(s.map.get(k)).toBe(v);
    // The browser side writes only the calculation entry (through setDashaYear).
    const store = readFileSync(join(WEB, "components/calc-settings-store.ts"), "utf8");
    expect(store).toMatch(/export function resetAllCalcSettings\(\) \{\s*setDashaYear\(resetCalcSettings\(\)\.dashaYear\);\s*\}/);
    expect(store).not.toMatch(/THEME_KEY|CHART_STYLE_KEY|PROFILES_KEY|setThemeChoice|setChartStyle/);
  });

  it("not the default: only 360 and 365.2422", () => {
    expect(allDefault({ dashaYear: "365.25" })).toBe(true);
    expect(allDefault({ dashaYear: "360" })).toBe(false);
    expect(nonDefaultDashaYear("365.25")).toBeNull();
    expect(nonDefaultDashaYear(undefined)).toBeNull();
    expect(nonDefaultDashaYear("361")).toBeNull();
    expect(nonDefaultDashaYear("360")).toBe("360");
    expect(nonDefaultDashaYear("365.2422")).toBe("365.2422");
  });
});

describe("the Settings page (spec §12)", () => {
  const texts = { page: en.pages.settings, s: en.settingsPage, theme: en.header.theme };
  const html = renderToStaticMarkup(createElement(SettingsPage, { t: texts }));
  const plain = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&#x27;/g, "'");

  it("heading, card 1, the advanced row, card 2, reset and the last line, in this order", () => {
    const words = [
      "Settings",
      "How Jathag looks and calculates",
      "Saved in this browser.",
      "Birth chart format",
      "The one you grew up with.",
      "South Indian",
      "North Indian",
      "Theme",
      "Light",
      "Dark",
      "Match device",
      "Show advanced options",
      "How the chart is calculated.",
      "Advanced",
      "Ayanamsa",
      "The standard in India.",
      "Lahiri (default)",
      "Rahu and Ketu",
      "Their average path.",
      "Mean node (default)",
      "Houses",
      "Each sign is one house.",
      "Whole sign (default)",
      "Dasha year",
      "How many days make one year when the dasha dates are counted.",
      "365.25 days (default)",
      "360 days",
      "365.2422 days",
      "Reset all settings",
      "Dates are always shown on the clock used at birth, so they match what your family's records say.",
    ];
    let at = 0;
    for (const w of words) {
      const i = plain.indexOf(w, at);
      expect(i, w).toBeGreaterThanOrEqual(0);
      at = i + w.length;
    }
  });

  it('no "(default)" in card 1, no "checked" words anywhere, no seconds setting', () => {
    const main = /data-settings-card="main"[\s\S]*?<\/section>/.exec(html)![0];
    expect(main).not.toContain("(default)");
    expect(plain.toLowerCase()).not.toMatch(/checked against|not checked|seconds/);
    expect(plain).not.toMatch(/True node|Raman|Krishnamurti|KP/);
  });

  it("the advanced row: one button, aria-expanded + aria-controls the advanced card, closed at first (hidden)", () => {
    const button = /<button type="button" class="settings-adv-row" aria-expanded="false" aria-controls="([^"]+)"/.exec(html);
    expect(button).not.toBeNull();
    expect(html).toMatch(new RegExp(`<section id="${button![1]!.replace(/[^\w-]/g, "\\$&")}"[^>]*hidden=""[^>]*data-settings-card="advanced"`));
    // The chevron: gold, rotates in 200 ms, instant with reduced motion; the row is at least 44 px.
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(/\n\.settings-chevron \{([^}]*)\}/.exec(css)![1]).toMatch(/color: var\(--accent\);[\s\S]*transition: transform 200ms/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.settings-chevron \{ transition: none; \}/);
    expect(/\n\.settings-adv-row \{([^}]*)\}/.exec(css)![1]).toContain("min-height: 44px");
    expect(/\n\.settings-card\[hidden\] \{([^}]*)\}/.exec(css)![1]).toContain("display: none");
  });

  it("the dasha year is a real radio group (three native radios, one name, 365.25 checked by default)", () => {
    const inputs = [...html.matchAll(/<input type="radio"[^>]*>/g)].map((m) => m[0]);
    const attr = (tag: string, k: string) => new RegExp(` ${k}="([^"]*)"`).exec(tag)?.[1];
    expect(inputs.map((i) => attr(i, "value"))).toEqual(["365.25", "360", "365.2422"]);
    expect(new Set(inputs.map((i) => attr(i, "name"))).size).toBe(1);
    expect(inputs.map((i) => attr(i, "checked") !== undefined)).toEqual([true, false, false]);
    expect(html).toMatch(/<fieldset[^>]*><legend class="sr-only">Dasha year<\/legend>/);
  });

  it("the advanced card opens by itself only when a setting is not the default; reset asks first", () => {
    const src = readFileSync(join(WEB, "app/settings/settings-page.tsx"), "utf8");
    expect(src).toContain("if (!allDefault({ dashaYear: currentDashaYear() })) setOpen(true);");
    expect(src).toMatch(/useState\(false\);\s*const \[asking/); // never remembered: each visit starts closed
    // Opened by itself on arrival: the chevron is up at once (it turns only after the visitor's own click).
    expect(src).toMatch(/onClick=\{\(\) => \{\s*setTurned\(true\);\s*setOpen/);
    expect(/\n\.settings-chevron-still \{([^}]*)\}/.exec(readFileSync(join(WEB, "app/globals.css"), "utf8"))![1]).toContain("transition: none");
    // Reset: every calculation setting to default, Card 2 closed; "Keep them" focused first; Esc keeps them.
    expect(src).toMatch(/function reset\(\) \{\s*resetAllCalcSettings\(\);\s*setOpen\(false\);/);
    expect(src).toContain("keepButton.current?.focus();");
    expect(src).toContain('e.key === "Escape"');
    expect(en.settingsPage.reset).toEqual({
      button: "Reset all settings",
      title: "Reset all settings?",
      text: "The dasha year goes back to 365.25 days. Your birth chart format, time format, theme and saved charts stay as they are.",
      keep: "Keep them",
      confirm: "Reset",
    });
  });
});

describe("the chart request (D-295)", () => {
  const MAIN_R01 =
    '{"date":"1992-08-14","time":"06:45","place":{"geonameId":1264527,"lat":13.08784,"lng":80.27847,"timeZone":"Asia/Kolkata","countryCode":"IN","admin1Code":"25","admin2Code":"603"}}';

  it("with the default the body is byte-identical to before 0.8.2; otherwise settings.dashaYear comes last", () => {
    expect(JSON.stringify(requestFromBirth(SAMPLE_BIRTH, t))).toBe(MAIN_R01);
    expect(JSON.stringify(requestFromBirth(SAMPLE_BIRTH, t, "365.25"))).toBe(MAIN_R01);
    expect(JSON.stringify(requestFromBirth(SAMPLE_BIRTH, t, "360"))).toBe(MAIN_R01.slice(0, -1) + ',"settings":{"dashaYear":"360"}}');
    expect(JSON.stringify(requestFromBirth(SAMPLE_BIRTH, t, "365.2422"))).toBe(MAIN_R01.slice(0, -1) + ',"settings":{"dashaYear":"365.2422"}}');
    const old = { ...SAMPLE_BIRTH, where: { kind: "manual" as const, manual: { lat: "13.0878", lng: "80.2785", utcOffsetSeconds: 19800 } } };
    expect(JSON.stringify(requestFromBirth(old, t, "360"))).toBe('{"date":"1992-08-14","time":"06:45","manual":{"lat":13.0878,"lng":80.2785,"utcOffsetSeconds":19800},"settings":{"dashaYear":"360"}}');
  });

  it("the form and the chart page pass the setting; the home page's sample never does", () => {
    expect(readFileSync(join(WEB, "app/birth-form.tsx"), "utf8")).toContain("requestFromForm(values, clockView, repeatedTime, currentDashaYear())");
    expect(readFileSync(join(WEB, "app/chart-page.tsx"), "utf8")).toContain("requestFromBirth(birth, t, dashaYear)");
    const home = readFileSync(join(WEB, "lib/server/home-sample.ts"), "utf8");
    expect(home).toContain("requestFromBirth(SAMPLE_BIRTH, t)");
    expect(home).not.toMatch(/dashaYear|calc-settings/);
  });

  it("a different year moves the dasha dates (the calculator uses it)", () => {
    const a = sample();
    const b = sample("360");
    expect(a.settings.dashaYear).toBe("365.25");
    expect(b.settings.dashaYear).toBe("360");
    expect(JSON.stringify(a.dashas)).not.toBe(JSON.stringify(b.dashas));
  });
});

describe("a result kept in memory belongs to one setting", () => {
  it("own charts want this browser's setting, received ones the link's", () => {
    expect(wantedDashaYear({ kind: "sample" }, "360")).toBe("360");
    expect(wantedDashaYear({ kind: "profile", id: "a", edit: false }, "365.2422")).toBe("365.2422");
    const plain = chartSourceFromUrl("", "#" + SHARE_PREFIX + encodeShareCode(SAMPLE_BIRTH)!);
    const with360 = chartSourceFromUrl("", "#" + SHARE_PREFIX + encodeShareCode(SAMPLE_BIRTH, null, "360")!);
    expect(wantedDashaYear(plain, "360")).toBe("365.25");
    expect(wantedDashaYear(with360, "365.25")).toBe("360");
  });

  it("the tab's memory and the form's hand-off are used only for the same year; else calculated again", () => {
    forgetChart();
    const r = sample();
    keepChart("sample", SAMPLE_BIRTH, r, 1000);
    expect(resultFits(recallChart("sample", SAMPLE_BIRTH, 2000), "365.25")).toBe(r);
    expect(resultFits(recallChart("sample", SAMPLE_BIRTH, 2000), "360")).toBeNull();
    expect(resultFits(sample("360"), "360")?.settings.dashaYear).toBe("360");
    expect(resultFits(null, "360")).toBeNull();
    const page = readFileSync(join(WEB, "app/chart-page.tsx"), "utf8");
    expect(page).toContain("resultFits(picked.result, year) ?? resultFits(recallChart(");
    // The setting changed while the page is open (or kept alive): calculated again.
    expect(page).toMatch(/if \(ready\.settings\.dashaYear !== want\) void calculate\(shown\.birth, want\);/);
  });
});

describe("not the default on the chart page and the image (spec §12.1)", () => {
  const def = sample();
  const y360 = sample("360");
  const notice = (dashaYear: string, shared: boolean) => renderToStaticMarkup(createElement(NotDefaultNotice, { dashaYear, shared, t: en.chartPage.notDefault }));
  const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");

  it("the notice at the top: own chart with the link on its own line, a received chart without it", () => {
    const own = notice("360", false);
    expect(text(own)).toBe("Not the default: dasha dates use a 360-day year (default: 365.25 days), not checked against reference charts.Change it in Settings ›");
    expect(own).toMatch(/<p><strong>Not the default:<\/strong> dasha[^<]*<\/p><p><a class="not-default-link" href="\/settings">Change it in Settings ›<\/a><\/p>/);
    expect(own).toMatch(/<svg aria-hidden="true"[^>]*width="16" height="16"/);
    const shared = notice("365.2422", true);
    expect(text(shared)).toBe("Not the default: the sender's settings use a 365.2422-day dasha year (default: 365.25 days), not checked against reference charts.");
    expect(shared).not.toContain("href");
    expect(notice("365.25", false)).toBe("");
    expect(notice("365.25", true)).toBe("");
  });

  it("the settings line under the planet table", () => {
    expect(pageSettingsLine(def.settings, t.chart)).toBe(settingsLine(def.settings, t.chart));
    expect(pageSettingsLine(y360.settings, t.chart)).toBe("Settings: Lahiri ayanamsa · mean node · whole-sign houses · Dasha year 360 days (not the default; not checked against reference charts)");
    const table = (r: ChartResponse) => renderToStaticMarkup(createElement(PlanetTable, { result: r, t, labelledBy: "x" }));
    expect(table(def)).not.toContain("Dasha year");
    expect(table(def)).toContain("<p data-settings-line=\"\">Settings: Lahiri ayanamsa · mean node · whole-sign houses</p>");
    expect(table(sample("365.2422"))).toContain("· Dasha year 365.2422 days (not the default; not checked against reference charts)</p>");
  });

  it("the image's bottom line; with the default exactly as before", () => {
    const owner = { kind: "sample" } as const;
    const bottom = (r: ChartResponse) => chartImageModel({ result: r, birth: SAMPLE_BIRTH, owner, second: "d9", style: "south", t }).bottom;
    expect(bottom(def)).toBe("jathag.com · Sidereal · Lahiri · Whole-sign houses");
    expect(bottom(y360)).toBe("jathag.com · Sidereal · Lahiri · Whole-sign houses · Dasha year 360 days (not the default)");
    // The drawing steps differ only in that line (same charts: only the dashas move).
    const ops = (r: ChartResponse) => chartImageOps(chartImageModel({ result: r, birth: SAMPLE_BIRTH, owner, second: "d9", style: "south", t }), () => 100);
    const a = ops(def);
    const b = ops(y360);
    expect(b.length).toBe(a.length);
    const diff = a.map((o, i) => [o, b[i]!]).filter(([x, y]) => JSON.stringify(x) !== JSON.stringify(y));
    expect(diff.map(([x]) => (x as { tag?: string }).tag)).toEqual(["bottom"]);
  });

  it("the notice sits under the details bar, above the charts; the words contrast-check in both themes", () => {
    const page = readFileSync(join(WEB, "app/chart-page.tsx"), "utf8");
    expect(page).toMatch(/<NotDefaultNotice dashaYear=\{ready\.settings\.dashaYear\} shared=\{shown\.source\.kind === "shared"\} t=\{p\.notDefault\} \/>\s*\{\/\* Keyed by the calculation moment[^]*?<BirthChartSection/);
  });
});

describe("share links: the dasha year only when not the default (D-285, D-295)", () => {
  // Made by the live code (main, 0.8.7a) before 0.8.2: no "y" key.
  const LIVE = [
    "v1.eyJkIjoiMTk5Mi0wOC0xNCIsInQiOiIwNjo0NSIsInAiOlsiQ2hlbm5haSwgVGFtaWwgTmFkdSwgSW5kaWEiLDEyNjQ1MjcsMTMuMDg3ODQsODAuMjc4NDcsIkFzaWEvS29sa2F0YSIsIklOIiwiMjUiLCI2MDMiXSwibiI6Ik1lZXJhIn0",
    "v1.eyJkIjoiMTk5Mi0wOC0xNCIsInQiOiIwNjo0NSIsInAiOlsiQ2hlbm5haSwgVGFtaWwgTmFkdSwgSW5kaWEiLDEyNjQ1MjcsMTMuMDg3ODQsODAuMjc4NDcsIkFzaWEvS29sa2F0YSIsIklOIiwiMjUiLCI2MDMiXSwiYyI6IndhciIsInIiOiJsIn0",
    "v1.eyJkIjoiMTk5Mi0wOC0xNCIsInQiOiIwNjo0NSIsIm0iOlsxMy4wODc4LDgwLjI3ODVdLCJuciI6IkNoZW5uYWksIFRhbWlsIE5hZHUsIEluZGlhIiwibiI6IuCuleCuvuCusOCvjeCupOCvjeCupOCuv-CuleCvh-Cur-CuqeCvjSJ9",
  ];

  it("links already sent still open, carry no dasha year and are calculated with 365.25 days", () => {
    for (const code of LIVE) {
      const c = decodeShareHash("#" + code);
      expect(c, code).not.toBeNull();
      expect(c!.dashaYear).toBeUndefined();
      const source = chartSourceFromUrl("", "#" + code);
      expect(wantedDashaYear(source, "360")).toBe("365.25");
      expect(requestFromBirth(c!.birth, t, wantedDashaYear(source, "360"))).not.toHaveProperty("settings");
      // The same chart (and name) made again today gives the very same link.
      expect(encodeShareCode(c!.birth, c!.name || null, "365.25")).toBe(code.slice(SHARE_PREFIX.length));
    }
  });

  it('the new key "y" round-trips for 360 and 365.2422; "365.25" is never written', () => {
    for (const y of ["360", "365.2422"] as const) {
      const link = shareLink(SAMPLE_BIRTH, "Meera", "https://www.jathag.com", y)!;
      const c = decodeShareHash(link.slice(link.indexOf("#")))!;
      expect(c.dashaYear).toBe(y);
      expect(c.name).toBe("Meera");
      expect(JSON.parse(atob(link.split(SHARE_PREFIX)[1]!.replace(/-/g, "+").replace(/_/g, "/")))).toMatchObject({ y });
    }
    expect(encodeShareCode(SAMPLE_BIRTH, null, "365.25")).toBe(encodeShareCode(SAMPLE_BIRTH, null));
    expect(atob(encodeShareCode(SAMPLE_BIRTH, null, "365.25")!.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain('"y"');
  });

  it("any other value makes the link unreadable", () => {
    const code = (extra: Record<string, unknown>) => {
      const base = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encodeShareCode(SAMPLE_BIRTH)!.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0))));
      const bytes = new TextEncoder().encode(JSON.stringify({ ...base, ...extra }));
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      return "#v1." + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    };
    expect(decodeShareHash(code({ y: "360" }))?.dashaYear).toBe("360");
    for (const y of ["365.25", "361", "", 360, 365.2422, null, ["360"], { d: 360 }]) expect(decodeShareHash(code({ y })), JSON.stringify(y)).toBeNull();
    expect(chartSourceFromUrl("", code({ y: "365.25" }))).toEqual({ kind: "broken" });
  });

  it("the share pop-up passes the chart's own year", () => {
    expect(readFileSync(join(WEB, "app/download-button.tsx"), "utf8")).toContain("dashaYear={result.settings.dashaYear}");
  });
});

describe("contrast in both themes (WCAG 2.2 AA): the \"(default)\" text, the radio cards, the notice", async () => {
  const { contrast } = await import("./contrast");
  const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
  const token = (name: string) => [...css.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`, "g"))].map((m) => m[1]!).slice(0, 2);
  // [foreground, background, minimum, where]
  const PAIRS: [string, string, number, string][] = [
    ["muted", "card", 4.5, '"(default)" and the hints on the cards'],
    ["muted", "accent-soft", 4.5, '"(default)" on the selected radio card'],
    ["ink", "accent-soft", 4.5, "the selected radio card, the notice text"],
    ["accent-text", "accent-soft", 4.5, 'the notice\'s "Change it in Settings ›"'],
    ["accent", "card", 3, "the advanced row's chevron, the radio card's selected edge"],
    ["accent", "accent-soft", 3, "the notice's info icon"],
    ["muted", "raised", 4.5, "the reset box's text"],
    ["ink", "raised", 4.5, "the reset box's title"],
  ];
  it.each(PAIRS.flatMap(([fg, bg, min, use]) => [0, 1].map((i) => [`${["light", "dark"][i]}: ${fg} on ${bg} (${use})`, fg, bg, min, i] as const)))("%s", (_n, fg, bg, min, i) => {
    expect(contrast(token(fg)[i]!, token(bg)[i]!)).toBeGreaterThanOrEqual(min);
  });
});
