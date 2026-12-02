// Step 0.6.3.1 (spec §6.5, §6.7, D-187 "row alignment"): on desktop the Dasha rows and the Sade Sati rows
// have four columns, name · dates · ages · status, at the SAME positions, so every age starts on one
// straight line in both lists; phones are unchanged; no Sade Sati tag on the Dasha rows (D-187 D1 A).
// The pixel positions were measured in the browser at 1280 px (PR report); here: both lists use the one
// grid, and the grid is the four columns.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { DashaList } from "../app/dasha-list";
import { SadeSatiSection } from "../app/sade-sati-section";
import { listContext } from "./list-context";

const WEB = join(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
const R01_REQUEST =
  '{"date":"1992-08-14","time":"06:45","place":{"geonameId":1264527,"lat":13.08784,"lng":80.27847,"timeZone":"Asia/Kolkata","countryCode":"IN","admin1Code":"25","admin2Code":"603"}}';
const ctx = listContext(calculateChartResponse(JSON.parse(R01_REQUEST), { asOf: "2026-12-02T12:00:00Z" }), en);

/** The cells of each row button, in order, by class. */
function cells(html: string): string[][] {
  return [...html.matchAll(/<button type="button" class="maha-row[^"]*"[^>]*>([\s\S]*?)<\/button>/g)].map((m) =>
    [...m[1]!.matchAll(/<span class="(maha-name|maha-when tabular-nums|maha-dates|maha-ages|maha-status|maha-progress tier tier-1)"/g)].map((c) => c[1]!),
  );
}

describe("Dasha rows and Sade Sati rows: the same four columns on desktop", () => {
  const dasha = renderToStaticMarkup(createElement(DashaList, { ctx }));
  const ss = renderToStaticMarkup(createElement(SadeSatiSection, { ctx }));

  it("every row of both lists: name, then dates and ages in their own cells, then status", () => {
    const want = ["maha-name", "maha-when tabular-nums", "maha-dates", "maha-ages", "maha-status"];
    for (const row of [...cells(dasha), ...cells(ss)]) expect(row.slice(0, 5)).toEqual(want);
    expect(cells(dasha)).toHaveLength(9);
    expect(cells(ss)).toHaveLength(5);
  });

  it("desktop grid: name 18.5rem (296 px) · dates 14.375rem (230 px) · ages · status 7rem, 16 px apart", () => {
    const desk = /@media \(width >= 48rem\) \{\s*\.maha-row \{([^}]*)\}\s*\.maha-when \{([^}]*)\}/.exec(css)!;
    expect(desk[1]).toContain("grid-template-columns: 18.5rem minmax(0, 1fr) 7rem;");
    expect(desk[1]).toContain("column-gap: 16px;");
    expect(desk[2]).toContain("grid-template-columns: 14.375rem minmax(0, 1fr);");
    expect(desk[2]).toContain("column-gap: 16px;");
    // no " · " between dates and ages: they are separate cells
    expect(dasha).not.toMatch(/maha-dates">[^<]*<\/span>\s*·/);
  });

  it("phones unchanged: two lines, dates and ages 12 px", () => {
    expect(css).toMatch(/\.maha-row \{\s*display: grid;[^}]*grid-template-areas:\s*"name status"\s*"when when"\s*"progress progress";/);
    expect(css).toMatch(/@media \(width < 48rem\) \{\s*\.maha-when \{ font-size: 12px; line-height: 18px; \}/);
  });

  it("no Sade Sati tag on the Dasha rows (D-187 D1 A)", () => {
    expect(dasha).not.toMatch(/Sade Sati/);
  });

  it("the first rows' 'before birth' ages sit in the ages column", () => {
    expect(dasha).toContain('<span class="maha-ages">began before birth · to age 1</span>');
    expect(ss).toContain('<span class="maha-ages">running at birth · to age 5</span>');
  });
});
