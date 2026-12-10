// POST /api/chart/range: SWITCHED OFF until step 0.8.1 (D-281, NFR-SEC-02). No screen uses it yet, so
// while the site is open to everyone it answers 404 to every request and does no work: no ephemeris, no
// engine, the body never read. Re-enable in 0.8.1 (D-281): put back
//   handleRangeRequest(request, { ephemeris: () => (adapter ??= createSwephAdapter({ ephePath: ephemerisPath() })) })
// from '@jathag/api' / '@jathag/engine' / '@/lib/server/paths' (git history before 0.8.6 has the full file).
// handleRangeRequest itself and its tests stay in packages/api unchanged.

function notFound(): Response {
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

export const POST = notFound;
export const GET = notFound;
