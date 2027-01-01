// Fetches one Google Calendar by its secret address, because Google doesn't let a web page do that itself.
// It can reach nothing but Google Calendar, keeps nothing, and never writes the address down.
// The same as in site/js/calendar.js. A test checks.
export const ADDRESS = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[\w%.@+-]{3,200}\/private-[\w-]{8,100}\/basic\.ics$/;
const MOST = 4_000_000, no = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
export const POST = request => answer(request);
export async function answer(request, { fetch: f = globalThis.fetch } = {}) {
  let address; try { const t = await request.text(); if (t.length > 1000) return no(400, 'Too long.'); address = JSON.parse(t)?.address; } catch { return no(400, 'Ask with an address.'); }
  if (request.method !== 'POST' || typeof address !== 'string' || !ADDRESS.test(address)) return no(400, 'Ask with a Google Calendar secret address.');
  try {
    const r = await f(address, { redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'jarvis-app' } }); if (!r.ok) return no(r.status === 404 || r.status === 403 ? 404 : 502, 'Google Calendar did not accept it.');
    if (Number(r.headers.get('content-length')) > MOST) return no(413, 'Too big.'); const text = await r.text(); if (text.length > MOST) return no(413, 'Too big.'); if (!text.startsWith('BEGIN:VCALENDAR')) return no(502, 'Not a calendar.');
    return new Response(text, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch { return no(502, 'Google Calendar did not answer.'); }
}
