// The questions of the home page's "Good to know" (step 0.8.4.2.A, D-268, FR-HOME-04): the About FAQ's
// "Getting started" group, read from the SAME texts the About page draws (messages/en-about.json, built
// from docs/content/about-page.md), never copied. Read on the server; only these five reach the browser.

import about from "../messages/en-about.json";
import type { FaqQuestion } from "./about-text";

export const GOOD_TO_KNOW_GROUP = "Getting started";

export function goodToKnowQuestions(texts: typeof about = about): FaqQuestion[] {
  const group = texts.faq.groups.find((g) => g.heading === GOOD_TO_KNOW_GROUP);
  if (!group) throw new Error(`no FAQ group ${GOOD_TO_KNOW_GROUP}`);
  return group.questions as FaqQuestion[];
}
