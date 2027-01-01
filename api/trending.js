// The new GitHub projects with the most stars, kept for an hour so that everyone shares a few searches. GitHub allows very few without an account.
//   /api/trending?span=week
// GitHub's own "Trending" page has no free feed, so this asks its public search for new projects instead.
export const SPANS = { week: 7, month: 30 };
export const query = (span, now = Date.now()) => `/search/repositories?q=${encodeURIComponent(`created:>=${new Date(now - SPANS[span] * 864e5).toISOString().slice(0, 10)} stars:>20`)}&sort=stars&order=desc&per_page=30`;
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const tidy = j => (Array.isArray(j?.items) ? j.items : []).filter(r => /^https:\/\/github\.com\//.test(r.html_url)).slice(0, 25).map(r => ({ name: clip(r.full_name, 140), link: r.html_url, text: clip(r.description, 300), stars: Number(r.stargazers_count) || 0, language: clip(r.language, 40), made: Date.parse(r.created_at) || null }));
export const GET = request => answer(request);
export async function answer(request, { fetch: f = globalThis.fetch } = {}) {
  const p = new URL(request.url).searchParams, span = p.get('span'), send = (status, body, cache) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' } });
  if (!Object.hasOwn(SPANS, span ?? '') || [...p.keys()].join() !== 'span') return send(400, { error: 'Ask for span=week or span=month.' }, 'public, max-age=3600');
  try { const r = await f('https://api.github.com' + query(span), { signal: AbortSignal.timeout(12_000), headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'jarvis-app' } }); if (!r.ok) throw Error(); const list = tidy(await r.json()); if (!list.length) throw Error(); return send(200, { list, at: Date.now() }, 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'); }
  catch { return send(502, { error: 'GitHub did not answer.' }, 'public, max-age=0, s-maxage=60'); }
}
