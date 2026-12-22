// Share (step 0.8.7a, D-284, FR-DL-08 to FR-DL-10, design spec §13.6): the button sets by device, the
// link part, the received chart (never saved before "Save to my charts", no duplicates, the address
// becomes the saved chart's own) and the broken-link page. The share sheet itself needs a real phone
// (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/" }));
import { calculateChartResponse } from "@jathag/api";
import en from "../messages/en.json";
import { DownloadPopup } from "../app/download-button";
import { ShareLinkPart } from "../app/share-link-part";
import { chartHeading, chartOwner, chartOwnerName, chartSourceFromUrl, chartTitle, pickBirth, SAMPLE_BIRTH } from "./chart-page";
import { downloadFileName } from "./download-name";
import type { Messages } from "./i18n";
import { saveReceived, type Profile } from "./profiles";
import { browserFileShare, browserShareEnv, isActivationRefusal, isCancelledShare, shareMode } from "./share-ability";
import { encodeShareCode, shareLink } from "./share-link";

const t = en as unknown as Messages;
const s = t.chartPage.share;
const WEB = join(import.meta.dirname, "..");
const source = (f: string) => readFileSync(join(WEB, f), "utf8");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const result = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: "2026-11-30T12:00:00Z" },
);

afterEach(() => vi.unstubAllGlobals());

describe("what this device gets", () => {
  it("phone = share sheet AND a coarse pointer; anything else is a laptop", () => {
    expect(shareMode({ hasShare: true, coarsePointer: true })).toBe("phone");
    expect(shareMode({ hasShare: true, coarsePointer: false })).toBe("desktop"); // Safari / Edge on a laptop
    expect(shareMode({ hasShare: false, coarsePointer: true })).toBe("desktop"); // a touch screen without the sheet
    expect(shareMode({ hasShare: false, coarsePointer: false })).toBe("desktop");
  });
  it("reads the browser safely", () => {
    expect(browserShareEnv({ share: () => {} }, { matchMedia: () => ({ matches: true }) as MediaQueryList })).toEqual({ hasShare: true, coarsePointer: true });
    expect(browserShareEnv({}, { matchMedia: () => { throw new Error("x"); } })).toEqual({ hasShare: false, coarsePointer: false });
    expect(browserShareEnv(undefined, undefined)).toEqual({ hasShare: false, coarsePointer: false });
  });
  it("files: asked with stand-in files of each type; no canShare → no Share image / Share PDF", () => {
    const asked: string[] = [];
    expect(browserFileShare({ canShare: ({ files }) => (asked.push(files[0]!.type), files[0]!.type === "image/png") })).toEqual({ image: true, pdf: false });
    expect(asked).toEqual(["image/png", "application/pdf"]);
    expect(browserFileShare({})).toEqual({ image: false, pdf: false });
    expect(browserFileShare({ canShare: () => { throw new Error("x"); } })).toEqual({ image: false, pdf: false });
  });
  it("a closed share sheet is not an error; a refused late tap is kept for the next tap", () => {
    expect(isCancelledShare(new DOMException("x", "AbortError"))).toBe(true);
    expect(isCancelledShare(new Error("x"))).toBe(false);
    expect(isActivationRefusal(new DOMException("x", "NotAllowedError"))).toBe(true);
  });
});

const linkPart = (mode: "phone" | "desktop", name: string | null, sample = false) =>
  renderToStaticMarkup(createElement(ShareLinkPart, { birth: SAMPLE_BIRTH, sample, name, mode, dashaYear: "365.25", t }));

