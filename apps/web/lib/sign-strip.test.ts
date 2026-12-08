// Step 0.6.3.2 (spec §6.8, D-186 Q5, D-191, FR-TR-03): "The next 10 years" sign strip. R01 (the made-up
// sample chart) at a fixed calculation moment (2 Dec 2026, 12:00 UTC), as the approved boards. Behaviour
// that needs a real browser (hover, focus moving, the card growing and ✕ giving focus back) was checked in
// the preview (PR report); the wiring is checked here from the rendered markup and the source.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { SignStrip } from "../app/sign-strip";
import { TransitList } from "../app/transit-list";
import { listContext } from "./list-context";
import { nameFits, signStripView, stayText, stripEnd, stripKeyTarget, visibleYears, YEAR_GAP_PX } from "./sign-strip";
import { signChangeLines } from "./transit-view";

const WEB = join(import.meta.dirname, "..");
const R01_REQUEST =
  '{"date":"1992-08-14","time":"06:45","place":{"geonameId":1264527,"lat":13.08784,"lng":80.27847,"timeZone":"Asia/Kolkata","countryCode":"IN","admin1Code":"25","admin2Code":"603"}}';
const ctx = listContext(calculateChartResponse(JSON.parse(R01_REQUEST), { asOf: "2026-12-02T12:00:00Z" }), en);
const view = signStripView(ctx);
const strip = (k: "Sa" | "Ju" | "nodes") => view.strips.find((s) => s.key === k)!;
const day = (ms: number | null) => (ms === null ? null : ctx.date(new Date(ms).toISOString()));
/** "Ari~23 Feb 2028" for a shaded block, "Pis" for a plain one, "Gem~end" when shaded to its end. */
const shape = (k: "Sa" | "Ju" | "nodes") =>
  strip(k).blocks.map((b) => (b.shadeEndMs === null ? b.short : `${b.short}~${b.shadeEndMs === b.endMs ? "end" : day(b.shadeEndMs)}`));
const plain = (s: string) => s.replace(/ /g, " ");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

