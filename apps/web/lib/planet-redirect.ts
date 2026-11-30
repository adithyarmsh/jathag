// Old planet-page addresses (step 0.5.5, design spec §8, D-158): the ten pages /planet/<slug> of 0.5.3
// are gone; their facts live in the house card's "More about <planet>" openers. Any old address, known or
// unknown slug, is sent on with a permanent redirect (308):
//   /planet/<anything>?profile=<id> → /chart?profile=<id>
//   /planet/<anything>?sample       → /chart?sample
//   anything else                   → /
// Only the profile id or "sample" is carried over (never "&edit" or anything else), so nothing opens
// automatically after the redirect. The route is app/planet/[...slug]/route.ts.

export function planetRedirectTarget(search: string): string {
  const q = new URLSearchParams(search);
  const id = q.get("profile");
  if (id) return `/chart?profile=${encodeURIComponent(id)}`;
  if (q.has("sample")) return "/chart?sample";
  return "/";
}
