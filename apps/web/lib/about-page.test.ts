// The About page (step 0.9.5, D-221 to D-227, design spec §14; app/about/about-page.tsx).
// 1. Every word of docs/content/about-page.md (approved, D-226/D-227) is on the page or in its four
//    full-text pop-ups, exactly once and in the file's order, and no square bracket is left.
// 2. The FAQ: 32 question buttons, one answer open at a time, an anchor per question.
// 3. The addresses (/about, /faq, /privacy, /terms, /disclaimer, /sources), their titles, which pop-up opens.
// 4. The full-text pop-up: the card frame's `fit` (only as tall as its content, D-227).
// 5. "Report an issue" (footer and phone menu, D-226): words, mailto link, copy button rules, opening rules.
// What needs a real browser (Back, Esc, focus, real heights, hover) was checked in the browser (0.9.5 PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutPage, LegalFullText } from "../app/about/about-page";
import { cardPlace } from "../app/card-frame";
import { COPIED_MS, ReportIssue } from "../components/report-issue";
import { SiteFooter } from "../components/site-footer";
import en from "../messages/en.json";
import about from "../messages/en-about.json";
import {
  faqIds,
  inlineParts,
  JUMPS,
  LEGAL_IDS,
  legalPart,
  opensPopup,
  plainText,
  questionFromHash,
  toggleQuestion,
  updatedDate,
  updatedLine,
  type AboutStart,
} from "./about";
import { nextPopupState, type PopupEvent, type PopupState } from "./info-popup";

const ROOT = join(import.meta.dirname, "../../..");
const WEB = join(import.meta.dirname, "..");
const md = readFileSync(join(ROOT, "docs/content/about-page.md"), "utf8");
/** The legal parts' own "Last updated" dates, in file order (Privacy, Terms of use, Disclaimer, Sources; D-271 item 3). */
const DATES = LEGAL_IDS.map((id) => updatedDate(id));

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

/** The approved file's page text as blocks (headings, paragraphs, list items, table cells), marks removed. */
function mdBlocks(): string[] {
  const body = md.split(/^---$/m)[1]!;
  const out: string[] = [];
  let dated = 0;
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line || /^\|\s*:?-+/.test(line)) continue;
    let text: string[];
    if (line.startsWith("|")) text = line.replace(/^\||\|$/g, "").split("|");
    else text = [line.replace(/^#{1,3} /, "").replace(/^- /, "")];
    for (const t of text)
      out.push(
        t
          .trim()
          .replaceAll("**", "")
          .replace(/(?<![A-Za-z0-9])\*(\S[^*]*?)\*(?![A-Za-z0-9])/g, "$1")
          .replace("[the date it goes live]", () => DATES[dated++]!)
          .replace(/ \(top of the page\)$/, ""),
      );
  }
  return out;
}

/** The page as rendered, with each legal part's full text where its pop-up opens (right after its link). */
function renderedHtml(): string {
  let html = renderToStaticMarkup(createElement(AboutPage, { start: "about" }));
  for (const id of LEGAL_IDS) {
    const full = renderToStaticMarkup(createElement(LegalFullText, { part: legalPart(id), newTab: en.about.newTab }));
    const at = html.indexOf("</section>", html.indexOf(`id="${id}"`));
    html = html.slice(0, at) + `<div data-popup="${id}"><h2>${legalPart(id).heading}</h2>${full}</div>` + html.slice(at);
  }
  return html;
}

