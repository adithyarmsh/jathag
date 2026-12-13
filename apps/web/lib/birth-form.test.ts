// The full birth form and home layout as rendered (step 0.4.6, spec §5, D-134). Server-rendered
// markup (no browser here): what the face of the form shows and in which order, the hidden heading,
// Advanced settings (order, switched-off choices, coordinates, clock section), and the "Coming soon"
// tag on the home page. Keyboard, focus and the opening motion were checked in the browser (PR report).
import { vi } from "vitest";

// The home form uses the app router (to open /chart); these server renders have none, so a stand-in.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { HomeView as Home } from "../app/home-view";
import { AdvancedSettings, APPROX_TIME_ENABLED, type AdvancedIds } from "../app/advanced-settings";
import { BirthForm } from "../app/birth-form";
import { ErrorIcon } from "../components/icons";
import { ChartStyleChoice } from "../app/chart-style-choice";
import { clockChoiceView } from "./clock-choice";
import type { ClockPlace } from "./clock-rule";

const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/** Visible text: without the screen-reader-only parts. */
const visibleText = (html: string) => text(html.replace(/<(\w+)[^>]*class="sr-only"[^>]*>[\s\S]*?<\/\1>/g, " "));
const order = (haystack: string, needles: string[]) => needles.map((n) => haystack.indexOf(n));
/** Every <input …> tag that has all the given attributes (in any order). */
const inputs = (html: string, ...attrs: string[]) => [...html.matchAll(/<input [^>]*>/g)].map((m) => m[0]).filter((tag) => attrs.every((a) => tag.includes(a)));

/** The warning sign before every form error (D-231, step 0.7.5.1). */
const ERROR_ICON = renderToStaticMarkup(createElement(ErrorIcon));

describe("the face of the form", () => {
  const html = renderToStaticMarkup(createElement(BirthForm, { t: en }));
  const face = html.slice(0, html.indexOf('class="advanced-panel"'));

  it("no visible heading, one accessible name", () => {
    expect(face).not.toContain("Generate Your Chart");
    expect(face).not.toContain("Five questions");
    const h2 = [...html.matchAll(/<h2 id="([^"]+)" class="sr-only">([^<]+)<\/h2>/g)];
    expect(h2).toHaveLength(1);
    expect(h2[0]![2]).toBe("Your birth details");
    expect(html).toContain(`aria-labelledby="${h2[0]![1]}"`);
    expect([...html.matchAll(/<form /g)]).toHaveLength(1);
    expect(html.match(/<form [^>]*>/)![0]).toContain(`aria-labelledby="${h2[0]![1]}"`);
  });

  it("only Name, Date, Time, Place (two hints), Birth chart format, the Advanced link, Generate my chart and the privacy line, in that order", () => {
    const words = [
      "Name", "Date of birth", "Time of birth", "As written on the birth record. 12 AM = midnight · 12 PM = noon.",
      "Place of birth", "Enter the city or town where you were born.",
      "To narrow it down, add the state or country after a comma: Hyderabad, Telangana.",
      "Birth chart format", "South Indian", "North Indian", "More settings", // 0.9.7a.1, D-300
    ];
    const v = visibleText(face);
    const at = order(v, words);
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    const after = visibleText(html.slice(html.indexOf('type="submit"')));
    expect(after.indexOf("Generate my chart")).toBeGreaterThanOrEqual(0);
    expect(after.indexOf("Generate my chart")).toBeLessThan(after.indexOf(en.form.privacy));
    // Not on the face any more (D-134)
    for (const gone of ["optional", "Not sure of the exact time?", "Which clock was the time written on?", "Which chart style"]) {
      expect(v).not.toContain(gone);
    }
  });

  it("the name is not required and has no hint; AM/PM has neither pre-selected; South is selected", () => {
    const name = html.match(/<input id="[^"]*-name"[^>]*>/)![0];
    expect(name).not.toContain("required");
    expect(name).not.toContain("aria-describedby");
    expect([...html.matchAll(/role="radio" aria-checked="true"/g)]).toHaveLength(0);
    expect(inputs(html, 'type="radio"', 'value="south"', 'checked=""')).toHaveLength(1);
    expect(inputs(html, 'type="radio"', 'value="north"', 'checked=""')).toHaveLength(0);
  });

  it('"More settings" (was "Advanced settings", D-300) is a real button with aria-expanded and aria-controls, directly above "See my chart"', () => {
    const toggle = html.match(/<button id="[^"]*-adv-toggle"[^>]*>/)![0];
    expect(toggle).toContain('type="button"');
    expect(toggle).toContain('aria-expanded="false"');
    const controls = /aria-controls="([^"]+)"/.exec(toggle)![1]!;
    expect(html).toContain(`<div id="${controls}" class="advanced-panel">`); // closed: no data-open
    const between = html.slice(html.indexOf(toggle), html.indexOf('type="submit"'));
    expect(visibleText(between.replace(/<div id="[^"]*" class="advanced-panel"[\s\S]*$/, ""))).toBe("More settings");
  });
});

