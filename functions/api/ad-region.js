// Cloudflare Pages Function: GET /api/ad-region
// Returns the visitor country from the edge (request.cf.country) for
// consent tiering. Only the country code is returned; no IP or other
// personal data is exposed.
export function onRequestGet(context) {
  const country =
    (context.request.cf && context.request.cf.country) ||
    context.request.headers.get("CF-IPCountry") ||
    null;
  return new Response(JSON.stringify({ region: country, geo_country: country }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}
