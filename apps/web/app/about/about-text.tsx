// The approved About texts as drawn (step 0.9.5; split out of about-page.tsx in 0.8.4.2.A so the home page's
// "Good to know" draws the SAME openers, D-268): a line with its marks (`Rich`), paragraphs / lists / tables
// (`Blocks`) and one FAQ question with its answer (`FaqItem`, spec §14: a button with aria-expanded, the
// answer kept in the page while closed, `hidden`). No texts are imported here: callers pass them.

import { Fragment, type ReactNode } from "react";
import { inlineParts, type FaqQuestion, type TextBlock } from "@/lib/about-text";

/** A line of approved text: **bold**, *italic*, web addresses (new tab) and the e-mail address (mailto:) drawn. */
export function Rich({ text, newTab }: { text: string; newTab: string }) {
  return (
    <>
      {inlineParts(text).map((p, i) => {
        let node: ReactNode = p.text;
        if (p.href) {
          const external = p.href.startsWith("https:");
          node = (
            <a href={p.href} className="about-link" {...(external && { target: "_blank", rel: "noopener noreferrer" })}>
              {p.text}
              {external && <span className="sr-only"> {newTab}</span>}
            </a>
          );
        }
        if (p.em) node = <em>{node}</em>;
        if (p.strong) node = <strong className="font-semibold">{node}</strong>;
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

/** Paragraphs, lists and tables of the approved text. A table is a real table from 48rem, label/value rows below. */
export function Blocks({ blocks, newTab }: { blocks: TextBlock[]; newTab: string }) {
  return (
    <>
      {blocks.map((b, i) => {
        if ("p" in b)
          return (
            <p key={i} className="about-p">
              <Rich text={b.p} newTab={newTab} />
            </p>
          );
        if ("ul" in b)
          return (
            <ul key={i} className="about-list">
              {b.ul.map((item, j) => (
                <li key={j}>
                  <Rich text={item} newTab={newTab} />
                </li>
              ))}
            </ul>
          );
        return (
          <table key={i} className="about-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                {b.table.head.map((h, j) => (
                  <th key={j} scope="col" role="columnheader">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {b.table.rows.map((row, j) => (
                <tr key={j} role="row">
                  {row.map((cell, k) => (
                    <td key={k} data-label={b.table.head[k]} role="cell">
                      <Rich text={cell} newTab={newTab} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </>
  );
}

/**
 * One FAQ question: its heading (level 4 under the About page's group headings, 3 on the home page) holding
 * the button, then the answer. `idPrefix` keeps the home page's ids apart from the About page's anchors.
 */
export function FaqItem({
  q,
  open,
  onToggle,
  newTab,
  level,
  idPrefix = "",
}: {
  q: FaqQuestion;
  open: boolean;
  onToggle: () => void;
  newTab: string;
  level: 3 | 4;
  idPrefix?: string;
}) {
  const id = `${idPrefix}${q.id}`;
  const answerId = `${id}-answer`;
  const Heading = level === 3 ? "h3" : "h4";
  return (
    <div id={id} className="faq-item" data-open={open || undefined}>
      <Heading className="faq-q">
        <button type="button" aria-expanded={open} aria-controls={answerId} onClick={onToggle} className="faq-button">
          <span>{q.question}</span>
          <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" className="faq-chevron">
            <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </Heading>
      <div id={answerId} className="faq-answer" hidden={!open}>
        <Blocks blocks={q.blocks} newTab={newTab} />
      </div>
    </div>
  );
}
