// Every outside address Jarvis may talk to, apart from the AI services in ai.js. The Content-Security-Policy lists the same ones.
export const PLACES = {
  jobs: '/api/jobs',                                       // our own small function: some job sites only answer servers
  calendar: '/api/calendar', trending: '/api/trending',    // the same, for Google Calendar and GitHub
  prices: 'https://data-api.binance.vision',               // public prices, no key: developers.binance.com/docs/binance-spot-api-docs/faqs/market_data_only
  news: 'https://api.gdeltproject.org',
  papers: 'https://api.crossref.org',
  tech: 'https://hn.algolia.com',
  weather: 'https://api.open-meteo.com', towns: 'https://geocoding-api.open-meteo.com',
  youtube: 'https://www.googleapis.com',                   // only with the person's own YouTube key
  sync: 'https://aesckpdgpxlfsmxbwmff.supabase.co',
};
// Made to be public. It only says which project to talk to: the database's own rules decide who can read what.
export const SYNC_KEY = 'sb_publishable_D0O7_JLRAsXtPafJY8TbGA_0FYhbdHb';

/** GET some JSON, or throw an Error with words a person can use. */
export async function getJson(url, { name, signal, wait = 20_000, fetch: f = globalThis.fetch } = {}) {
  const ctl = new AbortController(), stop = () => ctl.abort(), t = setTimeout(stop, wait); signal?.addEventListener('abort', stop, { once: true }); if (signal?.aborted) stop();
  try {
    const r = await f(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 429) throw Object.assign(Error(`${name} is busy. Wait a minute, then try again.`), { plain: true });
    if (!r.ok) throw Object.assign(Error(`${name} could not answer (error ${r.status}). Try again later.`), { plain: true });
    return await r.json();
  } catch (e) {
    if (signal?.aborted) throw Object.assign(Error('Stopped.'), { stopped: true }); if (e.plain) throw e;
    throw Error(globalThis.navigator?.onLine === false ? 'You are offline. Connect to the internet, then try again.' : e instanceof SyntaxError ? `${name} sent something Jarvis could not read. Try again in a minute.` : `Jarvis could not reach ${name}. Check your connection, and any ad blocker.`);
  } finally { clearTimeout(t); signal?.removeEventListener('abort', stop); }
}