const IDS: AdvancedIds = {
  panel: "adv", manual: "man", lat: "lat", lng: "lng", latError: "late", lngError: "lnge",
  clockLegend: "clk", clockPrefix: "clk-opt", seconds: "sec",
};
const MUMBAI: ClockPlace = { geonameId: 1275339, countryCode: "IN", admin1Code: "16", admin2Code: "", lng: 72.88261 };
const noop = () => {};
const advanced = (over: Partial<Parameters<typeof AdvancedSettings>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(AdvancedSettings, {
      t: en.form.advanced, comingSoon: en.hero.comingSoon, ids: IDS, open: true, manualOn: false, onManual: noop,
      lat: "", lng: "", onLat: noop, onLng: noop, onCoordLeave: noop,
      clock: null, clockChoice: null, onClock: noop, secondsOn: false, onSeconds: noop, ...over,
    }),
  );

describe("Advanced settings", () => {
  it("in order: coordinates · clock (only when it applies) · seconds; the birth-time certainty block hidden (0.9.7a, D-299)", () => {
    const clock = clockChoiceView(MUMBAI, "1940-06-01", en.form.advanced.clock, en.clockNote);
    const v = text(advanced({ clock }));
    const at = order(v, ["Enter coordinates yourself", "Which clock was the time written on?", "Add seconds to the time"]);
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(text(advanced())).not.toContain("Which clock");
  });

  it("Mumbai 1940: IST (or not sure) selected, Bombay local time offered", () => {
    const clock = clockChoiceView(MUMBAI, "1940-06-01", en.form.advanced.clock, en.clockNote);
    const html = advanced({ clock });
    expect(inputs(html, 'id="clk-opt-ist"', 'name="clk-opt"', 'checked=""')).toHaveLength(1);
    expect(inputs(html, 'id="clk-opt-bombay"', 'name="clk-opt"')).toHaveLength(1);
    expect(inputs(html, 'id="clk-opt-bombay"', 'checked=""')).toHaveLength(0);
    expect(text(html)).toContain("IST (or not sure) UTC+5:30 Bombay local time UTC+4:51 · 39 minutes behind IST");
    // A picked clock is shown as selected
    expect(inputs(advanced({ clock, clockChoice: "bombay" }), 'value="bombay"', 'checked=""')).toHaveLength(1);
  });

  it("\"How sure are you of the birth time?\" is not rendered until 1.1.12 (0.9.7a, D-299, FR-IN-03): no Coming soon, nothing extra to tab through", () => {
    expect(APPROX_TIME_ENABLED).toBe(false);
    for (const html of [advanced(), advanced({ clock: clockChoiceView(MUMBAI, "1940-06-01", en.form.advanced.clock, en.clockNote) }), advanced({ manualOn: true })]) {
      const v = text(html);
      expect(v).not.toContain(en.form.advanced.certainty.legend);
      expect(v).not.toContain("Coming soon");
      expect(html).not.toContain("tag-soon");
      expect(html).not.toContain("-certainty");
      expect(html).not.toContain("radio-card-off");
      expect(html).not.toMatch(/disabled=""/); // no switched-off control left to tab past
    }
    // the words stay for 1.1.12
    expect(en.form.advanced.certainty.legend).toBe("How sure are you of the birth time?");
    expect(en.form.advanced.certainty.roughText).toBeTruthy();
    // what the form sends does not change: the certainty block was never part of the request
    expect(readFileSync(join(import.meta.dirname, "chart-request.ts"), "utf8")).not.toMatch(/certainty/);
  });

  it("coordinates ticked: latitude and longitude only, no time zone (the server works it out, 0.5.2.1); no clock section", () => {
    const clock = clockChoiceView(MUMBAI, "1940-06-01", en.form.advanced.clock, en.clockNote);
    const html = advanced({ manualOn: true, coordFormat: "dd", clock, latError: en.missing.latitude }); // DD (0.5.2: DMS is the default)
    expect(html).toContain('id="lat"');
    expect(html).toContain('id="lng"');
    expect(html).not.toContain("<select");
    expect(html).not.toMatch(/UTC|Time zone/);
    expect(text(html)).not.toContain("Which clock");
    // An error on the latitude: aria-invalid + aria-describedby to the message
    const lat = html.match(/<input id="lat"[^>]*>/)![0];
    expect(lat).toContain('aria-invalid="true"');
    expect(lat).toMatch(/aria-describedby="lat-hint late"/);
    // Since 0.7.5.1 (D-231) the red warning sign comes first, then the unchanged message.
    expect(html).toContain(`<p id="late" class="field-error mt-1">${ERROR_ICON}<span>${en.missing.latitude.replace(/</g, "")}</span></p>`);
  });

  it("the open panel is marked data-open (the card grows), a closed one is not", () => {
    expect(advanced({ open: true })).toContain('class="advanced-panel" data-open="true"');
    expect(advanced({ open: false })).toContain('<div id="adv" class="advanced-panel">');
  });
});