/** Text of every heading, paragraph, list item and table cell, in page order (the jump chips left out). */
function renderedBlocks(html: string): string[] {
  // the jump chips are checked on their own; "(opens in a new tab)" is for screen readers only
  const page = html.replace(/<nav aria-label="On this page">[\s\S]*?<\/nav>/, "").replace(/<span class="sr-only">[\s\S]*?<\/span>/g, "");
  return [...page.matchAll(/<(h[1-4]|p|li|th|td)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => decode(m[2]!));
}

const count = (list: string[], s: string) => list.filter((x) => x === s).length;

describe("every word of docs/content/about-page.md is on the page, once, in order (D-226, D-227)", () => {
  const want = mdBlocks();
  const html = renderedHtml();
  const got = renderedBlocks(html);
  // The pop-ups repeat their part's "Last updated" line under their title, and each pop-up's title repeats
  // the part's heading (spec §14); the FAQ's level-1 heading in the file is shown as the spec's "FAQ"
  // eyebrow and the h2 "Questions people ask".
  const popupRepeats = new Set([...LEGAL_IDS.map((id) => updatedLine(legalPart(id))), ...LEGAL_IDS.map((id) => legalPart(id).heading)]);
  const notShown = new Set(["Frequently asked questions"]);
  const pageOnly = ["FAQ", en.about.faqHeading];

  it("the file has the expected parts", () => {
    expect(want.length).toBe(370); // 0.9.7a2.2: + §5 "timeFormat" and "calcSettings" bullets; 0.8.7c (D-289): + §3 "Visit counts" row (4 cells), + §6 "Counting visits", + §10 bullet; 0.8.5 (D-271): + download line, − two "Coming" lines, + Privacy "In short" line, + §3 row (4 cells), + §4 line, + §8 bullet; 0.8.7a (D-284): + Privacy "In short" line, + §4 "Sharing a chart's link"
    expect(want[0]).toBe("About Jathag");
    expect(want).toContain("Sources and credits");
  });

  it.each(want.filter((w) => !notShown.has(w)).map((w, i) => [i, w] as const))("block %i appears as often as in the file", (_i, w) => {
    expect(count(got, w)).toBe(count(want, w) * (popupRepeats.has(w) ? 2 : 1));
  });

  it("in the file's order", () => {
    let at = 0;
    for (const w of want.filter((x) => !notShown.has(x))) {
      const next = got.indexOf(w, at);
      expect(next, `"${w}" after block ${at}`).toBeGreaterThanOrEqual(at);
      at = next + 1;
    }
  });

  it("nothing else in those blocks but the FAQ eyebrow and heading", () => {
    const extra = got.filter((g) => !want.includes(g));
    expect(extra).toEqual(pageOnly);
  });

  it("no square bracket anywhere in the texts or on the page (the date is filled in)", () => {
    const strings = JSON.stringify(about).match(/"(?:[^"\\]|\\.)*"/g)!;
    expect(strings.filter((s) => s.includes("["))).toEqual([]);
    expect(decode(html)).not.toContain("[");
    expect(Object.values(en.about).flatMap((v) => (typeof v === "string" ? [v] : Object.values(v))).join(" ")).not.toContain("[");
    for (const date of DATES) {
      expect(decode(html)).toContain(`Last updated: ${date}`);
      expect(date).toMatch(/^\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d$/);
    }
  });

  it("the footer pop-up and the four link words are the file's own", () => {
    const head = md.split(/^---$/m)[0]!;
    expect(head).toContain(`- Title: ${en.footer.report.title}`);
    expect(head).toContain(`- Text: ${en.footer.report.text}`);
    expect(head).toContain(`- Address (mailto link): ${en.footer.report.email}`);
    expect(head).toContain(`- Button: ${en.footer.report.copy} (after copying: "${en.footer.report.copied}")`);
    for (const id of LEGAL_IDS) expect(head).toContain(`"${en.about.readFull[id]}"`);
  });

  it("the texts file is the script's output from the approved file (nothing edited by hand)", () => {
    expect(about.$comment).toContain("about-texts.mjs");
    expect(about.faq.groups.map((g) => g.questions.length)).toEqual([5, 5, 10, 3, 4, 5]);
    expect(about.legal.map((l) => l.id)).toEqual(["privacy", "terms", "disclaimer", "sources"]);
  });
});

