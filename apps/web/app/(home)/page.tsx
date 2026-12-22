import type { Metadata } from "next";
import { HomeView } from "../home-view";
import { homeSample } from "../home-sample-cached";
import { privacyNoticeShown } from "../privacy-notice-shown";

// The home page states its own canonical address (D-275); title and description come from the layout.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// The page's content lives in home-view.tsx; here only the server's answers to "is the 30-day Privacy notice
// still shown?" (step 0.8.7c, D-289 item 5) and "what does the sample chart show now?" (step 0.9.8, D-292:
// the sky card, the timeline's Now marker and the floating cards), both cached for about an hour.
export default async function Home() {
  const [privacyNotice, sample] = await Promise.all([privacyNoticeShown(), homeSample()]);
  return <HomeView privacyNotice={privacyNotice} sample={sample} />;
}
