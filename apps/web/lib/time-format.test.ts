// The Time format setting (step 0.9.7a2.2, D-299 item 2, D-305 items 2–3, FR-SET-05, spec §12): the stored
// value, the pre-paint script (run for real, as theme.test.ts does), the server-drawn text written both
// ways, and every time shown in both formats: the details line, the chart centre, saved charts, the
// Panchanga sunrise, the chart image line and the PDF's "Calculated on". Chart requests, saved charts and
// share links do not change (lib/typed-entry.test.ts, 29 births).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));

import en from "../messages/en.json";
import { BirthForm } from "../app/birth-form";
import { chartDateTime, detailsLine, SAMPLE_BIRTH } from "./chart-page";
import { chartImageModel } from "./chart-image";
import { panchangaView } from "./panchanga-view";
import { calculatedOnParts } from "./pdf/report";
import { profileCardView } from "./profiles-view";
import { sampleResult } from "./pdf/test-env";
import {
  DEFAULT_TIME_FORMAT, formatTime, readTimeFormat, saveTimeFormat, TIME_FORMAT_KEY, TIME_FORMAT_SCRIPT, timeFormatFromStorage,
} from "./time-format";

const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");

describe("the stored value", () => {
  it('"timeFormat": "24" is 24-hour; nothing, "12" or anything else is 12-hour (the default)', () => {
    expect(TIME_FORMAT_KEY).toBe("timeFormat");
    expect(DEFAULT_TIME_FORMAT).toBe("12");
    expect([timeFormatFromStorage("24"), timeFormatFromStorage("12"), timeFormatFromStorage(null), timeFormatFromStorage("x")]).toEqual(["24", "12", "12", "12"]);
  });
  it("blocked storage: 12-hour, and saving never throws", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(readTimeFormat(blocked)).toBe("12");
    expect(() => saveTimeFormat(blocked, "24")).not.toThrow();
    const kept = new Map<string, string>();
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    saveTimeFormat(store, "24");
    expect(readTimeFormat(store)).toBe("24");
  });
});