describe("test 1: the blocks for the sample chart on 2 Dec 2026", () => {
  it("the strip runs from the calculation moment to 10 calendar years later, never earlier", () => {
    expect(new Date(view.startMs).toISOString()).toBe("2026-12-02T12:00:00.000Z");
    expect(new Date(view.endMs).toISOString()).toBe("2036-12-02T12:00:00.000Z");
    expect(stripEnd(Date.parse("2028-02-29T00:00:00Z"))).toBe(Date.parse("2038-03-01T00:00:00Z"));
    for (const s of view.strips) {
      expect(s.blocks[0]!.startMs).toBe(view.startMs);
      expect(s.blocks.at(-1)!.endMs).toBe(view.endMs);
    }
  });

  it("Saturn: Pis | Ari (shaded to 23 Feb 2028) | Tau (shaded to 17 Apr 2030) | Gem | Can | Leo", () => {
    expect(shape("Sa")).toEqual(["Pis", "Ari~23 Feb 2028", "Tau~17 Apr 2030", "Gem", "Can", "Leo"]);
  });

  it("Jupiter: Leo … Cap each shaded to its 'enters for good', Aqu | Pis | Ari | Tau plain, Gem shaded to the end", () => {
    expect(shape("Ju")).toEqual([
      "Leo~26 Jun 2027",
      "Vir~24 Jul 2028",
      "Lib~25 Aug 2029",
      "Sco~23 Sep 2030",
      "Sag~15 Oct 2031",
      "Cap~23 Oct 2032",
      "Aqu",
      "Pis",
      "Ari",
      "Tau",
      "Gem~end",
    ]);
  });

  it("Rahu / Ketu: one block per change, named by Rahu's sign, never shaded", () => {
    expect(shape("nodes")).toEqual(["Aqu", "Cap", "Sag", "Sco", "Lib", "Vir", "Leo", "Can"]);
  });

  it("blocks follow each other without gaps; place and width proportional to the dates", () => {
    const span = view.endMs - view.startMs;
    for (const s of view.strips) {
      s.blocks.forEach((b, i) => {
        expect(b.left).toBeCloseTo((b.startMs - view.startMs) / span, 12);
        expect(b.width).toBeCloseTo((b.endMs - b.startMs) / span, 12);
        if (i > 0) expect(b.startMs).toBe(s.blocks[i - 1]!.endMs);
      });
      expect(s.blocks.reduce((n, b) => n + b.width, 0)).toBeCloseTo(1, 12);
    }
    // Saturn enters Aries on 3 Jun 2027: 183.5 days into the 3,653 days of the strip
    expect(strip("Sa").blocks[1]!.left).toBeCloseTo((Date.parse("2027-06-03T00:00:00Z") - view.startMs) / span, 2);
    // a shaded block's stripes end on its "enters for good": Aries 3 Jun 2027 → 23 Feb 2028 of 3 Jun 2027 → 8 Aug 2029
    const ari = strip("Sa").blocks[1]!;
    expect(ari.shade).toBeCloseTo((ari.shadeEndMs! - ari.startMs) / (ari.endMs - ari.startMs), 12);
    expect(strip("Ju").blocks.at(-1)!.shade).toBe(1);
  });

  it("built from the same merged lines as the old list (one shared logic): each block's dates = its line", () => {
    for (const s of view.strips) {
      const lines = signChangeLines(ctx, s.key);
      expect(s.blocks.map((b) => b.detail.dates)).toEqual(lines.map((l) => l.text));
      expect(s.lines).toEqual(lines.map((l) => l.text));
    }
    const src = readFileSync(join(WEB, "lib/sign-strip.ts"), "utf8");
    expect(src).toContain('import { signChangeLines, type SignChangeChoice, type SignLine } from "./transit-view";');
    expect(src).not.toMatch(/"moves-back" && cur/); // the merging is not copied here
  });

  it("opens on Saturn's next sign (its second block)", () => {
    expect(view.initial).toBe("Sa-1");
    const html = renderToStaticMarkup(createElement(SignStrip, { ctx }));
    expect(html).toMatch(/data-block="Sa-1"[^>]*aria-pressed="true"/);
    expect([...html.matchAll(/aria-pressed="true"/g)]).toHaveLength(1);
    expect(html).toContain('data-detail="Sa-1"');
  });
});

