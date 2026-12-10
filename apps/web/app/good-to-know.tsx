"use client";

// "Good to know" (step 0.8.4.2.A, D-268, design spec §5.4, FR-HOME-04): the last section of the home page,
// above the footer (phones and tablets: after the three items). Heading "Good to know" (the section heading
// style, `type-h2`), the five "Getting started" questions of the About page's FAQ drawn with the About
// page's own openers (`FaqItem`, app/about/about-text.tsx: one open at a time, answers kept in the page
// while closed), then "More questions and answers ›" to /faq. The questions come from the SAME texts as the
// About page (messages/en-about.json, passed in by the server page), so the two can never differ. Ids carry
// the prefix "home-", so they never stand for the About page's anchors (/about#faq-…).

import Link from "next/link";
import { useState } from "react";
import { toggleQuestion, type FaqQuestion } from "@/lib/about-text";
import { FaqItem } from "./about/about-text";

export const GOOD_TO_KNOW_PREFIX = "home-";

export function GoodToKnow({
  heading,
  more,
  newTab,
  questions,
}: {
  heading: string;
  more: string;
  newTab: string;
  questions: readonly FaqQuestion[];
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-labelledby="good-to-know-title" className="good-to-know">
      <h2 id="good-to-know-title" className="type-h2">
        {heading}
      </h2>
      <div className="faq-box">
        {questions.map((q) => (
          <FaqItem
            key={q.id}
            q={q}
            open={open === q.id}
            onToggle={() => setOpen((o) => toggleQuestion(o, q.id))}
            newTab={newTab}
            level={3}
            idPrefix={GOOD_TO_KNOW_PREFIX}
          />
        ))}
      </div>
      <Link href="/faq" className="advanced-toggle about-read">
        {more}
      </Link>
    </section>
  );
}
