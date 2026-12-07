// Step 0.6.3.4 (D-213, spec §6.1, §11, FR-UI-17): "Edit details" opens the Saved profiles "New chart"
// pop-up (title "Edit details", the form filled with the profile, "Update chart" updating the same
// profile; ✕, Esc and an outside click close it; typed changes kept in page memory; opened straight away on
// arrival from Saved profiles' "Edit"), and only the three birth-form pop-ups dim the page.
// The pop-ups were also opened and closed in the browser (PR report).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import type { FormDraft } from "../app/birth-form";
import { EditDetailsButton, NewChartButton } from "../app/profiles/new-chart";
import { SAMPLE_BIRTH } from "./chart-page";
import { draftKeeper } from "./form-draft";
import { formFromBirth } from "./form-values";
import { saveCalculated, type Profile } from "./profiles";

const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const css = source("app/globals.css");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const start = formFromBirth(SAMPLE_BIRTH, "Meera");
const editing = { id: "p-1", name: "Meera" };
const render = (startOpen: boolean, draft = draftKeeper<FormDraft>()) =>
  renderToStaticMarkup(createElement(EditDetailsButton, { t: en, start, editing, draft, startOpen, onDone: () => {} }));

describe("Edit details as a pop-up", () => {
  it("closed: one quiet button that opens a dialog; no form in the page", () => {
    const html = render(false);
    expect(html).toMatch(/^<button type="button" aria-haspopup="dialog" class="btn btn-quiet">Edit details<\/button>$/);
    expect(html).not.toContain("<form");
  });

  it("open on arrival from Saved profiles' Edit: the house-card frame, titled Edit details, filled with the profile, Update chart", () => {
    const html = render(true);
    expect(html).toMatch(/role="dialog" aria-modal="true"[^>]*class="house-card guide-card new-chart-card card-dim"[^>]*data-edit-details=""/);
    expect(html).toMatch(/<h1 id="[^"]+" class="type-h1 guide-card-title">Edit details<\/h1>/);
    expect(text(html)).toContain(en.chartPage.edit.text);
    expect(html).toMatch(/<input id="[^"]*-name"[^>]*value="Meera"/);
    expect(html).toContain('value="Chennai, Tamil Nadu, India"');
    expect(text(html)).toContain("Update chart");
    expect(text(html)).not.toContain("Generate my chart");
    expect(html).toMatch(/aria-label="Close"/); // ✕
  });

  it("typed changes come back on reopening (kept in page memory only, per profile)", () => {
    const keeper = draftKeeper<FormDraft>();
    keeper.set({ values: { ...start.values, name: "Meera K" }, advancedOpen: false, styleChoice: null, placeText: start.values.place?.label ?? "" });
    expect(render(true, keeper)).toMatch(/<input id="[^"]*-name"[^>]*value="Meera K"/);
    const page = source("app/chart-page.tsx");
    expect(page).toContain("const [editDrafts] = useState(() => new Map<string, DraftKeeper<FormDraft>>());");
    expect(page).toContain("draft={editDraft(shown.id)}");
    expect(page).not.toMatch(/localStorage|sessionStorage/);
    // a successful update clears it and closes the pop-up
    expect(source("app/profiles/new-chart.tsx")).toMatch(/onDone=\{\(done\) => \{\s*draft\.clear\(\);\s*popup\.close\(\);\s*onDone\(done\);/);
  });

  it("Update chart saves the SAME profile id", () => {
    const p: Profile = { id: "p-1", name: "Meera", createdAt: "2026-12-01T00:00:00Z", lastUsedAt: "2026-12-01T00:00:00Z", birth: SAMPLE_BIRTH };
    const other: Profile = { ...p, id: "p-2", name: "Ravi", birth: { ...SAMPLE_BIRTH, date: "1990-01-01" } };
    const moved = { ...SAMPLE_BIRTH, time: { ...SAMPLE_BIRTH.time, hour: "7", minute: "15" } };
    const { profiles, id } = saveCalculated([p, other], { birth: moved, name: "Meera", editingId: "p-1", now: "2026-12-07T00:00:00Z", newId: () => "new", defaultName: "My chart" });
    expect(id).toBe("p-1");
    expect(profiles.filter((x) => x.id === "p-1")).toHaveLength(1);
    expect(profiles.find((x) => x.id === "p-1")!.birth.time).toMatchObject({ hour: "7", minute: "15" });
    expect(profiles.some((x) => x.id === "new")).toBe(false);
  });

  it("✕, Esc and an outside click close it; focus moves in and returns to the button", () => {
    const pop = source("app/profiles/new-chart.tsx");
    expect(pop).toMatch(/aria-label=\{closeLabel\} onClick=\{onClose\}/);
    expect(pop).not.toContain("closeOnOutside");
    const frame = source("app/card-frame.tsx");
    expect(frame).toMatch(/e\.key === "Escape"/);
    expect(frame).toMatch(/onPointerDown=\{\(e\) => \(e\.preventDefault\(\), active && closeOnOutside && onRequestClose\(\)\)\}/);
    expect(frame).toContain("card.focus({ preventScroll: true });");
    expect(pop).toContain("requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));");
  });

  it("no longer in place under the bar; arriving with &edit opens the pop-up", () => {
    const page = source("app/chart-page.tsx");
    expect(page).not.toContain("edit-panel");
    expect(page).not.toContain("<BirthFormCard");
    expect(css).not.toContain(".edit-panel");
    expect(page).toContain('setEditOnArrival(source.kind === "profile" && source.edit ? picked.id : null);');
    expect(page).toContain("startOpen={editOnArrival === shown.id}");
  });
});

describe("pop-ups for typing dim the page; detail cards do not (FR-UI-17)", () => {
  it("the three birth-form pop-ups pass `dim` (New chart, Make your own chart = the same button, Edit details)", () => {
    const pop = source("app/profiles/new-chart.tsx");
    expect(pop.match(/<CardFrame[\s\S]*?>/g)).toHaveLength(1); // one shared pop-up
    expect(pop).toMatch(/<CardFrame[\s\S]*?\n\s+dim\n/);
    const newChart = renderToStaticMarkup(createElement(NewChartButton, { t: en }));
    expect(newChart).not.toContain("card-scrim"); // closed: nothing
  });

  it("house, period, Sade Sati, transit and guide cards never dim", () => {
    const cards = readdirSync(join(WEB, "app")).filter((f) => f.endsWith(".tsx") && source(`app/${f}`).includes("<CardFrame"));
    expect(cards.sort()).toEqual(["card-host.tsx", "guide-card.tsx", "house-card.tsx", "period-card.tsx", "sade-sati-card.tsx", "transit-card.tsx"].filter((f) => cards.includes(f)).sort());
    for (const f of cards) expect(source(`app/${f}`)).not.toMatch(/<CardFrame[^>]*\bdim\b/);
    const frame = source("app/card-frame.tsx");
    expect(frame).toContain("dim = false,");
    expect(frame).toContain('className={dim ? "house-card-backdrop card-scrim" : "house-card-backdrop"}');
    expect(frame).toContain("className={dim ? `${className} card-dim` : className}");
  });

  it("from 1024 px only the dimmed pop-ups float in the middle (24 px clear, 16 px corners, full border); nothing else moves (D-214)", () => {
    const float = /@media \(min-width: 1024px\) \{\n  \.house-card\.card-dim \{([^}]*)\}\n\}/.exec(css);
    expect(float).not.toBeNull();
    const rule = float![1]!;
    for (const part of ["top: 24px !important;", "bottom: 24px;", "height: fit-content;", "max-height: calc(100dvh - 48px);", "margin-block: auto;", "border-bottom: 1px solid var(--line);", "border-radius: 16px;"]) expect(rule).toContain(part);
    // exactly two .card-dim rules: the shadow (all widths) and this one, inside the 1024 px query
    expect(css.match(/^\s*\.house-card\.card-dim \{/gm)).toHaveLength(2);
    expect(css).toMatch(/\n\.house-card\.card-dim \{\n  box-shadow: var\(--popup-shadow\);\n\}/);
    expect(css.split("margin-block: auto;").length - 1).toBe(1);
    // the detail cards keep the bottom sheet: the base house card stays on the bottom edge
    expect(css).toMatch(/\n\.house-card \{[^}]*bottom: 0;[^}]*border-bottom: 0;[^}]*border-radius: 20px 20px 0 0;/);
    // only the shared birth-form pop-up passes `dim` (checked above), so only it gets .card-dim
    expect(source("app/card-frame.tsx")).toContain("className={dim ? `${className} card-dim` : className}");
    // drawn at the top of <body>, so no parent layer (the sticky details bar, z-index 30) holds it under the header
    expect(source("app/profiles/new-chart.tsx")).toContain("return typeof document === \"undefined\" ? frame : createPortal(frame, document.body);");
  });

  it("scrim and shadow values per theme, above the sticky header (z-index 60 > 40), fading with the pop-up", () => {
    expect(css).toContain("--popup-scrim: rgba(35,31,26,0.20);");
    expect(css).toContain("--popup-shadow: 0 -12px 32px rgba(35,31,26,0.16), 0 20px 48px rgba(35,31,26,0.22);");
    const dark = "--popup-scrim: rgba(5,7,14,0.30);";
    expect(css.split(dark)).toHaveLength(3); // both dark blocks
    expect(css.split("--popup-shadow: 0 -12px 32px rgba(0,0,0,0.45), 0 20px 48px rgba(0,0,0,0.55), inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent);")).toHaveLength(3);
    expect(css).toMatch(/\n\.card-scrim \{\n  background: var\(--popup-scrim\);\n\}/);
    expect(css).toMatch(/\n\.house-card\.card-dim \{\n  box-shadow: var\(--popup-shadow\);\n\}/);
    expect(css).toMatch(/\n\.house-card-backdrop \{[^}]*z-index: 60;/);
    expect(source("components/site-header.tsx")).toContain('className="site-header sticky top-0 z-40');
    const frame = source("app/card-frame.tsx");
    expect(frame).toMatch(/scrim\.style\.transition = reducedMotion\(\) \? "none"/); // instant with reduced motion
  });
});
