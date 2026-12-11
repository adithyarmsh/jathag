// Whether the Privacy-update notice is still shown (step 0.8.7c, D-289 item 5; rule in
// lib/privacy-notice.ts). Decided on the server, so the notice is in the page's HTML from the first
// paint and never flashes. The pages stay prerendered (cacheComponents): the answer is cached for
// about an hour, so the notice leaves the site within about an hour of its end, with no redeploy.
import { cacheLife } from "next/cache";
import { privacyNoticeShownAt } from "@/lib/privacy-notice";

export async function privacyNoticeShown(): Promise<boolean> {
  "use cache";
  cacheLife("hours");
  return privacyNoticeShownAt(Date.now());
}
