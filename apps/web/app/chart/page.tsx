// The chart page /chart (step 0.5.1, design spec §6, D-138). The birth lives only in this browser (a saved
// profile, by id) or is the made-up sample, so the page is filled in there (app/chart-page.tsx); the server
// sends the frame with its own title and description. The tab title is changed in the browser to the
// chart's name ("Meera's chart · Jathag"). noindex: it shows the visitor's own chart (D-275).

import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n";
import { NOINDEX, SHARE_IMAGE } from "@/lib/site";
import { ChartPage } from "../chart-page";

export function generateMetadata(): Metadata {
  const p = getMessages().chartPage;
  return { title: p.titleOwn, description: p.description, robots: NOINDEX, openGraph: { title: p.titleOwn, description: p.description, images: [SHARE_IMAGE] } };
}

export default function Chart() {
  return <ChartPage t={getMessages()} />;
}