describe("no 12-hour flash (D-305 item 3)", () => {
  /** Runs the real head script against a stand-in for localStorage and <html>. */
  function run(stored: string | null | "blocked") {
    const dataset: Record<string, string> = { timeFormat: "stale" };
    const localStorage = { getItem: () => { if (stored === "blocked") throw new Error("blocked"); return stored; } };
    new Function("localStorage", "document", TIME_FORMAT_SCRIPT)(localStorage, { documentElement: { dataset } });
    return dataset.timeFormat;
  }
  it('marks <html data-time-format="24"> before the page paints; otherwise no mark', () => {
    expect(run("24")).toBe("24");
    expect(run("12")).toBeUndefined();
    expect(run(null)).toBeUndefined();
    expect(run("blocked")).toBeUndefined();
  });
  it("runs in <head> with the theme script", () => {
    expect(source("app/layout.tsx")).toContain("__html: THEME_SCRIPT + TIME_FORMAT_SCRIPT + EARLY_SCRIPT");
  });
  it("the server-drawn time text (the home form's hint, AM | PM) is written both ways; CSS shows the matching one", () => {
    const css = source("app/globals.css");
    expect(css).toMatch(/html\[data-time-format="24"\] \.tf-12,\s*html:not\(\[data-time-format="24"\]\) \.tf-24 \{\s*display: none;/);
    const html = renderToStaticMarkup(createElement(BirthForm, { t: en }));
    expect(html).toContain(`<span class="tf-12">${en.form.time.hint}</span>`);
    expect(html).toContain(`<span class="tf-24">As written on the birth record. 00:00 = midnight · 12:00 = noon.</span>`);
    // The server draws 12-hour (the AM | PM buttons, hidden by .tf-12 under 24-hour until the page runs).
    expect(html).toMatch(/role="radiogroup" aria-label="AM or PM"[^>]*class="toggle tf-12 /);
  });
});

describe("a display preference (spec §12)", () => {
  it("Reset keeps it; no Not-the-default notice; not in share links", () => {
    expect(source("components/calc-settings-store.ts")).not.toMatch(/timeFormat|TIME_FORMAT/);
    expect(source("lib/calc-settings.ts")).not.toMatch(/timeFormat|TIME_FORMAT/);
    expect(source("app/not-default-notice.tsx")).not.toMatch(/timeFormat|TIME_FORMAT/);
    expect(source("lib/share-link.ts")).not.toMatch(/timeFormat|TIME_FORMAT|time-format/);
  });
});

describe("every time shown follows the setting", () => {
  it("formatTime: 12-hour as before, 24-hour zero-padded", () => {
    const w = en.form.time;
    expect([formatTime("06:45", "12", w), formatTime("06:45", "24", w)]).toEqual(["6:45 AM", "06:45"]);
    expect([formatTime("00:00", "12", w), formatTime("00:00", "24", w)]).toEqual(["12:00 AM", "00:00"]);
    expect([formatTime("12:30", "12", w), formatTime("12:30", "24", w)]).toEqual(["12:30 PM", "12:30"]);
    expect([formatTime("23:59:07", "12", w), formatTime("23:59:07", "24", w)]).toEqual(["11:59:07 PM", "23:59:07"]);
  });
  it('the details line: "06:45" alone in 24-hour (spec §12); the chart centre too', () => {
    expect(detailsLine(SAMPLE_BIRTH, en)).toBe("14 Aug 1992 · 6:45 AM · Chennai, Tamil Nadu, India");
    expect(detailsLine(SAMPLE_BIRTH, en, "24")).toBe("14 Aug 1992 · 06:45 · Chennai, Tamil Nadu, India");
    expect(chartDateTime(SAMPLE_BIRTH, en, "24")).toBe("14 Aug 1992, 06:45");
    expect(chartDateTime(SAMPLE_BIRTH, en)).toBe("14 Aug 1992, 6:45 AM");
  });
  it("saved charts", () => {
    const p = { id: "a", name: "A", createdAt: "", lastUsedAt: "", birth: { ...SAMPLE_BIRTH, time: { hour: "11", minute: "5", period: "pm" as const, second: "9" } } };
    expect(profileCardView(p, en).when).toBe("14 Aug 1992 · 11:05:09 PM");
    expect(profileCardView(p, en, "24").when).toBe("14 Aug 1992 · 23:05:09");
  });
  it("the Panchanga sunrise", () => {
    const sunrise = (f: "12" | "24") => {
      const v = panchangaView(sampleResult, en, SAMPLE_BIRTH.date, f);
      return v.kind === "missing" ? "" : JSON.stringify(v);
    };
    expect(sunrise("12")).toMatch(/sunrise: 5:5\d AM on 14 Aug 1992/);
    expect(sunrise("24")).toMatch(/sunrise: 05:5\d on 14 Aug 1992/);
    expect(sunrise("24")).not.toMatch(/ AM| PM/);
  });
  it("the chart image line (and with it the PDF cover's)", () => {
    const m = (f?: "12" | "24") => chartImageModel({ result: sampleResult, birth: SAMPLE_BIRTH, owner: { kind: "sample" }, second: "d9", style: "south", t: en, timeFormat: f }).details;
    expect(m()).toContain("6:45 AM");
    expect(m("24")).toContain("· 06:45 ·");
  });
  it('the PDF\'s "Calculated on"', () => {
    const at = { utcMs: Date.parse("2026-11-30T17:05:00Z"), offsetMinutes: 330 };
    expect(calculatedOnParts(at, en).time).toBe("10:35 PM");
    expect(calculatedOnParts({ ...at, format: "24" }, en).time).toBe("22:35");
    expect(calculatedOnParts({ ...at, utcMs: Date.parse("2026-11-30T18:30:00Z"), format: "24" }, en)).toMatchObject({ date: "1 Dec 2026", time: "00:00" });
  });
  it("the pages pass the setting to each of them", () => {
    expect(source("app/chart-page.tsx")).toContain("chartDateTime(shown.birth, t, timeFormat)");
    expect([...source("app/chart-page.tsx").matchAll(/detailsLine\(shown\.birth, t, timeFormat\)/g)]).toHaveLength(3); // bar, sample title block, phone date line (0.9.7b.2)
    expect(source("app/panchanga-section.tsx")).toContain("panchangaView(ctx.result, ctx.t, birthDate, useTimeFormat())");
    expect(source("app/profiles/profile-list.tsx")).toContain("profileCardView(p, messages, timeFormat)");
    const dl = source("app/download-button.tsx");
    expect([...dl.matchAll(/chartImageModel\(\{ result, birth, owner, second, style, t, timeFormat \}\)/g)]).toHaveLength(2);
    expect(dl).toContain("({ result, birth, owner, second, style, t, choices, timeFormat })");
    // No time is formatted on the old 12-hour-only path any more, outside the formatter itself.
    for (const f of ["lib/chart-page.ts", "lib/panchanga-view.ts", "lib/profiles-view.ts", "lib/pdf/report.ts"]) expect(source(f), f).not.toContain("to12hText");
  });
});
