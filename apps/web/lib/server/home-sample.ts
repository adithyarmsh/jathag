// Server-only: the home page's sample values (step 0.9.8, D-292, design spec §5.5 "Live values").
//
// The sample birth (R01, the same SAMPLE_BIRTH as /chart?sample) is calculated ONCE for the moment given,
// with the chart API's own code (calculateChartResponse: the same request body, clock rule and engine as
// POST /api/chart), and the Moon's tithi and nakshatra now come from the engine's `lunarParts` on the
// transit Sun and Moon of that same response. No new astronomy, no outside service, no visitor data,
// nothing stored; the browser makes no request for any of it (the values are in the page's HTML).
// app/home-sample-cached.ts wraps this in "use cache" + cacheLife("hours"), so it runs at most about once
// an hour (as app/privacy-notice-shown.ts). The engine, the API and the reading are loaded with import()
// on that run only, so the home page's function does not load them for a cached answer.
// Any failure → null: the sky card, the floating panel and the sample pictures are left out, the rest of
// the page is unchanged.

import type { HomeSample } from "@/lib/home-sample";
import { homeSampleView } from "@/lib/home-sample";
import { getMessages } from "@/lib/i18n";
import { requestFromBirth, SAMPLE_BIRTH } from "@/lib/chart-page";
import { ephemerisPath } from "./paths";

export async function homeSampleAt(asOf: string): Promise<HomeSample | null> {
  try {
    const [{ calculateChartResponse, parseChartRequest }, { createSwephAdapter, lunarParts }, { lagna }] = await Promise.all([
      import("@jathag/api"),
      import("@jathag/engine"),
      import("@jathag/content/readings/lagna"),
    ]);
    const t = getMessages();
    const body = requestFromBirth(SAMPLE_BIRTH, t);
    if (!body) return null;
    const result = calculateChartResponse(parseChartRequest(body), {
      asOf,
      ephemeris: createSwephAdapter({ ephePath: ephemerisPath() }),
    });
    const { Su, Mo } = result.transits.positions;
    const parts = lunarParts(Su.lon, Mo.lon);
    return homeSampleView(result, parts, lagna(result.chart.bodies.La.sign)?.nutshell ?? null, t);
  } catch {
    return null;
  }
}
