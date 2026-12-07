// The About page's rules (step 0.9.5, D-221 to D-227, design spec §14), pure so they can be tested:
// - the approved texts (messages/en-about.json, built from docs/content/about-page.md) with the date filled in;
// - the inline marks in them (**bold**, *italic*, web addresses and the e-mail address as links);
// - which part an address opens (/faq, /privacy, /terms, /disclaimer, /sources) and whether its full-text
//   pop-up opens with it;
// - the FAQ: one answer open at a time, and which question an address's #anchor names.

import about from "../messages/en-about.json";
import en from "../messages/en.json";

export type AboutTexts = typeof about;
export type LegalId = "privacy" | "terms" | "disclaimer" | "sources";
export type LegalPart = AboutTexts["legal"][number];
export type TextBlock = { p: string } | { ul: string[] } | { table: { head: string[]; rows: string[][] } };

export const LEGAL_IDS: readonly LegalId[] = ["privacy", "terms", "disclaimer", "sources"];

/** The part an address opens: the page top, the FAQ, or a legal part (with its full text open). */
export type AboutStart = "about" | "faq" | LegalId;

/** The anchors of the page's parts (the jump chips and the addresses scroll to them). */
export const PART_ANCHOR: Record<AboutStart, string> = {
  about: "about",
  faq: "faq",
  privacy: "privacy",
  terms: "terms",
  disclaimer: "disclaimer",
  sources: "sources",
};

/** Jump chips, in page order (spec §14). */
export const JUMPS: readonly Exclude<AboutStart, "about">[] = ["faq", "privacy", "terms", "disclaimer", "sources"];

/** True when the address opens a legal part's full-text pop-up straight away (/privacy …, D-222 S2). */
export function opensPopup(start: AboutStart): start is LegalId {
  return (LEGAL_IDS as readonly string[]).includes(start);
}

/** "Last updated: {date}" with the date (en.json `about.lastUpdatedDate`, the 0.9.5 merge date). */
export function withDate(text: string, date: string = en.about.lastUpdatedDate): string {
  return text.replaceAll("{date}", date);
}

export function legalPart(id: LegalId, texts: AboutTexts = about): LegalPart {
  const part = texts.legal.find((l) => l.id === id);
  if (!part) throw new Error(`no legal part ${id}`);
  return part;
}

/** All FAQ question anchors, in page order. */
export function faqIds(texts: AboutTexts = about): string[] {
  return texts.faq.groups.flatMap((g) => g.questions.map((q) => q.id));
}

/** The FAQ question an address's hash names ("#faq-birth-time"), or null. */
export function questionFromHash(hash: string, texts: AboutTexts = about): string | null {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  return faqIds(texts).includes(id) ? id : null;
}

/** One answer open at a time (spec §14): pressing a question opens it and closes any other; pressing the open one closes it. */
export function toggleQuestion(open: string | null, pressed: string): string | null {
  return open === pressed ? null : pressed;
}

/** A piece of a line of text, as drawn: plain, bold, italic, and/or a link. */
export interface InlinePart {
  text: string;
  strong?: boolean;
  em?: boolean;
  href?: string;
}

const LINKS = /(https:\/\/[^\s]+?)(?=[.,;:)]?(?:\s|$))|([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[a-z]{2,})/g;

function links(text: string, style: Omit<InlinePart, "text">): InlinePart[] {
  const out: InlinePart[] = [];
  let at = 0;
  for (const m of text.matchAll(LINKS)) {
    const i = m.index ?? 0;
    if (i > at) out.push({ text: text.slice(at, i), ...style });
    out.push({ text: m[0], ...style, href: m[1] ? m[1] : `mailto:${m[2]}` });
    at = i + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), ...style });
  return out;
}

/**
 * A line of the approved text as pieces: **bold** and *italic* marks become styles (the marks themselves
 * are not shown), web addresses and the e-mail address become links. The words are never changed.
 */
export function inlineParts(text: string): InlinePart[] {
  const out: InlinePart[] = [];
  for (const [i, chunk] of text.split("**").entries()) {
    const strong = i % 2 === 1;
    for (const [j, piece] of chunk.split(/(?<![A-Za-z0-9])\*(?=\S)|(?<=\S)\*(?![A-Za-z0-9])/).entries()) {
      if (!piece) continue;
      const em = j % 2 === 1;
      out.push(...links(piece, { ...(strong && { strong }), ...(em && { em }) }));
    }
  }
  return out;
}

/** The words a reader sees for a line (marks removed). */
export function plainText(text: string): string {
  return inlineParts(text)
    .map((p) => p.text)
    .join("");
}
