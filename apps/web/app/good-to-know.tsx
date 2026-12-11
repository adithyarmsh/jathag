"use client";

// The questions section "Let's clear things up" (step 0.8.4.2.A, D-268; restyled in 0.9.8, D-292,
// FR-HOME-06, design spec §5.5): the last section of the home page, above the footer. Left column: the
// heading (en.json hero.goodToKnow), the five "Getting started" questions of the About page's FAQ drawn with
// the About page's own openers (`FaqItem`, app/about/about-text.tsx: one open at a time, answers kept in the
// page while closed), now as separate rounded rows (`.faq-rows`), then "More questions and answers ›" to
// /faq. The questions come from the SAME texts as the About page (messages/en-about.json, passed in by the
// server page), so the two can never differ. Ids carry the prefix "home-", so they never stand for the About
// page's anchors (/about#faq-…). Right, from 1024 px: the decorative panel of floating sample cards
// (`panel`, app/sample-panel.tsx; left out when the sample values could not be worked out).

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toggleQuestion, type FaqQuestion } from "@/lib/about-text";
import { FaqItem } from "./about/about-text";

export const GOOD_TO_KNOW_PREFIX = "home-";

export function GoodToKnow({
  heading,
  more,
  newTab,
  questions,
  panel = null,
}: {
  heading: string;
  more: string;
  newTab: string;
  questions: readonly FaqQuestion[];
  panel?: ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-labelledby="good-to-know-title" className="good-to-know">
      <div className="good-to-know-main">
        <h2 id="good-to-know-title" className="home-section-title">
          {heading}
        </h2>
        <div className="faq-rows">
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
        <Link href="/faq" className="home-more">
          {more}
        </Link>
      </div>
      {panel}
    </section>
  );
}
