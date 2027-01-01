// Real past prices for practice trading, from Binance's public data address. No account, no key, and nothing can be ordered there.
import { PLACES, getJson } from './places.js';
import { FRAMES } from './trade.js';
const NAME = 'the price service';
const page = async (coin, frame, extra, opts) => (await getJson(`${PLACES.prices}/api/v3/klines?symbol=${coin}USDT&interval=${frame}&limit=1000${extra}`, { name: NAME, ...opts })).map(k => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], end: k[6] }));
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
