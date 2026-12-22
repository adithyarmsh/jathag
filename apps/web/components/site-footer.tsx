// Footer (design spec §4, FR-UI-04, D-068, D-094; links from 0.9.5, D-226, D-227): a 1 px line on top.
// Line 1: About Jathag · Report an issue (a text button opening its pop-up, components/report-issue.tsx) ·
// Source code (the AGPL source). Line 2: "Open source (AGPL-3.0)." Then the logo lockup in gold (not a
// link, since 0.8.5.C, D-278) above "v<step> · <commit> · Made by Adithya": on the right on desktop
// (right-aligned), the last lines on phones.

import { richText, type Messages } from "@/lib/i18n";
import { AUTHOR_URL, FOOTER_HREF, FOOTER_LINKS } from "@/lib/shell";
import { STEP, versionLabel } from "@/lib/version";
import { LaterLink } from "./later-link";
import { LogoShape } from "./logo";
import { ReportIssue } from "./report-issue";

export function SiteFooter({ t, commit }: { t: Messages["footer"]; commit: string | undefined }) {
  return (
    <footer className="site-footer mt-auto border-t border-line">
      <div className="type-small page-frame flex max-w-[1168px] flex-col gap-3 px-4 pt-6 pb-7 text-muted sm:px-6 lg:flex-row lg:justify-between lg:gap-6">
        <div className="flex flex-col gap-3 lg:gap-1.5">
          <nav aria-label={t.label}>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:gap-x-[18px]">
              {FOOTER_LINKS.map((l) => (
                <li key={l}>
                  {l === "report" ? (
                    <ReportIssue t={t} className="py-1 lg:py-0" />
                  ) : l === "sourceCode" ? (
                    <a href={FOOTER_HREF[l]} className="footer-link inline-block py-1 lg:py-0">
                      {t.links[l]}
                    </a>
                  ) : (
                    <LaterLink href={FOOTER_HREF[l]} className="footer-link inline-block py-1 lg:py-0">
                      {t.links[l]}
                    </LaterLink>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <p>{t.licence}</p>
        </div>
        <div className="flex flex-col gap-3 lg:items-end lg:justify-end lg:gap-2">
        {/* The logo lockup in gold (spec §3.13, §4, D-278): Mark 26 + word 22 on phones, 28 + 24 desktop; not a link */}
        <p className="flex items-center gap-[9px] text-accent">
          <LogoShape kind="mark" size={28} className="size-[26px] shrink-0 lg:size-7" />
          <span className="font-display text-[22px] leading-7 lg:text-[24px] lg:leading-[30px]">{t.wordmark}</span>
        </p>
        <p className="tabular-nums">
          {/* Version of the site (D-094 item 8): the step number lives in lib/version.ts only */}
          {versionLabel(STEP, commit, t)} ·{" "}
          {richText(t.madeBy, (part, key) => (
            <a key={key} href={AUTHOR_URL} target="_blank" rel="noopener noreferrer" className="footer-link">
              {part}
              <span className="sr-only"> {t.newTab}</span>
            </a>
          ))}
        </p>
        </div>
      </div>
    </footer>
  );
}
