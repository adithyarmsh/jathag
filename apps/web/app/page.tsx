import type { Metadata } from "next";
import { HomeView } from "./home-view";
import { privacyNoticeShown } from "./privacy-notice-shown";

// The home page states its own canonical address (D-275); title and description come from the layout.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// The page's content lives in home-view.tsx; here only the server's answer to "is the 30-day Privacy notice
// still shown?" (step 0.8.7c, D-289 item 5).
export default async function Home() {
  return <HomeView privacyNotice={await privacyNoticeShown()} />;
}
