// Finds small YouTube channels that are already being watched, with the person's own free YouTube key. The key goes only to Google, in a header.
// Every number is YouTube's own: its rules don't allow apps to work out new ones, so there are no averages here. Nothing is saved.
import { PLACES } from './places.js';
const WHY = { keyInvalid: 'YouTube did not accept that key. Copy it again.', API_KEY_INVALID: 'YouTube did not accept that key. Copy it again.', accessNotConfigured: 'Your key works, but "YouTube Data API v3" is not switched on for it yet. Switch it on, wait a few minutes, then try again.', quotaExceeded: 'You have used today\'s free YouTube searches. They come back at midnight, California time.', rateLimitExceeded: 'YouTube is busy. Wait a minute, then try again.' };
async function get(key, path, params, { signal, fetch: f = globalThis.fetch }) {
  let r; try { r = await f(`${PLACES.youtube}/youtube/v3/${path}?${new URLSearchParams(params)}`, { headers: { 'X-goog-api-key': key }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.any([AbortSignal.timeout(20_000), ...(signal ? [signal] : [])]) }); } catch { throw Object.assign(Error('Jarvis could not reach YouTube. Check your connection, and any ad blocker.'), { stopped: !!signal?.aborted }); }
  const j = await r.json().catch(() => ({})); if (r.ok) return j; const e = j.error ?? {}, why = [e.errors?.[0]?.reason, ...(e.details ?? []).map(d => d.reason), e.status]; throw Error(why.map(w => WHY[w]).find(Boolean) ?? (why.includes('SERVICE_DISABLED') ? WHY.accessNotConfigured : `YouTube could not answer (error ${r.status}).`));
}
export const SIZES = [30, 50, 100], clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), count = v => /^\d+$/.test(v ?? '') ? Number(v) : null;
/** Channels behind the most watched short videos about a topic from the last 90 days, kept when they have few videos. Most total views first. */
export async function niches(key, topic, most, opts = {}) {
  const s = await get(key, 'search', { part: 'snippet', type: 'video', videoDuration: 'short', q: topic, order: 'viewCount', publishedAfter: new Date(Date.now() - 90 * 864e5).toISOString().replace(/\.\d+/, ''), relevanceLanguage: 'en', maxResults: 50 }, opts);
  const hits = new Map(); for (const v of s.items ?? []) { const id = v.snippet?.channelId; if (id && /^[\w-]{11}$/.test(v.id?.videoId) && !hits.has(id)) hits.set(id, { id: v.id.videoId, title: plain(v.snippet.title) }); } if (!hits.size) return { looked: 0, list: [] };
  const c = await get(key, 'channels', { part: 'snippet,statistics', id: [...hits.keys()].join(','), maxResults: 50 }, opts);
  const list = (c.items ?? []).filter(x => /^UC[\w-]{22}$/.test(x.id)).map(x => ({ id: x.id, name: clip(x.snippet?.title, 100), since: Date.parse(x.snippet?.publishedAt) || null, videos: count(x.statistics?.videoCount), views: count(x.statistics?.viewCount), people: x.statistics?.hiddenSubscriberCount ? null : count(x.statistics?.subscriberCount), video: hits.get(x.id) })).filter(x => x.videos && x.videos < most && x.views !== null).sort((a, b) => b.views - a.views);
  return { looked: hits.size, list };
}
const plain = t => clip(t, 200).replace(/&(amp|lt|gt|quot|#39);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': '\'' })[e]);
/** Does the key work? Costs 1 of the 10,000 free units a day. */
export const check = (key, opts = {}) => get(key, 'videos', { part: 'id', chart: 'mostPopular', maxResults: 1 }, opts);
