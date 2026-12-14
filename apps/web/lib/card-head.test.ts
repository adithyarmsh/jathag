// Step 0.6.3.3.1 (D-197, D-198, design spec §5.3, §7.4, §9, §11; FR-UI-16, FR-HOME-03): the fixed top
// rows of the four detail cards (house, period, Sade Sati, transit), the status chips, the house card's
// area title, the pop-up forms that close on an outside click and keep what was typed in the page's memory
// only, and the new wording. Server-rendered markup (no browser here); the sticky row while scrolling, the
// line under it and the pop-ups' reopening were checked in the browser (PR report).
import { vi } from "vitest";

// The pop-up form uses the app router (to open /chart); these server renders have none, so a stand-in.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import tokens from "../../../docs/design/tokens.json";
import { BirthFormCard, NEW_FORM_START, type FormDraft } from "../app/birth-form";
import { HouseCard } from "../app/house-card";
import { PeriodCard } from "../app/period-card";
import { SadeSatiCard } from "../app/sade-sati-card";
import { TransitCard } from "../app/transit-card";
import { contrast } from "./contrast";
import { draftKeeper } from "./form-draft";
import { EMPTY_FORM } from "./form-values";
import { houseCardView } from "./house-card";
import { LIFE_AREA_ORDER, listContext } from "./list-context";
import { antarStatus, periodCardView } from "./period-view";
import { sadeSatiCardView } from "./sade-sati-view";
import { transitCardView } from "./transit-card";

const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = source("app/globals.css");
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const R01_REQUEST =
  '{"date":"1992-08-14","time":"06:45","place":{"geonameId":1264527,"lat":13.08784,"lng":80.27847,"timeZone":"Asia/Kolkata","countryCode":"IN","admin1Code":"25","admin2Code":"603"}}';
const r01 = (asOf: string) => listContext(calculateChartResponse(JSON.parse(R01_REQUEST), { asOf }), en);
const ctx = r01("2026-12-02T12:00:00Z");

const frame = { t: en, top: 64, closing: false, layer: 0, active: true, source: () => null, onRequestClose: () => {}, onClosed: () => {} };

/** The card's fixed row: the first child of its scrolling part. */
function headOf(html: string) {
  const m = /<div class="house-card-scroll card-head-scroll relative"><div class="house-card-top card-head" data-card-head="">([\s\S]*?)<\/div><div class="house-card-body">/.exec(html);
  expect(m, "the fixed row is the first child of the card's scrolling part").not.toBeNull();
  return m![1]!;
}
const dialogLabel = (html: string) => /<div role="dialog" aria-modal="true" aria-label="([^"]*)"/.exec(html)?.[1]?.replace(/&amp;/g, "&");

