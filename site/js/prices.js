// Real past prices for practice trading, from Binance's public data address. No account, no key, and nothing can be ordered there.
import { PLACES, getJson } from './places.js';
import { FRAMES } from './trade.js';
/** On a patchy connection one download can get stuck while the next is quick, so a stuck one is dropped and asked for again, with more time. */
async function ask(url, opts) {
  for (const wait of [15_000, 30_000, 45_000]) try { return await getJson(url, { name: 'the price service', wait, ...opts }); } catch (e) { if (e.plain || e.stopped || wait === 45_000) throw e; }
}
const page = async (coin, frame, extra, opts) => (await ask(`${PLACES.prices}/api/v3/klines?symbol=${coin}USDT&interval=${frame}&limit=1000${extra}`, opts)).map(k => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], b: +k[9], q: +k[7], end: k[6] }));
/** Keeps finished candles only, in order, once each. */
export const tidy = (list, now = Date.now()) => [...new Map(list.filter(c => c.end < now && [c.o, c.h, c.l, c.c].every(v => v > 0)).map(c => [c.t, c])).values()].sort((a, b) => a.t - b.t);
/** The newest n finished candles. */
export async function latest(coin, frame, n, opts) {
  const ms = FRAMES[frame].ms, now = Date.now(), pages = Math.ceil(n / 1000);
  const all = await Promise.all(Array.from({ length: pages }, (_, i) => page(coin, frame, `&endTime=${now - i * 1000 * ms}`, opts)));
  return tidy(all.flat()).slice(-n);
}
/** Finished candles from one time to another, at most `max`. */
export async function between(coin, frame, from, to, max, opts) {
  const ms = FRAMES[frame].ms, end = Math.min(to, from + max * ms, Date.now()), starts = []; for (let t = from; t < end; t += 1000 * ms) starts.push(t);
  return tidy((await Promise.all(starts.map(t => page(coin, frame, `&startTime=${t}&endTime=${Math.min(end, t + 1000 * ms - 1)}`, opts)))).flat());
}
/** Every trade inside one candle, a minute at a time: [{p, q, sell}]. Only for candles of up to 15 minutes, because there are thousands. */
export async function inside(coin, from, ms, opts) {
  const minute = async t => { const out = []; let next = `&startTime=${t}&endTime=${t + 59_999}`;
    for (let n = 0; n < 12; n++) { const got = await ask(`${PLACES.prices}/api/v3/aggTrades?symbol=${coin}USDT&limit=1000${next}`, opts), mine = got.filter(x => x.T < t + 6e4); out.push(...mine); if (got.length < 1000 || mine.length < got.length) return out; next = `&fromId=${got.at(-1).a + 1}`; }
    throw Error('That candle was too busy to open up here.'); };
  // m: the buyer was waiting, so the seller did the pushing.
  return (await Promise.all(Array.from({ length: Math.round(ms / 6e4) }, (_, i) => minute(from + i * 6e4)))).flat().map(x => ({ p: +x.p, q: +x.q, sell: x.m }));
}