describe("the link part", () => {
  it("the §13.6 words", () => {
    expect(s).toMatchObject({
      linkTitle: "Link to this chart",
      linkText: "Anyone with the link can open this chart and see its birth details.",
      includeName: "Include name",
      shareLink: "Share link",
      copyLink: "Copy link",
      copied: "Copied",
      whatsApp: "WhatsApp",
      email: "Email",
      shareImage: "Share image",
      sharePdf: "Share PDF",
      tag: "Shared chart",
      save: "Save to my charts",
      saved: "Saved to your charts.",
      brokenHeading: "This link doesn't work",
      brokenText: "It may have been cut short when it was copied. Ask for the link again, or make your own chart.",
      brokenButton: "Make your own chart",
    });
    expect(t.chartPage.download.button).toBe("Share");
    expect(t.chartPage.download.heading).toBe("Share");
    expect(t.chartPage.download.note).toBe("The image and PDF are made on your device.");
  });

  it("laptops: Copy link (filled), WhatsApp and Email (quiet) in one row, with the link encoded", () => {
    const html = linkPart("desktop", "Meera");
    expect(text(html)).toBe("Link to this chart Anyone with the link can open this chart and see its birth details. Include name (Meera) Copy link WhatsApp Email");
    expect(html).toContain('class="btn btn-primary share-main"');
    const link = shareLink(SAMPLE_BIRTH, "Meera")!;
    expect(html).toContain(`href="https://wa.me/?text=${encodeURIComponent(`A birth chart on Jathag: ${link}`)}"`);
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html.replace(/&amp;/g, "&")).toContain(`href="mailto:?subject=A%20birth%20chart%20on%20Jathag&body=${encodeURIComponent(`Open it here: ${link}`)}"`);
    expect(html).not.toContain("Share link");
  });

  it("phones: one filled Share link, nothing else", () => {
    const html = linkPart("phone", "Meera");
    expect(text(html)).toContain("Include name (Meera) Share link");
    expect(html).not.toMatch(/Copy link|WhatsApp|mailto/);
  });

  it("the tick is ticked at first, and left out without a name or on the sample; the sample's link is ?sample", () => {
    expect(linkPart("desktop", "Meera")).toMatch(/<input type="checkbox"[^>]*checked=""/);
    expect(linkPart("desktop", null)).not.toContain("Include name");
    const sample = linkPart("desktop", "Meera", true);
    expect(sample).not.toContain("Include name");
    expect(sample).toContain(encodeURIComponent("https://www.jathag.com/chart?sample"));
    expect(sample).not.toContain("%23v1.");
  });

  it("Copied for 2 s; a blocked clipboard shows the link in a read-only field to copy by hand", () => {
    const code = source("app/share-link-part.tsx");
    expect(code).toContain("export const COPIED_MS = 2000;");
    expect(code).toContain("{copied ? s.copied : s.copyLink}");
    expect(code).toMatch(/catch \{\s*\/\/ Blocked[^]*setManual\(true\)/);
    expect(code).toContain("readOnly");
    // a cancelled share sheet is not an error
    expect(code).toMatch(/if \(isCancelledShare\(err\)\) return;/);
  });
});

const popup = (owner: Parameters<typeof DownloadPopup>[0]["owner"]) =>
  renderToStaticMarkup(createElement(DownloadPopup, { result, birth: SAMPLE_BIRTH, owner, t, top: 60, closing: false, buttonRef: { current: null }, onClose: () => {}, onClosed: () => {} }));

describe("the Share pop-up", () => {
  it("laptop: title Share, the note, the link part above the image part, downloads only", () => {
    const html = text(popup({ kind: "named", name: "Meera" }));
    expect(html.indexOf("Share The image and PDF are made on your device.")).toBe(0);
    expect(html.indexOf("Link to this chart")).toBeLessThan(html.indexOf("Chart image"));
    expect(html).toContain("Download image");
    expect(html).toContain("Download PDF");
    expect(html).not.toMatch(/Share image|Share PDF|Share link/);
  });

  it("phone with file sharing: Share link, Share image + Download image, Share PDF + Download PDF", () => {
    vi.stubGlobal("navigator", { share: () => Promise.resolve(), canShare: () => true });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    const html = popup({ kind: "named", name: "Meera" });
    vi.unstubAllGlobals();
    const words = text(html);
    expect(words).toContain("Share link");
    expect(words).toContain("Share image Download image");
    expect(words).toContain("Share PDF Download PDF");
    expect(html).toContain('data-share="image"');
    expect(html).toContain('data-share="pdf"');
  });

  it("phone without file sharing: no Share image / Share PDF (the downloads stay)", () => {
    vi.stubGlobal("navigator", { share: () => Promise.resolve() });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    const words = text(popup({ kind: "named", name: "Meera" }));
    vi.unstubAllGlobals();
    expect(words).toContain("Share link");
    expect(words).not.toMatch(/Share image|Share PDF/);
    expect(words).toContain("Download image");
    expect(words).toContain("Download PDF");
  });
});

