// The About texts' shared pieces that need no texts themselves (0.8.4.2.A, split out of lib/about.ts): the
// block and inline-mark rules used to draw any approved line, and the FAQ's one-open-at-a-time rule. The
// About page and the home page's "Good to know" (D-268) both use them; this file imports no texts, so the
// home page does not load the About page's.

export type TextBlock = { p: string } | { ul: string[] } | { table: { head: string[]; rows: string[][] } };

/** One FAQ question as the openers draw it (from messages/en-about.json). */
export interface FaqQuestion {
  id: string;
  question: string;
  blocks: TextBlock[];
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