describe("inline marks (lib/about.ts)", () => {
  it("bold, italic, web addresses and the e-mail address; the words never change", () => {
    expect(inlineParts("**profiles**: your saved charts;")).toEqual([{ text: "profiles", strong: true }, { text: ": your saved charts;" }]);
    expect(inlineParts("from the Sanskrit *jataka*.")).toEqual([{ text: "from the Sanskrit " }, { text: "jataka", em: true }, { text: "." }]);
    expect(inlineParts("check: https://github.com/adithyarmsh/jathag.")).toEqual([
      { text: "check: " },
      { text: "https://github.com/adithyarmsh/jathag", href: "https://github.com/adithyarmsh/jathag" },
      { text: "." },
    ]);
    expect(inlineParts("You can reach us at **jathagapp@gmail.com** about")).toEqual([
      { text: "You can reach us at " },
      { text: "jathagapp@gmail.com", strong: true, href: "mailto:jathagapp@gmail.com" },
      { text: " about" },
    ]);
    expect(plainText("Email: jathagapp@gmail.com (please write \"Privacy\" in the subject).")).toBe('Email: jathagapp@gmail.com (please write "Privacy" in the subject).');
    // a plain site name is not made a link
    expect(inlineParts("or yoloadithya.com.").every((p) => !p.href)).toBe(true);
  });

  it("every external link opens in a new tab and says so", () => {
    const html = renderedHtml();
    const ext = [...html.matchAll(/<a href="(https:[^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)];
    expect(ext.map((m) => m[1])).toEqual(["https://github.com/adithyarmsh/jathag", "https://vercel.com/legal/privacy-notice", "https://policies.google.com/privacy", "https://github.com/adithyarmsh/jathag", "https://github.com/adithyarmsh/jathag"]);
    for (const m of ext) {
      expect(m[2]).toContain('target="_blank" rel="noopener noreferrer"');
      expect(m[3]).toContain(en.about.newTab);
    }
  });
});

describe("FAQ (spec §14, §3.9)", () => {
  const html = renderToStaticMarkup(createElement(AboutPage, { start: "about" }));
  const ids = faqIds();

  it("32 questions, each with its own unique anchor", () => {
    expect(ids).toHaveLength(32);
    expect(new Set(ids).size).toBe(32);
    expect(ids).toContain("faq-birth-time"); // the spec's example
    for (const id of ids) expect(html).toContain(`id="${id}"`);
  });

  it("each question is a real button (Enter and Space open it), closed at first, controlling its answer", () => {
    const buttons = [...html.matchAll(/<button type="button" aria-expanded="(true|false)" aria-controls="([^"]+)" class="faq-button">/g)];
    expect(buttons).toHaveLength(32);
    expect(buttons.every((b) => b[1] === "false")).toBe(true);
    for (const b of buttons) expect(html).toContain(`<div id="${b[2]}" class="faq-answer" hidden="">`);
  });

  it("one answer open at a time: opening one closes the other; pressing the open one closes it", () => {
    let open: string | null = null;
    open = toggleQuestion(open, "faq-free");
    expect(open).toBe("faq-free");
    open = toggleQuestion(open, "faq-birth-time");
    expect(open).toBe("faq-birth-time");
    open = toggleQuestion(open, "faq-birth-time");
    expect(open).toBeNull();
  });

  it("an address's #anchor names its question", () => {
    expect(questionFromHash("#faq-birth-time")).toBe("faq-birth-time");
    expect(questionFromHash("#privacy")).toBeNull();
    expect(questionFromHash("")).toBeNull();
  });

  it("six groups with the approved headings, inside one box each", () => {
    expect([...html.matchAll(/<h3 class="sub-heading about-sub">([^<]+)<\/h3>/g)].map((m) => decode(m[1]!))).toEqual([
      "Getting started",
      "Birth time and place",
      "Reading your chart",
      "Accuracy",
      "Your charts and privacy",
      "About the project",
    ]);
    expect(html.match(/class="faq-box"/g)).toHaveLength(6);
  });
});

describe("the page's parts and jump chips", () => {
  const html = renderToStaticMarkup(createElement(AboutPage, { start: "about" }));

  it("About Jathag → FAQ → Privacy policy → Terms of use → Disclaimer → Sources and credits", () => {
    const order = ["about", "faq", ...LEGAL_IDS].map((id) => html.indexOf(`<section id="${id}"`));
    expect(order.every((x) => x >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("jump chips: FAQ · Privacy · Terms of use · Disclaimer · Sources and credits, to each part", () => {
    const nav = /<nav aria-label="On this page">([\s\S]*?)<\/nav>/.exec(html)![1]!;
    expect([...nav.matchAll(/<a href="#([^"]+)" class="chip about-jump">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]])).toEqual(JUMPS.map((j) => [j, en.about.jumps[j]]));
  });

  it("each legal part: h2, Last updated, In short box, then its Read link opening a dialog", () => {
    for (const id of LEGAL_IDS) {
      const part = html.slice(html.indexOf(`<section id="${id}"`), html.indexOf("</section>", html.indexOf(`<section id="${id}"`)));
      const order = [`<h2 id="${id}-title"`, `Last updated: ${updatedDate(id)}`, 'class="about-short"', "In short", `aria-haspopup="dialog" class="advanced-toggle about-read">${en.about.readFull[id].replace("›", "›")}</button>`];
      const at = order.map((s) => part.indexOf(s));
      expect(at.every((x) => x >= 0), id).toBe(true);
      expect([...at].sort((a, b) => a - b), id).toEqual(at);
    }
  });

  it("Privacy §3 is a real table (head row of four columns), every cell labelled for the phone layout", () => {
    const full = renderToStaticMarkup(createElement(LegalFullText, { part: legalPart("privacy"), newTab: en.about.newTab }));
    expect(full.match(/<table /g)).toHaveLength(1);
    expect([...full.matchAll(/<th scope="col" role="columnheader">([^<]+)<\/th>/g)].map((m) => m[1])).toEqual(["What", "Where it goes", "Why", "How long"]);
    expect(full.match(/<tr role="row">/g)).toHaveLength(12); // 0.8.7c: + "Visit counts"
    expect(full.match(/<td data-label="(What|Where it goes|Why|How long)" role="cell">/g)).toHaveLength(44);
  });
});

describe("addresses (D-222 S2, spec §14)", () => {
  const starts: AboutStart[] = ["about", "faq", "privacy", "terms", "disclaimer", "sources"];

  it.each(starts)("/%s renders the About page with its own start, title and description", (start) => {
    const page = readFileSync(join(WEB, `app/${start}/page.tsx`), "utf8");
    expect(page).toContain(`export const metadata = aboutMetadata("${start}");`);
    expect(page).toContain(`<AboutPage start="${start}" privacyNotice={await privacyNoticeShown()} />`);
    expect(page).not.toContain("PlaceholderPage");
    expect(en.pages[start].title).toMatch(/ · Jathag$/);
    expect(en.pages[start].description).not.toContain("on its way");
  });

  it("only the legal addresses open their full text straight away", () => {
    expect(starts.filter(opensPopup)).toEqual(["privacy", "terms", "disclaimer", "sources"]);
  });

  it("the privacy line under the birth form links to /privacy, words unchanged", () => {
    const form = readFileSync(join(WEB, "app/birth-form.tsx"), "utf8");
    expect(form).toMatch(/<Link href="\/privacy" className="privacy-link">\s*\{f\.privacy\}\s*<\/Link>/);
    expect(en.form.privacy).toBe("Your privacy matters. Your birth details are used for chart calculations and aren't saved on our servers.");
  });

  it("the header keeps About but no FAQ since 0.8.4.2.A (D-268); /faq still opens the About page at the FAQ", () => {
    expect(en.header.links.about).toBe("About");
    expect("faq" in en.header.links).toBe(false);
    expect(readFileSync(join(WEB, "lib/shell.ts"), "utf8")).not.toContain('"/faq"');
    expect(readFileSync(join(WEB, "app/faq/page.tsx"), "utf8")).toMatch(/<AboutPage start="faq"/);
  });
});

describe("full-text pop-up height follows its text (D-227)", () => {
  it("fit: on the bottom edge, as tall as its content, never higher than just under the header", () => {
    expect(cardPlace(69, 0, true)).toEqual({ top: "auto", maxHeight: "calc(100dvh - 69px)", zIndex: 61 });
    // every other card keeps filling from under the header to the bottom
    expect(cardPlace(69, 1, false)).toEqual({ top: 69, zIndex: 63 });
  });

  it("the frame's scrolling parts take their content's height instead of filling the card", () => {
    const css = readFileSync(join(WEB, "app/globals.css"), "utf8");
    expect(css).toMatch(/\.legal-card \.house-card-inner,\n\.legal-card \.house-card-scroll \{\n {2}flex: 0 1 auto;\n\}/);
    const page = readFileSync(join(WEB, "app/about/about-page.tsx"), "utf8");
    expect(page).toMatch(/<CardFrame\s+className="house-card legal-card"[\s\S]*?\bfit\b/);
    // Back closes it: one same-address history entry, never a URL in it
    expect(page).toContain("window.history.pushState({ ...window.history.state, [ABOUT_STATE]: id }, \"\")");
  });
});

describe("Report an issue (D-226, spec §4, §3.8)", () => {
  const html = renderToStaticMarkup(createElement(ReportIssue, { t: en.footer }));

  it("a text button that opens a dialog: header band, the approved line, the address as a mailto link", () => {
    expect(html).toMatch(/<button type="button" aria-expanded="false" aria-controls="[^"]+" aria-haspopup="dialog" class="footer-link report-button inline-block ">Report an issue<\/button>/);
    expect(html).toMatch(/role="dialog"[^>]*hidden=""/); // closed at first
    expect(html).toContain('<p id="');
    expect(html).toContain(">Report an issue</p>");
    expect(html).toContain("Found a mistake, or have a concern or complaint? Email us. We read every message."); // 0.9.7a, D-299
    expect(html).not.toContain("30 days");
    expect(html).toContain('<a href="mailto:jathagapp@gmail.com" class="report-mail">jathagapp@gmail.com</a>');
    expect(html).toContain('class="info-panel report-panel"'); // the "i" pop-up's panel: floats, no scrim
    expect(html).not.toContain("card-scrim");
  });

  it("no Copy button where the browser has no clipboard (the server render has none); Copied shows for 2 s", () => {
    expect(html).not.toContain("report-copy");
    expect(COPIED_MS).toBe(2000);
    expect(en.footer.report.copy).toBe("Copy email address");
    expect(en.footer.report.copied).toBe("Copied");
  });

  it("opens on hover and on click, stays when clicked, closes on Esc and a click outside (the \"i\" rules)", () => {
    const run = (events: PopupEvent[]) => events.reduce<PopupState>((s, e) => nextPopupState(s, e), "closed");
    expect(run(["pointer-enter"])).toBe("hover");
    expect(run(["pointer-enter", "pointer-leave-timeout"])).toBe("closed");
    expect(run(["trigger"])).toBe("click");
    expect(run(["trigger", "pointer-leave-timeout"])).toBe("click");
    expect(run(["trigger", "escape"])).toBe("closed");
    expect(run(["trigger", "outside"])).toBe("closed");
  });

  it("in the footer between About Jathag and Source code; in the phone menu too; Esc there closes only the pop-up", () => {
    const footer = renderToStaticMarkup(createElement(SiteFooter, { t: en.footer, commit: undefined }));
    const order = ['href="/about"', "report-button", 'href="https://github.com/adithyarmsh/jathag"'].map((s) => footer.indexOf(s));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const header = readFileSync(join(WEB, "components/site-header.tsx"), "utf8");
    expect(header).toContain('<ReportIssue t={t.footer} className="py-1" />');
    expect(header).toContain("if (e.defaultPrevented) return;");
    const popup = readFileSync(join(WEB, "components/report-issue.tsx"), "utf8");
    expect(popup).toContain('document.addEventListener("keydown", onKey, true);');
  });
});
