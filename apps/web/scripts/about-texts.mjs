// Builds apps/web/messages/en-about.json from docs/content/about-page.md (step 0.9.5, D-227).
// The approved texts are copied word for word: this script only splits the file into the page's parts
// (About intro, FAQ groups and questions, the four legal parts with their "In short" boxes and sections).
// Inline marks stay as they are in the file (**bold**, *italic*); the page draws them. The one
// placeholder "[the date it goes live]" becomes "{date}" (en.json `about.lastUpdatedDate`).
// Run from the repository root after the Project changes the texts:  node apps/web/scripts/about-texts.mjs
// lib/about-page.test.ts checks that the JSON and the page still hold every block of the file, in order.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const md = readFileSync(`${root}docs/content/about-page.md`, "utf8");
const DATE = "[the date it goes live]";

/** The page's text: everything after the first "---" line (the lines before it are notes and the footer and link words). */
const body = md.split(/^---$/m)[1];
if (!body) throw new Error("no --- line in about-page.md");

/** Each FAQ question's anchor (spec §14, e.g. /about#faq-birth-time), in the file's order. */
const FAQ_IDS = [
  "faq-what-is-jathag", "faq-free", "faq-what-you-need", "faq-sign-up", "faq-who-for",
  "faq-birth-time", "faq-unknown-time", "faq-place-search", "faq-which-clock", "faq-dates",
  "faq-south-north", "faq-lagna", "faq-divisional", "faq-dashas", "faq-dates-clock", "faq-sade-sati", "faq-transits", "faq-active-areas", "faq-panchanga", "faq-meanings",
  "faq-accuracy", "faq-other-apps", "faq-report-mistake",
  "faq-where-saved", "faq-stored", "faq-family", "faq-download",
  "faq-predictions", "faq-app", "faq-languages", "faq-open-source", "faq-who-makes",
];
const LEGAL_IDS = { "Privacy policy": "privacy", "Terms of use": "terms", Disclaimer: "disclaimer", "Sources and credits": "sources" };

const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

/** Splits lines into blocks: { p }, { ul: [...] }, { table: { head, rows } }. Every text line is its own paragraph. */
function blocks(lines) {
  const out = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      out.push(null); // a blank line ends a list or table
      continue;
    }
    const last = out.at(-1);
    if (line.startsWith("- ")) {
      if (last && last.ul) last.ul.push(line.slice(2));
      else out.push({ ul: [line.slice(2)] });
    } else if (line.startsWith("|")) {
      if (/^\|\s*:?-+/.test(line)) continue;
      if (last && last.table) last.table.rows.push(cells(line));
      else out.push({ table: { head: cells(line), rows: [] } });
    } else {
      out.push({ p: line.replace(DATE, "{date}") });
    }
  }
  return out.filter(Boolean);
}

/** The file as a tree: level-1 parts, each with its lines before the first "##" and its "##" sections (with "###" below). */
function tree(text) {
  const parts = [];
  for (const line of text.split("\n")) {
    const h = /^(#{1,3}) (.*)$/.exec(line);
    if (h && h[1].length === 1) parts.push({ title: h[2], lines: [], sections: [] });
    else if (h && h[1].length === 2) parts.at(-1).sections.push({ title: h[2], lines: [], subs: [] });
    else if (h && h[1].length === 3) parts.at(-1).sections.at(-1).subs.push({ title: h[2], lines: [] });
    else {
      const part = parts.at(-1);
      if (!part) continue;
      const sec = part.sections.at(-1);
      const sub = sec?.subs.at(-1);
      (sub ?? sec ?? part).lines.push(line);
    }
  }
  return parts;
}

const parts = tree(body);
const [intro, faq, ...legalParts] = parts;

const paras = (lines) => blocks(lines).map((b) => b.p);
const items = (lines) => blocks(lines).flatMap((b) => b.ul ?? []);
const [main, today, coming, how, who] = intro.sections;

const out = {
  $comment: "Built from docs/content/about-page.md by apps/web/scripts/about-texts.mjs (step 0.9.5). Do not edit by hand: change the .md (Project) and run the script.",
  intro: {
    label: intro.title.replace(/ \(top of the page\)$/, ""),
    heading: main.title,
    paragraphs: paras(main.lines),
    today: { heading: today.title, items: items(today.lines) },
    coming: { heading: coming.title, items: items(coming.lines) },
    how: { heading: how.title, paragraphs: paras(how.lines) },
    who: { heading: who.title, paragraphs: paras(who.lines) },
  },
  faq: {
    title: faq.title,
    groups: faq.sections.map((g) => ({
      heading: g.title,
      questions: g.subs.map((q) => ({ id: "", question: q.title, blocks: blocks(q.lines) })),
    })),
  },
  legal: legalParts.map((part) => {
    const id = LEGAL_IDS[part.title];
    if (!id) throw new Error(`unknown part ${part.title}`);
    const top = blocks(part.lines);
    const [updated, inShort, list, ...rest] = top;
    if (!updated?.p?.includes("{date}") || inShort?.p !== "**In short**" || !list?.ul || rest.length) throw new Error(`unexpected top of ${part.title}`);
    return {
      id,
      heading: part.title,
      lastUpdated: updated.p,
      inShortLabel: "In short",
      inShort: list.ul,
      sections: part.sections.map((s) => ({ heading: s.title, blocks: blocks(s.lines) })),
    };
  }),
};

let n = 0;
for (const g of out.faq.groups) for (const q of g.questions) q.id = FAQ_IDS[n++];
if (n !== FAQ_IDS.length) throw new Error(`${n} questions, ${FAQ_IDS.length} anchors`);
if (JSON.stringify(out).includes("[")) {
  // only table/list arrays use "[" in JSON; check the strings themselves
  const strings = JSON.stringify(out).match(/"(?:[^"\\]|\\.)*"/g) ?? [];
  const bad = strings.filter((s) => s.includes("["));
  if (bad.length) throw new Error(`square brackets left: ${bad.join(", ")}`);
}

writeFileSync(`${root}apps/web/messages/en-about.json`, `${JSON.stringify(out, null, 2)}\n`);
console.log(`en-about.json: ${out.faq.groups.length} FAQ groups, ${n} questions, ${out.legal.length} legal parts`);