describe("test 2: the detail box", () => {
  it("Saturn in Aries: your 9th house, the merged dates, 3rd from the Moon sign, about 2 years 2 months", () => {
    const d = strip("Sa").blocks[1]!.detail;
    expect(d.title).toBe("Saturn in Aries · your 9th house");
    expect(plain(d.dates)).toBe("Aries: enters 3 Jun 2027 · moves back 20 Oct 2027 · enters for good 23 Feb 2028");
    expect(d.moon).toBe("3rd from your Moon sign · about 2 years 2 months there");
    expect(d.card).toBeNull();
    expect(strip("Sa").blocks[1]!.label).toBe("Saturn in Aries, your 9th house: enters 3 Jun 2027, moves back 20 Oct 2027, enters for good 23 Feb 2028");
  });

  it("today's sign has 'Open <Planet>'s card →' (the stay counted from the real first entry, before today)", () => {
    const pis = strip("Sa").blocks[0]!;
    expect(pis.current).toBe(true);
    expect(pis.detail.title).toBe("Saturn in Pisces · your 8th house");
    expect(pis.detail.moon).toBe("2nd from your Moon sign · about 2 years 2 months there"); // 29 Mar 2025 → 3 Jun 2027
    expect(pis.detail.card).toEqual({ label: "Open Saturn's card →", planet: "Sa" });
    expect(strip("Ju").blocks[0]!.detail.card).toEqual({ label: "Open Jupiter's card →", planet: "Ju" });
    expect(strip("nodes").blocks[0]!.detail.card).toEqual({ label: "Open Rahu's card →", planet: "Ra" });
    for (const s of view.strips) expect(s.blocks.filter((b) => b.detail.card)).toHaveLength(1);
  });

  it("a Rahu / Ketu block: both nodes, both houses, both from the Moon sign", () => {
    const cap = strip("nodes").blocks[1]!;
    expect(cap.detail.title).toBe("Rahu in Capricorn, Ketu in Cancer · your 6th and 12th houses");
    expect(plain(cap.detail.dates)).toBe("Rahu into Capricorn, Ketu into Cancer: 5 Dec 2026");
    expect(cap.detail.moon).toBe("12th and 6th from your Moon sign · about 1 year 7 months there");
    expect(cap.label).toBe("Rahu in Capricorn, Ketu in Cancer, your 6th and 12th houses: enters 5 Dec 2026");
  });

  it("a last block leaves the stay out (its end is beyond the data)", () => {
    expect(strip("Sa").blocks.at(-1)!.detail.moon).toBe("7th from your Moon sign");
    expect(strip("Ju").blocks.at(-1)!.detail.moon).toBe("5th from your Moon sign");
    expect(strip("nodes").blocks.at(-1)!.detail.moon).toBe("6th and 12th from your Moon sign");
  });

  it("stays in words: years and months, singular and plural", () => {
    const m = (n: number) => n * 30.4375 * 86_400_000;
    expect(stayText(0, m(26), ctx)).toBe("2 years 2 months");
    expect(stayText(0, m(13), ctx)).toBe("1 year 1 month");
    expect(stayText(0, m(12), ctx)).toBe("1 year");
    expect(stayText(0, m(5), ctx)).toBe("5 months");
  });

  it("the box: accent-soft, aria-live polite, and the card link as a real button", () => {
    const html = renderToStaticMarkup(createElement(SignStrip, { ctx }));
    expect(html).toMatch(/<div class="strip-detail mt-4" aria-live="polite" data-detail="Sa-1"><p class="strip-detail-title">Saturn in Aries · your 9th house<\/p>/);
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    const box = /\n\.strip-detail \{([^}]*)\}/.exec(css)![1]!;
    expect(box).toContain("border: 1px solid var(--accent);");
    expect(box).toContain("border-radius: 10px;");
    expect(box).toContain("background-color: var(--accent-soft);");
  });
});

describe("test 3: year labels never come near 'Today'", () => {
  // Track widths measured in the preview: 1280 px → 884 px, 1024 px → 725 px, 390 px → 328 px, 360 px → 298 px
  const widths: [string, number, boolean][] = [
    ["1280 px", 884, false],
    ["1024 px", 725, false],
    ["390 px", 328, true],
    ["360 px", 298, true],
  ];
  it.each(widths)("%s: none within 70 px (desktop) / 60 px (phones) of the left edge; every year on desktop, every other on phones", (_n, w, phone) => {
    const shown = visibleYears(view.years, w, phone);
    expect(shown.length).toBeGreaterThan(2);
    for (const y of shown) expect(y.at * w).toBeGreaterThanOrEqual(phone ? YEAR_GAP_PX.phone : YEAR_GAP_PX.desktop);
    expect(shown.map((y) => y.year)).not.toContain(2027); // 1 Jan 2027 is 30 days after "Today"
    const steps = shown.slice(1).map((y, i) => y.year - shown[i]!.year);
    expect(new Set(steps)).toEqual(new Set([phone ? 2 : 1]));
  });

  it("1 January of each year inside the strip, on the clock at birth", () => {
    expect(view.years.map((y) => y.year)).toEqual([2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036]);
    expect(view.years[1]!.at).toBeCloseTo((Date.parse("2028-01-01T00:00:00+05:30") - view.startMs) / (view.endMs - view.startMs), 12);
  });

  it("drawn only once measured; 'Today' always at the left edge", () => {
    const before = renderToStaticMarkup(createElement(SignStrip, { ctx }));
    expect(before).not.toContain("data-year=");
    expect(before).toContain('<span class="strip-today-label">Today</span>');
    const after = renderToStaticMarkup(createElement(SignStrip, { ctx, initialWidth: 884 }));
    expect([...after.matchAll(/data-year="(\d+)"/g)].map((m) => m[1])).toEqual(["2028", "2029", "2030", "2031", "2032", "2033", "2034", "2035", "2036"]);
  });

  it("short sign names only where they fit (measured: Inter widths at 12 px, 11 px on phones)", () => {
    expect(nameFits("Pis", 24, 12)).toBe(true); // 19.2 px of text + 4 px
    expect(nameFits("Pis", 22, 12)).toBe(false);
    // on a 298 px phone track Jupiter's Leo (359 days, 29 px) holds "Leo" at 11 px
    const leo = strip("Ju").blocks[0]!;
    expect(nameFits(leo.short, leo.width * 298, 11)).toBe(true);
    const html = renderToStaticMarkup(createElement(SignStrip, { ctx, initialWidth: 884 }));
    const names = (k: string) => [...html.matchAll(new RegExp(`data-block="${k}-\\d+"[^>]*>(?:<span class="strip-shade"[^>]*></span>)?(?:<span class="strip-block-name" aria-hidden="true">(\\w+)</span>)?</button>`, "g"))].map((m) => m[1] ?? "");
    expect(names("Sa")).toEqual(["Pis", "Ari", "Tau", "Gem", "Can", ""]); // Leo: 97 days ≈ 23 px, too narrow
    expect(names("nodes")[0]).toBe(""); // Aquarius for 3 days: no room for a name
  });
});