describe("chart style cards", () => {
  it("a radio group with South and North; the stored choice is selected", () => {
    const html = renderToStaticMarkup(createElement(ChartStyleChoice, { t: en.form.chartStyle, name: "s", value: "north", onChange: noop }));
    expect(html).toContain("<legend class=\"form-label\">Birth chart format</legend>");
    expect(inputs(html, 'value="north"', 'checked=""')).toHaveLength(1);
    expect(inputs(html, 'value="south"', 'checked=""')).toHaveLength(0);
  });
});

describe("home layout (spec §5.1)", () => {
  const html = renderToStaticMarkup(createElement(Home, { privacyNotice: true }));

  // Step 0.9.8 (D-292, spec §5.5): the three "What you'll discover" items are gone. The only "Coming soon"
  // tags left in the page's HTML are the two switched-off time choices inside the form's (closed) Advanced
  // settings, which this step does not change; none outside the form.
  it('no "Coming soon" anywhere on the home page, the form included (0.9.7a, D-299); the three items are gone', () => {
    expect(html).not.toContain("feature-item");
    expect(html).not.toContain("tag-soon");
    expect(html).not.toContain("Coming soon");
  });

  it("the split starts at 1024 px with 440 px / 48 px, and 480 px / 80 px from 1200 px", () => {
    expect(html.match(/<div class="(home-grid[^"]*)"/)![1]!.split(" ")).toContain("grid");
    const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
    const at = (q: string) => new RegExp(`@media \\(width >= ${q}\\) \\{\\s*\\.home-grid \\{([^}]*)\\}`).exec(css)![1]!;
    expect(at("64rem")).toMatch(/grid-template-columns: minmax\(0, 1fr\) 440px;\s*column-gap: 48px;/);
    expect(at("1200px")).toMatch(/grid-template-columns: minmax\(0, 1fr\) 480px;\s*column-gap: 80px;/);
    // 1024 px comes first in the file, so 1200 px wins above it
    expect(css.indexOf("@media (width >= 1200px) {\n  .home-grid")).toBeGreaterThan(css.indexOf("@media (width >= 64rem) {\n  .home-grid"));
    expect(html).toContain("Know your chart, <em");
  });
});

