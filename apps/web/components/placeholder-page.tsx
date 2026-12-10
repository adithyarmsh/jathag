// A page that is not built yet (step 0.4.5, founder-confirmed: no dead links in the header or footer).
// The app shell comes from the layout; here: an eyebrow, the page's h1, one muted line, a "Coming soon"
// tag and a quiet button back to the home page. Each page is filled at its own roadmap step
// (/profiles was filled in 0.4.7).

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getMessages, richText } from "@/lib/i18n";
import { NOINDEX, SHARE_IMAGE } from "@/lib/site";
import { ButtonLink } from "./button";
import { Card } from "./card";
import { Tag } from "./tag";

export type PlaceholderKey = "settings";

/** Each page's own <title> and description (SEO groundwork, spec §4). Placeholder pages are noindex (only
 *  /settings, the visitor's own settings, D-275). */
export function placeholderMetadata(key: PlaceholderKey): Metadata {
  const p = getMessages().pages[key];
  return { title: p.title, description: p.description, robots: NOINDEX, openGraph: { title: p.title, description: p.description, images: [SHARE_IMAGE] } };
}

/** `children`: anything that already works on that page, shown under the card (Settings: the theme, D-181). */
export function PlaceholderPage({ page, children }: { page: PlaceholderKey; children?: ReactNode }) {
  const t = getMessages().pages;
  const p = t[page];
  return (
    <main className="mx-auto w-full max-w-[808px] flex-1 px-4 pt-[22px] pb-11 sm:px-6 lg:pt-8 lg:pb-16">
      <Card as="section" aria-labelledby="page-title" className="flex flex-col items-start gap-4 lg:p-8">
        <p className="type-label">{p.eyebrow}</p>
        <h1 id="page-title" className="type-h1 text-balance">
          {richText(p.heading, (part, key) => (
            <em key={key} className="hero-em">
              {part}
            </em>
          ))}
        </h1>
        <p className="type-body-lg text-muted">{t.placeholder.text}</p>
        <Tag kind="soon">{t.placeholder.comingSoon}</Tag>
        <ButtonLink href="/" variant="quiet" className="mt-2">
          {t.placeholder.back}
        </ButtonLink>
      </Card>
      {children}
    </main>
  );
}