describe("test 4: keyboard and screen readers", () => {
  const html = renderToStaticMarkup(createElement(SignStrip, { ctx }));

  it("one Tab stop per strip (roving tabindex): the selected block in Saturn's, the first block elsewhere", () => {
    for (const k of ["Sa", "Ju", "nodes"]) {
      const stops = [...html.matchAll(new RegExp(`data-block="(${k}-\\d+)"[^>]*tabindex="0"`, "g"))].map((m) => m[1]);
      expect(stops).toEqual([k === "Sa" ? "Sa-1" : `${k}-0`]);
    }
    expect([...html.matchAll(/tabindex="0"/g)]).toHaveLength(3);
    expect([...html.matchAll(/role="group" aria-labelledby="strip-name-(Sa|Ju|nodes)"/g)].map((m) => m[1])).toEqual(["Sa", "Ju", "nodes"]);
  });

  it("← → move one block (stopping at the ends), Home / End to the ends; other keys left alone", () => {
    expect(stripKeyTarget("ArrowRight", 1, 6)).toBe(2);
    expect(stripKeyTarget("ArrowLeft", 1, 6)).toBe(0);
    expect(stripKeyTarget("ArrowLeft", 0, 6)).toBe(0);
    expect(stripKeyTarget("ArrowRight", 5, 6)).toBe(5);
    expect(stripKeyTarget("Home", 3, 6)).toBe(0);
    expect(stripKeyTarget("End", 3, 6)).toBe(5);
    expect(stripKeyTarget("Tab", 3, 6)).toBeNull();
    expect(stripKeyTarget("ArrowDown", 3, 6)).toBeNull();
    // the component moves focus to that block and selects it
    const src = readFileSync(join(WEB, "app/sign-strip.tsx"), "utf8");
    expect(src).toMatch(/const to = stripKeyTarget\(e\.key, i, blocks\.length\);\n\s*if \(to === null\) return;\n\s*e\.preventDefault\(\);\n\s*const b = blocks\[to\]!;\n\s*select\(b\);\n\s*buttons\.current\.get\(b\.id\)\?\.focus\(\);/);
  });

  it("every block is a real button named with its title and dates", () => {
    const labels = [...html.matchAll(/<button type="button" class="strip-block[^"]*" data-block="[^"]*" data-sign="[^"]*" aria-label="([^"]*)"/g)].map((m) => m[1]!.replace(/&#x27;/g, "'"));
    expect(labels).toHaveLength(6 + 11 + 8);
    expect(labels[1]).toBe("Saturn in Aries, your 9th house: enters 3 Jun 2027, moves back 20 Oct 2027, enters for good 23 Feb 2028");
  });

  it("the hidden list holds every old line of all three planets; the drawing is hidden from screen readers", () => {
    const hidden = /<div class="sr-only" data-strip-lines="">([\s\S]*?)<\/div>/.exec(html)![1]!;
    expect(hidden).toContain("<h4>All sign changes, next 10 years</h4>");
    for (const k of ["Sa", "Ju", "nodes"] as const)
      for (const l of signChangeLines(ctx, k)) expect(hidden).toContain(`<li>${l.text.replace(/'/g, "&#x27;")}</li>`);
    expect(html).toContain('<div class="strip-row strip-axis-row" aria-hidden="true">');
    expect(html).toContain('<span class="strip-today" aria-hidden="true"></span>');
    expect(html).toMatch(/<span class="strip-shade" aria-hidden="true"/);
  });

  it("the hint line: a striped swatch and the two wordings (touch / pointer)", () => {
    expect(text(html)).toContain("Shaded: still crossing back and forth. Tap a sign for its details.");
    expect(text(html)).toContain("Shaded: still crossing back and forth. Hover or tap a sign for its details.");
    expect(html).toContain('<span class="strip-swatch" aria-hidden="true"></span><span class="chart-hint-tap">');
  });

  it("nothing stored, never in the address", () => {
    const src = readFileSync(join(WEB, "app/sign-strip.tsx"), "utf8");
    expect(src).not.toMatch(/localStorage|browserStore|sessionStorage|history\.|location\.|useRouter|searchParams/);
  });
});

describe("test 5: 'Open <Planet>'s card →' opens the transit card from the card host", () => {
  it("rendered only on today's sign; opens the planet's transit card, growing from the link, focus back to it", () => {
    const pis = renderToStaticMarkup(createElement(SignStrip, { ctx })); // Aries selected: no link
    expect(pis).not.toContain("data-card-link");
    const src = readFileSync(join(WEB, "app/sign-strip.tsx"), "utf8");
    expect(src).toMatch(/host\?\.openTransit\(\{ planet: shown\.detail\.card!\.planet, source: \(\) => rectOf\(el\), focusBack: \(\) => el \}\)/);
    expect(src).toContain('className="house-card-link text-left"');
  });
});

describe("the Transits section (D-191 S2 A)", () => {
  it("the strip sits after the table and 'Next sign changes', full width; the opener and switch are gone", () => {
    const html = renderToStaticMarkup(createElement(TransitList, { ctx }));
    expect(html.indexOf("Next sign changes")).toBeLessThan(html.indexOf("The next 10 years"));
    expect(html).toContain('<section class="card-outer strip-card" aria-labelledby="strip-title" data-strip="">');
    // the old "All sign changes" opener is gone; since 0.7.5.1 phones get their own closed openers (spec §6.13)
    expect(html).not.toContain("opener-button");
    expect([...html.matchAll(/class="phone-opener sm:hidden"/g)]).toHaveLength(2);
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(/\n\.strip-card \{([^}]*)\}/.exec(css)![1]).toContain("grid-column: 1 / -1;");
    expect(en.chartPage.transits).not.toHaveProperty("choice");
    expect(en.lists.transits).not.toHaveProperty("choice");
    expect(en.lists.transits).not.toHaveProperty("signChangesIntro");
  });

  it("shading: accent stripes at 22% (light) and 30% (both dark blocks); never the danger colour", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect([...css.matchAll(/--strip-shade: (\d+)%;/g)].map((m) => m[1])).toEqual(["22", "30", "30"]);
    const strips = css.slice(css.indexOf('/* ---- "The next 10 years" sign strip'), css.indexOf("/* ---------------------------------------------------------------- saved profiles"));
    expect(strips).toContain("repeating-linear-gradient(135deg, color-mix(in srgb, var(--accent) var(--strip-shade), transparent) 0 3px, transparent 3px 7px)");
    expect(strips).not.toMatch(/danger|error|soon-/);
  });
});