// Step 0.5.2.2 (D-148 item 1): closing Advanced settings switches coordinate entry off.
describe("closing Advanced settings switches coordinate entry off (D-148 item 1)", async () => {
  const { BirthFormCard } = await import("../app/birth-form");
  const { SAMPLE_BIRTH } = await import("./chart-page");
  const { EMPTY_FORM, formFromBirth, requestFromForm, toggleAdvanced } = await import("./form-values");
  const { firstProblem } = await import("./form-checks");
  const chennai = formFromBirth(SAMPLE_BIRTH, "Meera").values;
  // Chennai searched AND coordinates typed (Sydney, DMS boxes and DD boxes).
  const typed = {
    ...chennai,
    coordFormat: "dms" as const,
    dms: { lat: { d: "33", m: "52", s: "8", h: "S" as const }, lng: { d: "151", m: "12", s: "33", h: "E" as const } },
    lat: "-33.8688",
    lng: "151.2093",
  };

  it("the link: closing turns coordinate entry off; opening again leaves it off until ticked", () => {
    expect(toggleAdvanced({ open: true, manualOn: true })).toEqual({ open: false, manualOn: false });
    expect(toggleAdvanced({ open: false, manualOn: false })).toEqual({ open: true, manualOn: false });
    expect(toggleAdvanced({ open: true, manualOn: false })).toEqual({ open: false, manualOn: false });
    expect(toggleAdvanced({ open: false, manualOn: true })).toEqual({ open: true, manualOn: true }); // editing a coordinate chart, then the link
  });

  it("closed: the request uses the searched place; ticked again: the same typed coordinates come back", () => {
    const off = requestFromForm({ ...typed, manualOn: false }, null, null)!;
    expect(off).toEqual(requestFromForm({ ...chennai, manualOn: false }, null, null));
    expect(JSON.stringify(off)).toContain('"geonameId":1264527');
    expect(JSON.stringify(off)).not.toContain("manual");
    // Only the checkbox changes, so the boxes are as typed when it is ticked again.
    expect(requestFromForm({ ...typed, manualOn: true }, null, null)).toEqual({ date: "1992-08-14", time: "06:45", manual: { lat: -33.868889, lng: 151.209167 } });
    expect(requestFromForm({ ...typed, coordFormat: "dd", manualOn: true }, null, null)).toEqual({ date: "1992-08-14", time: "06:45", manual: { lat: -33.8688, lng: 151.2093 } });
  });

  it("no errors from hidden coordinate boxes while coordinate entry is off", () => {
    // Broken boxes, a chosen place, coordinate entry off: nothing to fix.
    expect(firstProblem(null, null, { manual: false, placeChosen: true })).toBeNull();
    const broken = { ...chennai, manualOn: false, dms: { lat: { d: "99", m: "", s: "", h: "N" as const }, lng: { d: "", m: "", s: "", h: "E" as const } }, lat: "x", lng: "" };
    expect(requestFromForm(broken, null, null)).not.toBeNull();
    // The form only reads the boxes behind manualOn (each coordinate message is gated on it).
    const src = readFileSync(join(import.meta.dirname, "../app/birth-form.tsx"), "utf8");
    expect(src).toContain("const latMessage = manualOn && ");
    expect(src).toContain("const lngMessage = manualOn && ");
    expect(src).toContain('if (!manualOn || coordFormat !== "dms" || !shown[axis]) return undefined;');
  });

  it("the form: the Advanced settings link goes through that rule; the place search is enabled once it is off", () => {
    const src = readFileSync(join(import.meta.dirname, "../app/birth-form.tsx"), "utf8");
    expect(src).toContain("onClick={pressAdvanced}");
    expect(src).toContain("const next = toggleAdvanced({ open: advancedOpen, manualOn });");
    expect(src).toContain("disabled={manualOn}");
    const home = renderToStaticMarkup(createElement(BirthFormCard, { t: en, start: { values: chennai, repeatedTime: null }, editing: null, onDone: () => {} }));
    expect(home).toMatch(/class="advanced-panel">/); // closed
    const placeBox = inputs(home, 'value="Chennai, Tamil Nadu, India"');
    expect(placeBox).toHaveLength(1);
    expect(placeBox[0]).not.toMatch(/\sdisabled=""/);
  });

  it("editing a chart made from coordinates opens with Advanced settings open and coordinate entry on", () => {
    const start = formFromBirth({ ...SAMPLE_BIRTH, where: { kind: "manual", manual: { lat: "-33.8688", lng: "151.2093" } } }, "Meera");
    const html = renderToStaticMarkup(createElement(BirthFormCard, { t: en, start, editing: { id: "p-1", name: "Meera" }, onDone: () => {}, onCancel: () => {} }));
    expect(html).toMatch(/class="advanced-panel" data-open="true"/);
    expect(inputs(html, 'id="', '-manual"', 'type="checkbox"', 'checked=""')).toHaveLength(1);
    expect(html).toMatch(/<input[^>]*value="-33.8688"/);
    expect(EMPTY_FORM.manualOn).toBe(false);
  });
});
