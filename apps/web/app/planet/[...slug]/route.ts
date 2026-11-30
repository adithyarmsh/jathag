// Old planet-page addresses → the chart page (step 0.5.5, D-158, spec §8): a real 308 permanent redirect,
// built by lib/planet-redirect.ts. Nothing is logged; the address carries only the profile id or "sample".

import { planetRedirectTarget } from "@/lib/planet-redirect";

function redirect(request: Request): Response {
  const url = new URL(request.url);
  return new Response(null, {
    status: 308,
    // A relative Location (RFC 9110): the same host, http or https, preview or live.
    headers: { Location: planetRedirectTarget(url.search), "Cache-Control": "no-store" },
  });
}

export const GET = redirect;
export const HEAD = redirect;
