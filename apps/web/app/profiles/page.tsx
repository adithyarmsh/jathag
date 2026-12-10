// "Saved charts" (step 0.4.7, design spec §11, §5.4, the Profiles board, D-136, D-268). Drawn on the server:
// the one h1 "Saved charts" (no eyebrow since 0.8.4.2.A), "New chart" (right of the title from 640 px, under
// it on phones; since 0.6.2.A it opens the birth form in a pop-up, new-chart.tsx; since 0.8.4.2.A only when
// at least one chart is saved, `TopNewChart` in profile-list.tsx) and the FR-PROF-03 notice. The
// saved profiles themselves live only in this browser, so the list fills in there (profile-list.tsx).
// Content width 928 px as on the board (three 300 px cards in a row on desktop).
// The page keeps its own title and description (en.json pages.profiles); noindex: it lists the visitor's own charts (D-275).

import type { Metadata } from "next";
import { Notice } from "@/components/notice";
import { getMessages } from "@/lib/i18n";
import { NOINDEX, SHARE_IMAGE } from "@/lib/site";
import { ProfileList, TopNewChart } from "./profile-list";

const NEW_CHART_ID = "profiles-new-chart";

export function generateMetadata(): Metadata {
  const p = getMessages().pages.profiles;
  return { title: p.title, description: p.description, robots: NOINDEX, openGraph: { title: p.title, description: p.description, images: [SHARE_IMAGE] } };
}

export default function ProfilesPage() {
  const t = getMessages();
  const p = t.pages.profiles;
  return (
    <main className="mx-auto flex w-full max-w-[976px] flex-1 flex-col gap-[18px] px-4 pt-7 pb-14 sm:px-6 lg:pt-12 lg:pb-16">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="type-h1">{p.heading}</h1>
        {/* Opens the birth form in a pop-up (D-181); the header's "New chart" still goes home. Hidden while
            no chart is saved: the empty card's "Make a chart" opens the same pop-up (D-268). */}
        <TopNewChart t={t} id={NEW_CHART_ID} />
      </div>
      <Notice>
        <p>{t.profiles.notice}</p>
      </Notice>
      <ProfileList t={t.profiles} messages={t} />
    </main>
  );
}
