// Step 0.6.3.4 (D-213, spec §6.1, §11, FR-UI-17): "Edit details" opens the Saved profiles "New chart"
// pop-up (title "Edit details", the form filled with the profile, "Update chart" updating the same
// profile; ✕, Esc and an outside click close it; typed changes kept in page memory; opened straight away on
// arrival from Saved profiles' "Edit"), and only the three birth-form pop-ups dim the page.
// The pop-ups were also opened and closed in the browser (PR report).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// the open edit form opens the chart through the router after "Update chart"
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import en from "../messages/en.json";
import type { FormDraft } from "../app/birth-form";
import { CardFrame } from "../app/card-frame";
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
    expect(html).toMatch(/role="dialog" aria-modal="true"[^>]*class="house-card guide-card new-chart-card card-float card-dim"[^>]*data-edit-details=""/);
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
    const pop = source("app/profiles/new-chart.tsx");
    // a successful submit clears the kept details, closes the pop-up and only then opens the chart (D-216 fix)
    expect(pop.match(/onFinish=\{\(done, go\) => \{\s*draft\.clear\(\);\s*popup\.closeThen\(\(\) => go\(done\)\);\s*\}\}/g)).toHaveLength(2);
    expect(pop.match(/onDone=\{\(done\) => onFinish\(done, onDone \?\? openChart\)\}/g)).toHaveLength(2);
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
    expect(page).toContain("startOpen={editOnArrival === shown.id && phone === onPhone}"); // only the copy on screen (0.9.7b.2)
  });
});

