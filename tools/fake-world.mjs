// Pretend versions of every outside service except the AI ones: accounts, prices, news, studies, tech talk and the job sites.
// fakeWorld() returns something that works like fetch. Used by the tests, the smoke check and "npm run fake".
import { createHash, randomUUID } from 'node:crypto';
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } }), DAY = 864e5, MS = { '5m': 3e5, '15m': 9e5, '1h': 36e5, '4h': 144e5, '1d': DAY };
const wobble = n => parseInt(createHash('md5').update(String(n)).digest('hex').slice(0, 6), 16) / 0xffffff - .5;
const at = (t, base) => base * (1 + .12 * Math.sin(t / (DAY * 9)) + .03 * Math.sin(t / (DAY * 1.3)) + .012 * wobble(t));
export function fakeWorld({ now = () => Date.now() } = {}) {
  const users = new Map(), tokens = new Map(), records = new Map(); let rev = 0; const world = async (input, init = {}) => {
    const url = new URL(String(input)), p = url.searchParams, head = new Headers(init.headers), body = init.body ? JSON.parse(init.body) : null; world.seen.push({ url: url.href, head: Object.fromEntries(head), body });
    if (world.down) throw Error('down');
    if (url.host.endsWith('.supabase.co')) return account(url, p, head, body, init.method);
    if (url.pathname === '/api/v3/aggTrades') { const t = Number(p.get('startTime')); return json(Array.from({ length: 300 }, (_, i) => ({ a: t + i, p: String((50000 + 60 * wobble(t + i)).toFixed(2)), q: String((1 + wobble(i)).toFixed(3)), T: t + i * 199, m: wobble(t * 3 + i) > 0 }))); }
    if (url.host === 'data-api.binance.vision') {
      const ms = MS[p.get('interval')], base = { BTCUSDT: 50000, ETHUSDT: 3000 }[p.get('symbol')] ?? 100, n = Number(p.get('limit')), end = Math.min(Number(p.get('endTime') ?? now()), now()), last = Math.floor(end / ms) * ms; let from = p.has('startTime') ? Math.ceil(Number(p.get('startTime')) / ms) * ms : last - (n - 1) * ms; const out = [];
      for (let t = from; t <= last && out.length < n; t += ms) { const o = at(t, base), c = at(t + ms, base); out.push([t, String(o), String(Math.max(o, c) * 1.004), String(Math.min(o, c) * .996), String(c), ...(v => [String(v), t + ms - 1, String(v * (o + c) / 2), 500, String(v * (.5 + .4 * wobble(t + 7)))])(10 + 8 * wobble(t + 3))]); } return json(out);
    }
    if (url.host === 'api.gdeltproject.org') return /nothing/.test(p.get('query')) ? new Response('Please limit requests to one every 5 seconds') : json({ articles: [1, 2, 3].map(n => ({ url: `https://news.example/${n}`, title: `News ${n} &amp; more <b>bold</b>`, seendate: new Date(now() - n * DAY).toISOString().replace(/[-:]|\.\d+/g, ''), domain: 'news.example' })).concat({ url: 'javascript:alert(1)', title: 'Bad link', seendate: '20270101T000000Z', domain: 'x' }) });
    if (url.host === 'api.crossref.org') return json({ message: { items: [{ title: ['A study of things'], author: [{ family: 'Okafor' }, { family: 'Lee' }], issued: { 'date-parts': [[2026, 5, 2]] }, URL: 'https://doi.org/10.1/x', 'container-title': ['Journal of Things'], abstract: '<jats:p>Abstract We looked at things.</jats:p>' }] } });
    if (url.host === 'hn.algolia.com') return json({ hits: [{ title: 'Show: a thing', url: 'https://tech.example/a', created_at: new Date(now() - DAY).toISOString(), points: 12, num_comments: 3, objectID: '1' }] });
    if (url.host === 'geocoding-api.open-meteo.com') return json(/nowhere/i.test(p.get('name')) ? {} : { results: [{ name: 'Accra', latitude: 5.55602, longitude: -.1969, country: 'Ghana', admin1: 'Greater Accra' }, { name: 'Accra', latitude: 35.1, longitude: -97.2, country: 'United States', admin1: 'Oklahoma' }] });
    if (url.host === 'api.open-meteo.com') return json({ current: { temperature_2m: 27.6, weather_code: 2 }, daily: { weather_code: [61], temperature_2m_max: [31.2], temperature_2m_min: [24.1], precipitation_probability_max: [60] } });
    if (url.host === 'calendar.google.com') { const d = new Date(now() + 36e5 * 2).toISOString().replace(/[-:]|\.\d+/g, ''); return /wrong/.test(url.pathname) ? json({}, 404) : new Response(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:a\r\nDTSTART:${d}\r\nSUMMARY:Dentist\\, upstairs\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`, { headers: { 'Content-Type': 'text/calendar' } }); }
    if (url.host === 'api.github.com') return json({ items: [{ full_name: 'ada/tiny-helper', html_url: 'https://github.com/ada/tiny-helper', description: 'A small <b>helper</b>', stargazers_count: 4321, language: 'Python', created_at: new Date(now() - 3 * DAY).toISOString() }, { full_name: 'x/y', html_url: 'javascript:alert(1)', stargazers_count: 9 }] });
    if (url.host === 'www.googleapis.com') {
      if (head.get('x-goog-api-key') !== 'yt-test-key') return json({ error: { code: 400, errors: [{ reason: 'badRequest' }], details: [{ reason: 'API_KEY_INVALID' }] } }, 400); if (url.pathname.endsWith('/videos')) return json({ items: [{ id: 'x' }] });
      if (url.pathname.endsWith('/search')) return json({ items: [1, 2, 3, 1].map((n, i) => ({ id: { videoId: 'vid0000000' + i }, snippet: { channelId: 'UC' + String(n).repeat(22), title: `Fact ${n} &amp; more` } })) });
      return json({ items: [[1, 12, 5400000, 21000], [2, 800, 90000000, 1000000], [3, 25, 9100000, 40000]].map(([n, v, w, s]) => ({ id: 'UC' + String(n).repeat(22), snippet: { title: `Channel ${n}`, publishedAt: '2026-11-02T00:00:00Z' }, statistics: { videoCount: String(v), viewCount: String(w), subscriberCount: String(s), hiddenSubscriberCount: false } })) });
    }
    if (url.host === 'himalayas.app') return json({ jobs: p.get('page') === '1' ? [
      { title: 'Remote Nurse Advisor', companyName: 'Care Co', locationRestrictions: ['Ghana', 'Nigeria'], pubDate: now() / 1000 - 3600, expiryDate: now() / 1000 + 9e6, applicationLink: 'https://himalayas.app/companies/care/jobs/1', description: '<p>Answer calls &amp; help patients.</p><script>bad()</script>', minSalary: 30000, maxSalary: 40000, currency: 'USD' },
      { title: 'Nurse Trainer', companyName: 'Learn Co', locationRestrictions: [], pubDate: now() / 1000 - 5 * 86400, applicationLink: 'https://himalayas.app/companies/learn/jobs/2', description: 'Teach nursing.' }, { title: 'Old Nurse Job', companyName: 'Old Co', pubDate: now() / 1000 - 20 * 86400, applicationLink: 'https://himalayas.app/companies/old/jobs/3', description: 'x' },
      { title: 'Expired Nurse Job', companyName: 'Gone Co', pubDate: now() / 1000 - 86400, expiryDate: now() / 1000 - 60, applicationLink: 'https://himalayas.app/x', description: 'x' }, { title: 'Bad Link Nurse', companyName: 'Evil', pubDate: now() / 1000, applicationLink: 'javascript:alert(1)', description: 'x' }] : [] });
    if (/arbeitnow/.test(url.host)) return json({ data: p.get('page') === '1' ? [{ title: 'Ward Nurse', company_name: 'City Hospital', location: 'London', remote: false, url: `https://${url.host}/jobs/a`, tags: [], created_at: now() / 1000 - 7200, description: 'Care for people.' }, { title: 'Accountant', company_name: 'Sums', location: 'London', remote: false, url: `https://${url.host}/jobs/b`, tags: [], created_at: now() / 1000, description: 'Work next to a nurse.' }, { title: 'Nurse in Paris', company_name: 'Elsewhere', location: 'Paris', remote: false, url: 'https://www.arbeitnow.fr/jobs/c', tags: [], created_at: now() / 1000, description: 'x' }] : [] });
    return json({ error: 'nobody here' }, 404);
  };
  // The same rules as the real database: see supabase/schema.sql.
  const session = u => { const access = randomUUID(), refresh = randomUUID(); tokens.set(access, u.id); tokens.set(refresh, u.id); return { access_token: access, refresh_token: refresh, expires_in: 3600, user: { id: u.id, email: u.email } }; };
  function account(url, p, head, body, method) {
    const path = url.pathname, me = tokens.get((head.get('authorization') ?? '').replace('Bearer ', '')); if (!head.get('apikey')) return json({ message: 'No API key' }, 401);
    if (path === '/auth/v1/signup') { if (users.has(body.email)) return json({ error_code: 'user_already_exists' }, 422); const u = { id: randomUUID(), email: body.email, password: body.password }; users.set(u.email, u); return json(session(u)); }
    if (path === '/auth/v1/token') { if (p.get('grant_type') === 'password') { const u = users.get(body.email); return u?.password === body.password ? json(session(u)) : json({ error_code: 'invalid_credentials' }, 400); } const id = tokens.get(body.refresh_token), u = [...users.values()].find(x => x.id === id); tokens.delete(body.refresh_token); return u ? json(session(u)) : json({ error_code: 'refresh_token_not_found' }, 400); }
    if (!me) return json({ code: 'PGRST301' }, 401);
    if (path === '/auth/v1/logout') { tokens.delete(head.get('authorization').slice(7)); return new Response(null, { status: 204 }); }
    if (path === '/auth/v1/user') { [...users.values()].find(x => x.id === me).password = body.password; return json({}); }
    if (path === '/rest/v1/rpc/delete_account') { for (const [k, r] of records) if (r.user === me) records.delete(k); for (const [k, u] of users) if (u.id === me) users.delete(k); return new Response(null, { status: 204 }); }
    if (path === '/rest/v1/rpc/push') { let n = 0; for (const r of body.rows) { const k = `${me}/${r.coll}/${r.id}`, old = records.get(k); if (old && old.updated >= r.updated) continue; records.set(k, { user: me, coll: r.coll, id: r.id, updated: r.updated, deleted: r.deleted, body: r.deleted ? null : r.body, rev: ++rev }); n++; } return json(n); }
    if (path === '/rest/v1/records' && method === 'GET') return json([...records.values()].filter(r => r.user === me && r.rev > Number(p.get('rev').slice(3))).sort((a, b) => a.rev - b.rev).slice(0, Number(p.get('limit'))).map(({ user, ...r }) => r));
    return json({}, 404);
  }
  world.seen = []; world.down = false; world.records = records; return world;
}
