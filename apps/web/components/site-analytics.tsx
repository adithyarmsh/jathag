"use client";

// Vercel Web Analytics, page views only (step 0.8.7c, D-258, D-289, NFR-PRIV-02): cookieless, first
// party (/_vercel/insights on this site), no custom events, no Speed Insights. Every address is
// cleaned before it is sent (lib/analytics-url.ts). Until analytics is switched on in the Vercel
// dashboard the script address answers 404 and nothing is counted.
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { cleanAnalyticsUrl } from "@/lib/analytics-url";

function beforeSend(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: cleanAnalyticsUrl(event.url) };
}

export function SiteAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