describe("every pop-up dims the page, once; only the birth-form pop-ups float (FR-UI-17, D-213, D-214, D-216)", () => {
  const frame = (layer: number) =>
    renderToStaticMarkup(
      createElement(CardFrame, { className: "house-card", labelledBy: "t", top: 0, closing: false, source: () => null, layer, onRequestClose: () => {}, onClosed: () => {} } as unknown as ComponentProps<typeof CardFrame>, "x"),
    );

  it("every CardFrame card carries the pop-up shadow, and the bottom card of a stack draws the ONE scrim", () => {
    expect(frame(0)).toMatch(/^<div class="house-card-backdrop card-scrim" aria-hidden="true"/);
    expect(frame(0)).toMatch(/role="dialog"[^>]*class="house-card card-dim"/);
    // a card stacked on top (e.g. a house card from a period card): shadow yes, a second scrim no
    expect(frame(1)).toMatch(/^<div class="house-card-backdrop" aria-hidden="true"/);
    expect(frame(1)).toMatch(/role="dialog"[^>]*class="house-card card-dim"/);
    expect(frame(2)).not.toContain("card-scrim");
    const code = source("app/card-frame.tsx");
    expect(code).not.toMatch(/\bdim\??:/); // no opt-in any more: every card dims
    expect(code).toContain("const scrim = layer === 0 ? backdropRef.current : null;");
  });

  it("all detail cards go through the one frame and the card host (house, period, Sade Sati, transit, guide), drawn into <body>", () => {
    const cards = readdirSync(join(WEB, "app")).filter((f) => f.endsWith(".tsx") && source(`app/${f}`).includes("<CardFrame"));
    for (const f of ["house-card.tsx", "period-card.tsx", "sade-sati-card.tsx", "transit-card.tsx", "guide-card.tsx"]) expect(cards).toContain(f);
    const host = source("app/card-host.tsx");
    expect(host).toContain("return createPortal(children, document.body);"); // above the sticky header and details bar
    expect(host).toContain("layer: i,"); // its place in the stack: 0 = the bottom card, the one with the scrim
  });

  it("the birth-form pop-up: one shared frame with card-float, drawn into <body>", () => {
    const pop = source("app/profiles/new-chart.tsx");
    expect(pop.match(/<CardFrame[\s\S]*?>/g)).toHaveLength(1);
    expect(pop).toContain('className="house-card guide-card new-chart-card card-float"');
    expect(pop).toContain('return typeof document === "undefined" ? frame : createPortal(frame, document.body);');
    expect(renderToStaticMarkup(createElement(NewChartButton, { t: en }))).not.toContain("card-scrim"); // closed: nothing
    expect(render(true)).toMatch(/class="house-card guide-card new-chart-card card-float card-dim"/);
  });

  it("from 1024 px only .card-float floats in the middle (24 px clear, 16 px corners, full border); detail cards stay on the bottom edge (D-214, D-216)", () => {
    const float = /@media \(min-width: 1024px\) \{\n  \.house-card\.card-float \{([^}]*)\}\n\}/.exec(css);
    expect(float).not.toBeNull();
    const rule = float![1]!;
    for (const part of ["top: 24px !important;", "bottom: 24px;", "height: fit-content;", "max-height: calc(100dvh - 48px);", "margin-block: auto;", "border-bottom: 1px solid var(--line);", "border-radius: 16px;"]) expect(rule).toContain(part);
    // .card-dim (every card) only sets the shadow; nothing else positions a card
    expect(css.match(/^\s*\.house-card\.card-dim \{/gm)).toHaveLength(1);
    expect(css).toMatch(/\n\.house-card\.card-dim \{\n  box-shadow: var\(--popup-shadow\);\n\}/);
    expect(css.match(/\.card-float/g)).toHaveLength(2); // the rule and the comment above it
    expect(css.split("margin-block: auto;").length - 1).toBe(1);
    expect(css).toMatch(/\n\.house-card \{[^}]*bottom: 0;[^}]*border-bottom: 0;[^}]*border-radius: 20px 20px 0 0;/);
    for (const f of ["house-card.tsx", "period-card.tsx", "sade-sati-card.tsx", "transit-card.tsx", "guide-card.tsx", "card-host.tsx"]) expect(source(`app/${f}`)).not.toContain("card-float");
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

describe("Saved profiles' Edit opens the pop-up there (D-216)", () => {
  const list = source("app/profiles/profile-list.tsx");
  const pop = source("app/profiles/new-chart.tsx");

  it("a button that opens the Edit details pop-up for that profile on /profiles: no link, nothing calculated while it is open", () => {
    expect(list).not.toContain('profileHref("edit"');
    expect(list).toContain("{edit(c)}");
    expect(list).toMatch(/<EditDetailsButton\s+t=\{messages\}\s+start=\{formFromBirth\(profile\.birth/);
    expect(list).toContain("editing={{ id: profile.id, name: profile.name }}");
    expect(list).not.toMatch(/onDone=/); // the default: the chart opens only after Update chart
    // the form only calculates on submit ("Update chart"); the page asks for nothing while the pop-up is open
    expect(list).not.toMatch(/fetch\(|\/api\/chart/);
  });

  it("Update chart saves the SAME profile id, then opens its chart with that result (the home form's hand-off)", () => {
    expect(pop).toMatch(/function EditForm[\s\S]*const openChart = useOpenChart\(\);[\s\S]*editing=\{editing\}[\s\S]*onFinish\(done, onDone \?\? openChart\)/);
    // the chart opens once the pop-up has finished closing (the pop-up is drawn into <body>; the app keeps the
    // page it left alive, hidden, so a pop-up still closing there would stay on screen)
    expect(pop).toMatch(/closed: \(\) => \{\s*setState\(null\);\s*const then = after\.current;\s*after\.current = null;\s*then\?\.\(\);/);
    // saveFromForm keeps the edited id (checked with saveCalculated above); the hand-off opens /chart?profile=<id>
    expect(source("app/birth-form.tsx")).toMatch(/leaveHandoff\(\{ id: done\.id, name: done\.name, birth: done\.birth, result: done\.result \}\);\s*router\.push\(chartHref\(done\.id\)\);/);
  });

  it("closing saves nothing and stays on /profiles; typed changes kept per profile in page memory; focus back on that Edit", () => {
    expect(list).toContain("const [drafts] = useState(() => new Map<string, DraftKeeper<FormDraft>>());");
    expect(list).not.toMatch(/localStorage|sessionStorage/);
    expect(pop).toContain("requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));");
    // only "Update chart" (the form's submit) saves; ✕ / Esc / outside click only close (popup.close)
    expect(pop).toMatch(/onClose=\{popup\.close\}/);
  });

  it("old /chart?profile=<id>&edit links still open the pop-up over the chart", () => {
    expect(source("app/chart-page.tsx")).toContain('setEditOnArrival(source.kind === "profile" && source.edit ? picked.id : null);');
  });
});
