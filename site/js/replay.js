// "Trade it myself": the sums behind trading past candles by hand. No page and no network, so the tests can check it.
// The person buys or sells at the price the last candle closed at. Later candles then decide how it ends.
import { COSTS, FRAMES, hasDay } from './trade.js';
import { push, vwap, levels, delta, DAY } from './flow.js';
/** Fake dollars lost when the stop is hit, before costs. Every trade risks the same, so they can be compared. */
export const RISK = 10;
/** Only older prices. Newer ones stay unseen, so that rules written from these trades can be tested on them later. */
export const FIRST = '2021-01-01', LAST = '2024-12-31';
export const DAYLIKE = Object.keys(FRAMES).filter(f => f !== '1d');
export function randomDay(rnd = Math.random) { const a = Date.parse(FIRST), b = Date.parse(LAST) - 13 * DAY; return new Date(a + Math.floor(rnd() * ((b - a) / DAY)) * DAY).toISOString().slice(0, 10); }

/** What is wrong with a ticket, or '' when it can be placed. */
export function wrong({ side, entry, stop, target }) {
  const k = side === 'long' ? 1 : -1; if (![entry, stop, target].every(v => Number.isFinite(v) && v > 0)) return 'Type a stop price and a target price.';
  if (k * (entry - stop) <= 0) return `The stop must be ${k > 0 ? 'below' : 'above'} the price now.`; if (k * (target - entry) <= 0) return `The target must be ${k > 0 ? 'above' : 'below'} the price now.`;
  if (Math.abs(entry - stop) / entry < .0002) return 'The stop is too close to the price now.'; return '';
}
/** A first guess the person can change: just past the last five candles, and twice as far for the target. */
export function suggest(c, side) { const k = side === 'long' ? 1 : -1, entry = c.at(-1).c, five = c.slice(-5), far = k > 0 ? Math.min(...five.map(b => b.l)) : Math.max(...five.map(b => b.h)), gap = Math.max(Math.abs(entry - far), entry * .001); return { entry, stop: entry - k * gap, target: entry + k * gap * 2 }; }
/** One more candle. null while the trade is still open. The stop counts first, and a jump past it gets the worse price. */
export function step(pos, bar) {
  const k = pos.side === 'long' ? 1 : -1;
  if (k * ((k > 0 ? bar.l : bar.h) - pos.stop) <= 0) return { exit: k * (bar.o - pos.stop) < 0 ? bar.o : pos.stop, why: 'stop' };
  if (k * ((k > 0 ? bar.h : bar.l) - pos.target) >= 0) return { exit: pos.target, why: 'target' }; return null;
}
/** What a trade made in fake dollars with one kind of cost. 'none' is the result before costs. */
export function made(t, costs = 'none') { const k = t.side === 'long' ? 1 : -1, size = RISK / Math.abs(t.entry - t.stop), { fee, slip } = COSTS[costs]; return k * (t.exit - t.entry) * size - (t.entry + t.exit) * size * (fee + slip); }
/** What the order flow showed at the last closed candle. The day's levels are from before that candle, as in the rules. */
export function saw(c, frame) {
  const i = c.length - 1, l = hasDay(frame) ? levels(c)(i - 1) : null, w = hasDay(frame) ? vwap(c)[i] : null, p = c[i].c;
  return { push: Math.round(push(c[i])), cvd: Math.sign(c.slice(-12).reduce((s, k) => s + delta(k), 0)), vwap: w ? Math.sign(p - w) : 0, value: l ? p > l.vah ? 1 : p < l.val ? -1 : 0 : null };
}
const HABITS = [
  ['The candle\'s delta agreed with you', (s, k) => k * s.push >= 5], ['The candle\'s delta was against you', (s, k) => k * s.push <= -5], ['CVD agreed with you', (s, k) => k * s.cvd > 0], ['CVD was against you', (s, k) => k * s.cvd < 0],
  ['Price was on your side of the VWAP', (s, k) => k * s.vwap > 0], ['Price was on the other side of the VWAP', (s, k) => k * s.vwap < 0], ['Inside the value area', s => s.value === 0], ['Above the value area', s => s.value === 1], ['Below the value area', s => s.value === -1]];
/** How the trades did, split by what the order flow showed when they were taken. */
export function habits(trades, costs) { return HABITS.map(([name, f]) => { const l = trades.filter(t => t.saw && f(t.saw, t.side === 'long' ? 1 : -1)); return { name, n: l.length, won: l.filter(t => made(t, costs) > 0).length, each: l.length ? l.reduce((a, t) => a + made(t, costs), 0) / l.length : 0 }; }).filter(x => x.n); }
/** The trades as a table that opens in any spreadsheet. */
export function sheet(list) { return [['coin', 'candle', 'side', 'in (UTC)', 'out (UTC)', 'entry', 'stop', 'target', 'exit', 'ended by', 'delta %', 'CVD', 'VWAP', 'value area', 'before costs', 'with spread', 'with exchange fee', 'note'],
  ...list.map(({ coin, frame, trade: t, note }) => [coin, frame, t.side, new Date(t.in).toISOString(), new Date(t.out).toISOString(), t.entry, t.stop, t.target, t.exit, t.why, t.saw?.push ?? '', t.saw?.cvd ?? '', t.saw?.vwap ?? '', t.saw?.value ?? '', ...['none', 'spread', 'exchange'].map(c => made(t, c).toFixed(2)), note])].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""').replace(/^(?=[=+@]|-\D)/, '\'')}"`).join(',')).join('\r\n'); }
