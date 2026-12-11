// The home page's sample values for the current moment (step 0.9.8, D-292, design spec §5.5): worked out on
// the server by lib/server/home-sample.ts and cached for about an hour, like app/privacy-notice-shown.ts.
// The home page stays prerendered (cacheComponents): Next serves the stored page and refreshes it in the
// background at most about once an hour, so a visitor never waits for the calculation.
import { cacheLife } from "next/cache";
import type { HomeSample } from "@/lib/home-sample";
import { homeSampleAt } from "@/lib/server/home-sample";

export async function homeSample(): Promise<HomeSample | null> {
  "use cache";
  cacheLife("hours");
  return homeSampleAt(new Date().toISOString());
}
