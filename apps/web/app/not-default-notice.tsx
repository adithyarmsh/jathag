// "Not the default" at the top of the chart page (step 0.8.2, D-295, FR-SET-03, design spec §12.1 item
// 1): shown only when the chart was calculated with a dasha year that is not 365.25 days (its result's
// own settings, so it is always what the dates on the page were made with). One accent-soft box, a 16 px
// info icon in accent, 14/21 ink. Own charts: "Change it in Settings ›" on its own line; a received chart
// (the sender's setting) has no link. With every setting at its default nothing is drawn at all.

import Link from "next/link";
import { fill } from "@/lib/chart-format";
import { nonDefaultDashaYear } from "@/lib/calc-settings";
import type { Messages } from "@/lib/i18n";

export function NotDefaultNotice({ dashaYear, shared, t }: { dashaYear: string; shared: boolean; t: Messages["chartPage"]["notDefault"] }) {
  const days = nonDefaultDashaYear(dashaYear);
  if (!days) return null;
  return (
    <div className="not-default" data-not-default={shared ? "shared" : "own"}>
      <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16" className="not-default-icon">
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="8" cy="4.9" r="0.95" fill="currentColor" />
        <path d="M8 7.3v4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <div className="min-w-0">
        <p>
          <strong>{t.label}</strong> {fill(shared ? t.shared : t.own, { days })}
        </p>
        {!shared && (
          <p>
            <Link href="/settings" className="not-default-link">
              {t.link}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
