// Finds jobs. It runs on the server because these job sites only answer servers, or send far more than a phone needs.
// It keeps nothing, knows nothing about who is asking, and uses only free public feeds. Every job keeps its link and its source.
//   /api/jobs?q=nurse&country=GB
// Two more things can be switched on later without code: set ADZUNA_ID and ADZUNA_KEY (free, from developer.adzuna.com).
const DAY = 864e5, clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', bull: '•', hellip: '…' };
const plain = html => String(html ?? '').replace(/<(?:script|style)[\s\S]*?<\/(?:script|style)>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? (n => n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ' ')(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? ' ');
const web = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
const way = (remote, ...text) => { const t = text.join(' '); return /\bhybrid\b/i.test(t) ? 'hybrid' : remote || /\bremote\b/i.test(text[0] + ' ' + text[1]) ? 'remote' : 'onsite'; };
const stems = q => q.split(' ').filter(w => w.length > 2 && !/^(and|the|for|of|job|jobs|work)$/.test(w)).map(w => w.length > 5 ? w.slice(0, Math.max(4, w.length - 3)) : w);
/** 2: a word is in the title. 1: the description keeps coming back to it, so the job fits under another title. 0: only a passing mention. */
export const fits = (q, title, body) => { const s = stems(q), t = title.toLowerCase(), b = body.toLowerCase(); return s.some(w => t.includes(w)) ? 2 : s.length && s.every(w => b.split(w).length > 3) ? 1 : 0; };
const money = (a, b, c) => a && c ? `${c} ${Math.round(a).toLocaleString('en-GB')}${b && b !== a ? ' to ' + Math.round(b).toLocaleString('en-GB') : ''}` : '';

async function get(f, url, wait = 12_000, headers = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), wait);
  try { const r = await f(url, { signal: ctl.signal, headers: { Accept: 'application/json', 'User-Agent': 'jarvis-app', ...headers } }); if (!r.ok) throw Error(String(r.status)); return await r.json(); } finally { clearTimeout(t); }
}
const some = async list => { const r = await Promise.allSettled(list), ok = r.filter(x => x.status === 'fulfilled').map(x => x.value); if (!ok.length) throw Error('none answered'); return ok; };
const ARBEIT = { DE: 'com', GB: 'co.uk', FR: 'fr', NL: 'nl', CH: 'ch' };
const ADZUNA = 'AT AU BE BR CA CH DE ES FR GB IN IT MX NL NZ PL SG US ZA'.split(' ');
export const SOURCES = {
  himalayas: { name: 'Himalayas', link: 'https://himalayas.app/jobs', onsite: false, for: () => true, async find(f, q, cc) {
    const pages = await some([1, 2, 3].map(p => get(f, `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}${cc ? '&country=' + cc : ''}&sort=recent&page=${p}`)));
    return pages.flatMap(p => p.jobs ?? []).filter(j => !j.expiryDate || j.expiryDate * 1000 > Date.now()).map(j => { const where = j.locationRestrictions ?? [], text = plain(j.description || j.excerpt); return { title: j.title, company: j.companyName, place: where.length ? where.length > 4 ? `Remote, ${where.length} countries` : 'Remote, ' + where.join(', ') : 'Remote, anywhere', way: 'remote', link: j.applicationLink || j.guid, posted: j.pubDate * 1000, pay: money(j.minSalary, j.maxSalary, j.currency), text }; });
  } },
  arbeitnow: { name: 'Arbeitnow', link: 'https://www.arbeitnow.com', onsite: true, for: cc => !!ARBEIT[cc], async find(f, q, cc) {
    const pages = await some((cc === 'DE' ? [1, 2] : [1, 2, 3]).map(p => get(f, `https://www.arbeitnow.${ARBEIT[cc]}/api/job-board-api?page=${p}`)));
    // Each address mixes in a few jobs from the company's other countries: a job's own link says which one it belongs to.
    return pages.flatMap(p => p.data ?? []).filter(j => String(j.url).startsWith(`https://www.arbeitnow.${ARBEIT[cc]}/`)).map(j => { const text = plain(j.description); return { title: j.title, company: j.company_name, place: j.location, way: way(j.remote, String(j.title), String(j.location), text), link: j.url, posted: j.created_at * 1000, pay: '', text, strict: true }; });
  } },
  jobtech: { name: 'Arbetsförmedlingen', link: 'https://arbetsformedlingen.se/platsbanken', onsite: true, for: cc => cc === 'SE', async find(f, q) {
    const r = await get(f, `https://jobsearch.api.jobtechdev.se/search?q=${encodeURIComponent(q)}&limit=30&sort=pubdate-desc`, 25_000, { 'X-Fields': 'hits{headline,employer{name},workplace_address{municipality},webpage_url,publication_date,description{text}}' });
    return (r.hits ?? []).map(j => { const text = plain(j.description?.text); return { title: j.headline, company: j.employer?.name, place: [j.workplace_address?.municipality, 'Sweden'].filter(Boolean).join(', '), way: way(false, String(j.headline), '', text), link: j.webpage_url, posted: Date.parse(j.publication_date), pay: '', text }; });
  } },
  adzuna: { name: 'Adzuna', link: 'https://www.adzuna.com', onsite: true, for: (cc, env) => !!env.ADZUNA_ID && !!env.ADZUNA_KEY && ADZUNA.includes(cc), async find(f, q, cc, env) {
    const r = await get(f, `https://api.adzuna.com/v1/api/jobs/${cc.toLowerCase()}/search/1?app_id=${encodeURIComponent(env.ADZUNA_ID)}&app_key=${encodeURIComponent(env.ADZUNA_KEY)}&results_per_page=50&max_days_old=30&sort_by=date&what=${encodeURIComponent(q)}`);
    return (r.results ?? []).map(j => { const text = plain(j.description); return { title: plain(j.title), company: j.company?.display_name, place: j.location?.display_name, way: way(false, String(j.title), String(j.location?.display_name), text), link: j.redirect_url, posted: Date.parse(j.created), pay: '', text }; });
  } },
};
/** One search over every source that covers the country. A source that fails is named, never hidden. */
export async function search(q, cc, { fetch: f = globalThis.fetch, env = {}, now = Date.now() } = {}) {
  const use = Object.entries(SOURCES).filter(([, s]) => s.for(cc, env)), got = await Promise.allSettled(use.map(([, s]) => s.find(f, q, cc, env))), seen = new Set(), jobs = [];
  use.forEach(([, s], i) => { for (const j of got[i].value ?? []) {
    const fit = fits(q, String(j.title), j.text); if (!fit && j.strict) continue;   // the others were already searched by the source
    const link = web(j.link), title = clip(j.title, 200), posted = Number.isFinite(j.posted) ? Math.min(j.posted, now) : 0, key = `${title}|${clip(j.company, 120)}|${clip(j.place, 160)}`.toLowerCase();
    if (!link || !title || !posted || now - posted > 60 * DAY || seen.has(key)) continue; seen.add(key);
    jobs.push({ title, company: clip(j.company, 120), place: clip(j.place, 160), way: j.way, link, posted, pay: clip(j.pay, 60), text: clip(j.text, 500), source: s.name, fit });
  } });
  jobs.sort((a, b) => b.fit - a.fit || b.posted - a.posted);
  return { jobs: jobs.slice(0, 120), sources: use.map(([, s], i) => ({ name: s.name, link: s.link, onsite: s.onsite, ok: got[i].status === 'fulfilled' })), at: now };
}
export const tidyQuery = q => String(q ?? '').toLowerCase().replace(/[^\p{L}\p{N}+#. -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
export const GET = request => answer(request, { env: process.env });
export async function answer(request, opts) {
  const p = new URL(request.url).searchParams, q = tidyQuery(p.get('q')), cc = p.get('country') ?? '', send = (status, body, cache) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' } });
  // Only the exact form the page sends, so that odd addresses can't get round the cache.
  if (q.length < 2 || p.get('q') !== q || !/^(?:[A-Z]{2})?$/.test(cc) || [...p.keys()].join() !== 'q,country') return send(400, { error: 'Ask for q and country.' }, 'public, max-age=3600');
  const r = await search(q, cc, opts), ok = r.sources.some(s => s.ok);
  return send(ok ? 200 : 502, ok ? r : { error: 'No job site answered.' }, ok && r.sources.every(s => s.ok) ? 'public, max-age=600, s-maxage=21600, stale-while-revalidate=43200' : 'public, max-age=0, s-maxage=120');
}
