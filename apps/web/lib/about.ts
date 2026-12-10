// The About page's rules (step 0.9.5, D-221 to D-227, design spec §14), pure so they can be tested:
// - the approved texts (messages/en-about.json, built from docs/content/about-page.md) with the date filled in;
// - the inline marks in them (**bold**, *italic*, web addresses and the e-mail address as links);
// - which part an address opens (/faq, /privacy, /terms, /disclaimer, /sources) and whether its full-text
//   pop-up opens with it;
// - the FAQ: one answer open at a time, and which question an address's #anchor names.

import about from "../messages/en-about.json";
import en from "../messages/en.json";

// The pieces that need no texts (inline marks, one-open-at-a-time) live in lib/about-text.ts, so the home
// page's "Good to know" can use them without loading every About text (0.8.4.2.A).
export { inlineParts, plainText, toggleQuestion, type InlinePart, type TextBlock } from "./about-text";

export type AboutTexts = typeof about;
export type LegalId = "privacy" | "terms" | "disclaimer" | "sources";
export type LegalPart = AboutTexts["legal"][number];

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

/** Each legal part's own "Last updated" date (en.json `about.lastUpdatedDates`: the merge date of the last
 *  change to that part's text, D-271 item 3). */
export function updatedDate(id: LegalId): string {
  return en.about.lastUpdatedDates[id];
}

/** The part's "Last updated: {date}" line with its own date (the section and its full-text pop-up). */
export function updatedLine(part: LegalPart): string {
  return part.lastUpdated.replaceAll("{date}", updatedDate(part.id as LegalId));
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