describe("a received chart", () => {
  const code = `#v1.${encodeShareCode(SAMPLE_BIRTH, "Meera")!}`;
  const unnamed = `#v1.${encodeShareCode(SAMPLE_BIRTH, null)!}`;

  it("/chart#v1.… is a shared chart; a broken one is the broken-link page; sections are not links", () => {
    const src = chartSourceFromUrl("", code);
    expect(src).toMatchObject({ kind: "shared", code: code.slice(1), chart: { name: "Meera" } });
    expect(chartSourceFromUrl("?fbclid=abc", code)?.kind).toBe("shared");
    expect(chartSourceFromUrl("", code.slice(0, 20))).toEqual({ kind: "broken" });
    expect(chartSourceFromUrl("", "#v9.abc")).toEqual({ kind: "broken" });
    expect(chartSourceFromUrl("", "#transits")).toBeNull();
    expect(chartSourceFromUrl("?sample", code)).toEqual({ kind: "sample" });
  });

  it("the birth comes from the link, read from nothing else, written nowhere", () => {
    const reads: string[] = [];
    const find = { handoff: (id: string) => (reads.push(id), null), profile: (id: string) => (reads.push(id), null) };
    const picked = pickBirth(chartSourceFromUrl("", code), find)!;
    expect(picked).toMatchObject({ id: null, name: "Meera", fromStorage: false, result: null });
    expect(picked.birth).toEqual({ ...SAMPLE_BIRTH, where: { kind: "place", place: SAMPLE_BIRTH.where.kind === "place" ? SAMPLE_BIRTH.where.place : null } });
    expect(reads).toEqual([]);
    expect(pickBirth({ kind: "broken" }, find)).toBeNull();
  });

  it("names: the tag with a name; without one the title 'Shared chart' and no tag", () => {
    const named = chartOwner(chartSourceFromUrl("", code)!, "Meera", t.profiles.defaultName);
    expect(named).toEqual({ kind: "named", name: "Meera" });
    const none = chartOwner(chartSourceFromUrl("", unnamed)!, "", t.profiles.defaultName);
    expect(none).toEqual({ kind: "shared" });
    expect(chartHeading(none, t.chartPage)).toEqual({ heading: "Shared chart", barName: "Shared chart" });
    expect(chartTitle(none, t.chartPage)).toBe("Shared chart · Jathag");
    expect(chartOwnerName(none, t)).toBe("Shared chart");
    expect(downloadFileName(none, "1992-08-14", "pdf")).toBe("jathag_mychart_14081992.pdf");
    // a sent "My chart" is shown as sent
    expect(chartOwner(chartSourceFromUrl("", code)!, "My chart", t.profiles.defaultName)).toEqual({ kind: "named", name: "My chart" });
    const page = source("app/chart-page.tsx");
    expect(page).toContain('shown.source.kind === "shared" && owner?.kind === "named" && (');
  });

  it("Save to my charts replaces Edit details; nothing is saved before it is pressed", () => {
    const page = source("app/chart-page.tsx");
    // the only write of a received chart is saveShared, called only from saveReceived (the button)
    expect(page.match(/saveShared\(/g)).toHaveLength(1);
    expect(page).toMatch(/function saveReceived\(\) \{\s*if \(!shown \|\| shown\.source\.kind !== "shared"\) return;\s*const saved = saveShared\(/);
    expect(page).toContain('<Button variant="primary" onClick={saveReceived} data-save-shared="">');
    // markOpened (which writes) only for a chart read from storage
    expect(page).toContain("if (picked.fromStorage && picked.id) markOpened(picked.id);");
    // the address becomes the saved chart's own, replacing this entry (no Back step)
    expect(page).toMatch(/const href = chartHref\(saved\.id\);\s*window\.history\.replaceState\(window\.history\.state, "", href\);/);
    // the toast
    expect(page).toContain("setToast(t.chartPage.share.saved);");
  });

  it("saving: a new chart with the name as received (or the default), the identical saved one instead of a duplicate", () => {
    const now = "2026-12-10T10:00:00.000Z";
    let n = 0;
    const newId = () => `id-${++n}`;
    const first = saveReceived([], { birth: SAMPLE_BIRTH, name: "Meera", now, newId, defaultName: "My chart" });
    expect(first).toMatchObject({ id: "id-1", existed: false });
    expect(first.profiles).toHaveLength(1);
    expect(first.profiles[0]).toMatchObject({ name: "Meera", birth: SAMPLE_BIRTH });
    const again = saveReceived(first.profiles, { birth: SAMPLE_BIRTH, name: "Someone else", now: "2026-12-11T00:00:00.000Z", newId, defaultName: "My chart" });
    expect(again).toMatchObject({ id: "id-1", existed: true });
    expect(again.profiles).toHaveLength(1);
    expect(again.profiles[0]!.name).toBe("Meera"); // unchanged
    expect(again.profiles[0]!.lastUsedAt).toBe("2026-12-11T00:00:00.000Z");
    const noName = saveReceived([], { birth: SAMPLE_BIRTH, name: "", now, newId, defaultName: "My chart" });
    expect((noName.profiles[0] as Profile).name).toBe("My chart");
  });

  it("a reload keeps working: section jumps never replace a chart link in the address", () => {
    expect(source("app/contents-panel.tsx")).toContain('if (!isShareHash(window.location.hash)) window.history.replaceState(window.history.state, "", `#${id}`);');
    expect(source("app/chart-page.tsx")).toContain('window.addEventListener("hashchange", onPop);');
  });

  it("the broken-link page asks the calculator nothing and links home", () => {
    const page = source("app/chart-page.tsx");
    expect(page).toMatch(/if \(source\?\.kind === "broken"\) \{[^}]*setBroken\(true\);\s*return;/);
    expect(page).toContain('<ButtonLink href="/" className="mt-6">');
    expect(page).toContain('const waiting = status.kind === "loading" && !broken;'); // no "Calculating" card (1.0.1.c)
    expect(page).toContain("{waiting && (");
  });
});