describe("the fixed top row (test 1): sticky inside the card's own scroll area, near-solid, a line once scrolled", () => {
  it("CSS: sticky at the top, card colour (96% + blur, solid without), the line only with data-scrolled", () => {
    const rule = /\n\.house-card-top\.card-head \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain("position: sticky;");
    expect(rule).toContain("top: 0;");
    expect(rule).toContain("background-color: var(--card);");
    expect(rule).toContain("border-bottom: 1px solid transparent;");
    expect(css).toMatch(/\.house-card-top\.card-head \{\n    background-color: color-mix\(in srgb, var\(--card\) 96%, transparent\);/);
    expect(css).toMatch(/\.house-card-top\.card-head\[data-scrolled\] \{\n  border-bottom-color: var\(--line\);\n\}/);
    // the scroll area itself has no padding (the row reaches its edges); focus never lands under the row
    expect(/\n\.house-card-scroll\.card-head-scroll \{([^}]*)\}/.exec(css)![1]).toContain("scroll-padding-top: calc(var(--card-head-h, 72px) + 8px);");
  });

  it("the frame sets data-scrolled from the scroll position and keeps elements scrolled to just under the row", () => {
    const f = source("app/card-frame.tsx");
    expect(f).toContain('row.toggleAttribute("data-scrolled", scroller.scrollTop > 2);');
    expect(f).toContain("onScroll={onScroll}");
    expect(f).toContain('const head = scroller.querySelector<HTMLElement>(":scope > .card-head");');
    expect(f).toContain("y - gap - (head?.offsetHeight ?? 0)");
  });

  it("period card: h1 Fraunces 24 + NOW chip + ✕ in the row, no eyebrow, full dialog name", () => {
    const html = renderToStaticMarkup(createElement(PeriodCard, { ...frame, view: periodCardView(ctx, [2])!, focus: null, onPeriod: () => {}, onHouse: () => {} }));
    const head = headOf(html);
    expect(head).toMatch(/^<h1 id="[^"]+" class="card-head-title">Jupiter Mahadasha<\/h1><span class="status-chip" data-status-chip="">Now<\/span><button type="button" class="icon-button house-card-close" aria-label="Close">/);
    expect(dialogLabel(html)).toBe("Jupiter Mahadasha, now");
    expect(html).not.toMatch(/house-card-eyebrow|type-label/);
    expect(text(html)).not.toMatch(/long-term|medium-term|short-term/i);
    expect([...html.matchAll(/<h1 /g)]).toHaveLength(1);
  });

  it("Antardasha card: the row, then the 'in the Jupiter Mahadasha' line first under it", () => {
    const html = renderToStaticMarkup(createElement(PeriodCard, { ...frame, view: periodCardView(ctx, [2, 8])!, focus: null, onPeriod: () => {}, onHouse: () => {}, onMaha: () => {} }));
    expect(headOf(html)).toMatch(/^<h1 id="[^"]+" class="card-head-title">Rahu Antardasha<\/h1><span class="status-chip" data-status-chip="">Now<\/span>/);
    expect(dialogLabel(html)).toBe("Rahu Antardasha, now");
    expect(html).toMatch(/<div class="house-card-body"><p class="text-\[15px\] leading-6 text-muted" data-in-maha=""><button[^>]*>in the Jupiter Mahadasha /);
    expect(text(html)).not.toMatch(/long-term|medium-term|short-term/i);
  });

  it("Sade Sati card: title + chip + ✕, no eyebrow", () => {
    const html = renderToStaticMarkup(createElement(SadeSatiCard, { ...frame, view: sadeSatiCardView(ctx, 1)!, onHouse: () => {}, onPeriod: () => {} }));
    expect(headOf(html)).toMatch(/^<h1 id="[^"]+" class="card-head-title">Sade Sati 2020 – 2028<\/h1><span class="status-chip" data-status-chip="">Now<\/span><button type="button" class="icon-button house-card-close"/);
    expect(dialogLabel(html)).toBe("Sade Sati 2020 – 2028, now");
    expect(html).not.toMatch(/house-card-eyebrow|type-label|Sade Sati · /);
  });

  it("transit card: title + ✕ only (no chip), the first line 'On <date>' (muted), no eyebrow", () => {
    const html = renderToStaticMarkup(createElement(TransitCard, { ...frame, view: transitCardView(ctx, "Sa") }));
    expect(headOf(html)).toMatch(/^<h1 id="[^"]+" class="card-head-title">Saturn in Pisces<\/h1><button type="button" class="icon-button house-card-close"/);
    expect(html).not.toContain("status-chip");
    expect(html).toMatch(/<div class="house-card-body"><p class="text-\[14px\] leading-\[22px\] text-muted tabular-nums" data-on-date="">On 2 Dec 2026<\/p>/);
    expect(html).toMatch(/aria-labelledby="[^"]+"/); // named by its h1, "Saturn in Pisces"
    expect(html).not.toMatch(/house-card-eyebrow|type-label|Today&#x27;s sky/);
  });

  it("the CSS for the title (Fraunces 24) and the chip (12 px 600 capitals since 0.9.7b.1, accent-soft, 1 px accent, accent-text)", () => {
    const title = /\n\.card-head-title \{([^}]*)\}/.exec(css)![1]!;
    expect(title).toContain("font-family: var(--font-display);");
    expect(title).toContain("font-size: 24px;");
    const chip = /\n\.status-chip \{([^}]*)\}/.exec(css)![1]!;
    for (const d of ["font-size: 12px;", "font-weight: 600;", "text-transform: uppercase;", "background-color: var(--accent-soft);", "border: 1px solid var(--accent);", "color: var(--accent-text);"]) {
      expect(chip).toContain(d);
    }
    expect(css).not.toContain("house-card-eyebrow-accent");
    expect(css).not.toContain(".period-card-eyebrow");
  });

  it.each(["light", "dark"] as const)("%s: the chip's text is AA (≥ 4.5:1) on its fill", (theme) => {
    const colour = (n: string) => tokens.color.tokens.find((x) => x.name === n)!.value[theme];
    const ratio = contrast(colour("accent-text"), colour("accent-soft"));
    console.log(`status chip (${theme}): ${ratio.toFixed(2)}:1`);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});

describe("status chips: NOW / DONE / NEXT / LATER / BEFORE BIRTH / RUNNING AT BIRTH (drawn in capitals)", () => {
  it("Mahadasha cards", () => {
    expect([0, 1, 2, 3, 6].map((i) => periodCardView(ctx, [i])!.chip)).toEqual(["Done", "Done", "Now", "Next", "Later"]);
  });

  it("Antardasha cards: Before birth, Done, Now, Next (the one right after, across Mahadashas), Later", () => {
    const first = ctx.result.dashas.vimshottari.mahadashas[0]!;
    const before = first.antardashas.findIndex((a) => a.endedBeforeBirth);
    expect(before).toBeGreaterThanOrEqual(0);
    expect(periodCardView(ctx, [0, before])!.chip).toBe("Before birth");
    expect(periodCardView(ctx, [0, before])!.dialogLabel).toMatch(/ Antardasha, before birth$/);
    expect(periodCardView(ctx, [2, 0])!.chip).toBe("Done");
    expect(periodCardView(ctx, [2, 8])!.chip).toBe("Now");
    expect(periodCardView(ctx, [3, 0])!.chip).toBe("Next"); // Rahu is the last of Jupiter's: Saturn–Saturn is next
    expect(periodCardView(ctx, [3, 1])!.chip).toBe("Later");
    expect(antarStatus(ctx, [3, 0])).toBe("next");
  });

  it("Sade Sati cards: Running at birth, Now, Next, Later", () => {
    expect(sadeSatiCardView(ctx, 0)!.chip).toBe("Running at birth");
    expect(sadeSatiCardView(ctx, 1)!.chip).toBe("Now");
    expect(sadeSatiCardView(ctx, 2)!.chip).toBe("Next");
    expect(sadeSatiCardView(ctx, 3)!.chip).toBe("Later");
  });
});

describe("house cards (test 2): the dropdown + ✕ row, the area as the title", () => {
  const render = (kind: "d1" | "d9" | "d10", house: number) =>
    renderToStaticMarkup(
      createElement(HouseCard, {
        ...frame,
        view: houseCardView(kind, house, ctx),
        focusPlanet: null,
        nonce: 0,
        onSelect: () => {},
        onLord: () => {},
        onSadeSati: () => {},
        onTransit: () => {},
      }),
    );

  it.each(Array.from({ length: 12 }, (_, i) => i + 1))("D1 house %i: h1 = its area, dialog '<nth> house, <Sign>: <area>', no eyebrow, no '<nth> house · <Sign>' title", (h) => {
    const html = render("d1", h);
    const v = houseCardView("d1", h, ctx);
    const area = en.lists.lifeAreas.names[LIFE_AREA_ORDER[h - 1]!];
    expect(headOf(html)).toMatch(/^<span class="select-wrap house-select-wrap min-w-0 flex-1"><select id="[^"]+" aria-label="House" class="form-input form-select house-select">/);
    expect(headOf(html)).toContain('<button type="button" class="icon-button house-card-close" aria-label="Close">');
    expect(text(/<h1 [^>]*>([\s\S]*?)<\/h1>/.exec(html)![1]!)).toBe(area);
    expect(dialogLabel(html)).toBe(`${v.options[h - 1]!.label.split(" · ")[0]} house, ${v.signName}: ${area}`);
    expect(html).not.toMatch(/house-card-eyebrow|type-label|HOUSE ·|House · /);
    expect(text(html)).not.toContain(`house · ${v.signName}`);
  });

  it("Navamsa and the other divisional cards keep their own title under the same fixed row", () => {
    const d9 = render("d9", 5);
    expect(headOf(d9)).toContain('aria-label="Navamsa house"');
    expect(text(/<h1 [^>]*>([\s\S]*?)<\/h1>/.exec(d9)![1]!)).toBe(houseCardView("d9", 5, ctx).title);
    expect(houseCardView("d9", 5, ctx).title).toMatch(/^Navamsa 5th house · \w+$/);
    expect(d9).toMatch(/<h1 id="[^"]+" class="type-h1 house-card-title">/);
    const d10 = render("d10", 1);
    expect(headOf(d10)).toContain('aria-label="Dasamsa house"');
    expect(dialogLabel(d10)).toBe(houseCardView("d10", 1, ctx).title);
  });
});

describe("pop-ups with the birth form (test 3): outside click closes, typed details kept in the page's memory only", () => {
  it("both pop-ups (the Saved charts New chart and the sample's Make your own chart: one NewChartButton) close on an outside click", () => {
    const pop = source("app/profiles/new-chart.tsx");
    expect(pop).not.toContain("closeOnOutside");
    expect(source("app/card-frame.tsx")).toContain("closeOnOutside = true,");
    expect(source("app/chart-page.tsx")).toContain("<NewChartButton");
  });

  it("the keeper: what was set comes back; a new page (a new keeper) starts empty; a successful submit clears it", () => {
    const keeper = draftKeeper<FormDraft>();
    expect(keeper.get()).toBeNull();
    const d: FormDraft = { values: { ...EMPTY_FORM, name: "Asha", day: "14", month: "8", year: "1992" }, advancedOpen: true, styleChoice: "north", placeText: "Chen" };
    keeper.set(d);
    expect(keeper.get()).toEqual(d);
    expect(draftKeeper<FormDraft>().get()).toBeNull(); // a fresh page
    keeper.clear();
    expect(keeper.get()).toBeNull();
  });

  it("nothing is written to storage, cookies or the address while keeping it", () => {
    const touched: string[] = [];
    const nothing = function nothing() {
      return null;
    };
    const trap = (name: string) => new Proxy({}, { get: (_t, k) => (touched.push(`${name}.${String(k)}`), nothing) });
    const g = globalThis as Record<string, unknown>;
    const saved = { localStorage: g.localStorage, sessionStorage: g.sessionStorage };
    g.localStorage = trap("localStorage");
    g.sessionStorage = trap("sessionStorage");
    try {
      const keeper = draftKeeper<FormDraft>();
      keeper.set({ values: { ...EMPTY_FORM, name: "Asha" }, advancedOpen: false, styleChoice: null, placeText: "" });
      keeper.get();
      keeper.clear();
    } finally {
      g.localStorage = saved.localStorage;
      g.sessionStorage = saved.sessionStorage;
    }
    expect(touched).toEqual([]);
    for (const f of ["lib/form-draft.ts", "app/profiles/new-chart.tsx"]) {
      expect(source(f).replace(/\/\/.*$/gm, ""), f).not.toMatch(/localStorage|sessionStorage|cookie|browserStore|history\.|location|URLSearchParams|fetch\(/);
    }
  });

  it("the pop-up hands its keeper to the form and clears it on a successful submit", () => {
    const pop = source("app/profiles/new-chart.tsx");
    expect(pop).toContain("const [draft] = useState(() => draftKeeper<FormDraft>());");
    expect(pop).toContain("draft={draft.get()}");
    expect(pop).toContain("onDraft={draft.set}");
    // a successful submit clears the keeper, then the pop-up closes and only then the chart opens (0.6.3.4.A)
    expect(pop).toMatch(/onFinish=\{\(done, go\) => \{\s*draft\.clear\(\);\s*popup\.closeThen\(\(\) => go\(done\)\);/);
    expect(pop).toMatch(/onDone=\{\(done\) => onFinish\(done, onDone \?\? openChart\)\}/);
    // the form reports every change and starts from the kept details
    const form = source("app/birth-form.tsx");
    expect(form).toContain("const init = draft?.values ?? start.values;");
    expect(form).toMatch(/onDraftRef\.current\?\.\(\{\s*values: \{ name, day, month, year, hour, minute, second, period, secondsOn, place, manualOn, coordFormat, dms, lat, lng, clockChoice \},\s*advancedOpen,\s*styleChoice,\s*placeText,/);
  });

  it("reopened with kept details, the form shows them (fields, place text, Advanced settings open, chart format)", () => {
    const draft: FormDraft = {
      values: { ...EMPTY_FORM, name: "Asha", day: "14", month: "8", year: "1992", hour: "6", minute: "45", period: "am" },
      advancedOpen: true,
      styleChoice: "north",
      placeText: "Chenn",
    };
    const html = renderToStaticMarkup(createElement(BirthFormCard, { t: en, start: NEW_FORM_START, editing: null, bare: true, draft, onDone: () => {} }));
    expect(html).toMatch(/<input [^>]*value="Asha"/);
    expect(html).toMatch(/<input [^>]*value="Chenn"/);
    // The typed boxes (0.9.7a2.1): Day "14", Month "08 · Aug", Hour "06", Minute "45".
    expect(html).toMatch(/<input id="[^"]*-day"[^>]*value="14"/);
    expect(html).toMatch(/<input id="[^"]*-month"[^>]*value="08 · Aug"/);
    expect(html).toMatch(/<input id="[^"]*-hour"[^>]*value="06"/);
    expect(html).toMatch(/<input id="[^"]*-minute"[^>]*value="45"/);
    expect(html).toMatch(/<input [^>]*value="1992"/);
    expect(html).toMatch(/aria-expanded="true"/);
    expect(html).toMatch(/<input type="radio" class="sr-only" name="[^"]+" checked="" value="north"\/>/);
    // and without kept details: empty
    const fresh = renderToStaticMarkup(createElement(BirthFormCard, { t: en, start: NEW_FORM_START, editing: null, bare: true, onDone: () => {} }));
    expect(fresh).not.toContain('value="Asha"');
    expect(fresh).toMatch(/aria-expanded="false"/);
  });
});

describe("wording (test 4, spec §5.3)", () => {
  it("every new string in en.json", () => {
    expect(en.header.links.profiles).toBe("Saved charts");
    expect(en.header.links.about).toBe("About");
    expect(en.footer.links.about).toBe("About Jathag");
    expect(en.pages.profiles.title).toBe("Saved charts · Jathag");
    expect(en.pages.profiles.heading).toBe("Saved charts"); // one heading, no eyebrow since 0.8.4.2.A (D-268)
    expect(en.hero.intro).toBe("Traditional calculations, presented with [modern clarity]. Enter your birth details and get an [accurate Vedic birth chart] in seconds.");
    // since 0.9.8 (D-292) the line sits under the feature section's heading; "What you'll discover" is gone
    expect(en.home.features.intro).toBe("No complicated terminology. No dramatic predictions. Just a clear look at what your chart shows.");
    expect(en.form.place.hintAbove).toBe("Enter the city or town where you were born.");
    expect(en.form.place.hintBelow).toBe("To narrow it down, add the state or country after a comma: Hyderabad, Telangana.");
    expect(en.form.chartStyle.label).toBe("Birth chart format");
    expect(en.chartPage.chart.style.label).toBe("Birth chart format");
    expect(en.menu.subs.settings).toBe("Chart format, advanced options");
    expect(en.pages.settings.description).toBe("Chart format, theme and calculation settings for Jathag, saved in this browser."); // 0.8.2: the page is built
    expect(en.form.submit).toBe("Generate my chart");
    expect(en.form.editing.submit).toBe("Update chart");
    expect(en.form.sampleLink).toBe("Explore a sample chart");
    expect(en.form.privacy).toBe("Your privacy matters. Your birth details are used for chart calculations and aren't saved on our servers.");
  });

  it("no old visible wording left anywhere in en.json", () => {
    const all = JSON.stringify(en);
    for (const old of ["Saved profiles", "See my chart", "See a sample chart", "Chart style", "What you'll get", "Type your town or city", "Today's sky ·", "Long-term · Mahadasha", "Medium-term · Antardasha", "House · {area}"]) {
      expect(all, old).not.toContain(old);
    }
    // Back once, approved by D-309: only as the phone line of the home page's "Private by design" box.
    expect(all.split("Nothing is stored on our servers")).toHaveLength(2);
    expect(en.home.features.cards.private.phone).toBe("No account needed. Nothing is stored on our servers.");
  });

  it("'Generate my chart' one step larger (17 px), same height; not 'Update chart'", () => {
    expect(css).toMatch(/\n\.btn-main\.btn-generate \{\n  font-size: 17px;\n\}/);
    expect(/\n\.btn-main \{([^}]*)\}/.exec(css)![1]).toContain("min-height: 50px;");
    expect(source("app/birth-form.tsx")).toContain('buttonClass("primary", true, editing ? "btn-busy w-full" : "btn-busy btn-generate w-full")');
  });

  it("the home page: the line under the feature section's heading (moved there in 0.9.8, D-292)", () => {
    expect(source("app/home-features.tsx")).toMatch(/\{w\.heading\}\s*<\/h2>\s*<p className="home-features-intro">\{w\.intro\}<\/p>/);
  });
});
