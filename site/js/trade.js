// The practice-trading engine: fake money only. Plain maths with no page and no network, so the tests can check it.
// It decides when a candle has closed, and buys or sells at the next candle's open, so it never uses a price it could not have known.
import { push, vwap, levels, settled, delta, DAY } from './flow.js';
export const COINS = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP'];
export const FRAMES = { '1h': { name: '1 hour', ms: 36e5, test: 5000 }, '15m': { name: '15 minutes', ms: 9e5, test: 5000 }, '5m': { name: '5 minutes', ms: 3e5, test: 8000 }, '4h': { name: '4 hours', ms: 144e5, test: 4000 }, '1d': { name: '1 day', ms: 864e5, test: 1500 } };
export const START = 1000, FEE = .001, SLIP = .0002;
/** What a trade costs, each way: a fee, and a slightly worse price. The spread is Capital.com's own Bitcoin example, $50 on $90,000, half paid going in and half coming out. */
export const COSTS = {
  exchange: { name: 'Exchange fee, like Binance', fee: FEE, slip: SLIP, words: 'an exchange takes 0.1% when you get in and again when you get out, and the price is usually a little worse (0.02%)' },
  spread: { name: 'Spread, like Capital.com', fee: 0, slip: 25 / 90_000, words: 'the broker charges no fee, but you buy a little above the price and sell a little below it: about 0.06% for a whole trade, going by Capital.com\'s own Bitcoin example. Real spreads move, and keeping a trade overnight can cost more' },
  none: { name: 'No costs, to compare', fee: 0, slip: 0, words: 'nothing is taken off. Real trades always cost something, so use this only to compare' },
};
// [words, [first number: default, lowest, highest], [second number]]. Some rules need no number.
// Order flow. "The day" starts at 00:00 UTC, and its levels are taken as they stood before the candle, so the candle can't move its own level.
const FLOW_RULES = {
  vwapUp: ['Price is above the day\'s average price (VWAP)'], vwapDown: ['Price is below the day\'s average price (VWAP)'],
  vwapBounce: ['Price dips to the VWAP and closes back above it'], vwapReject: ['Price rises to the VWAP and closes back below it'],
  lowBounce: ['Price dips to the value area low and closes back above it'], highReject: ['Price rises to the value area high and closes back below it'],
  overHigh: ['Price closes above the value area high'], underLow: ['Price closes below the value area low'],
  buyers: ['Buyers push harder: buying beats selling by #% of the volume', [10, 1, 90]], sellers: ['Sellers push harder: selling beats buying by #% of the volume', [10, 1, 90]],
  cvdUp: ['More was bought than sold over the last # candles (CVD up)', [12, 2, 400]], cvdDown: ['More was sold than bought over the last # candles (CVD down)', [12, 2, 400]],
  absorbLow: ['Sellers push by #% of the volume, but price still closes in the top half of the candle (absorption)', [10, 1, 90]], absorbHigh: ['Buyers push by #% of the volume, but price still closes in the bottom half of the candle (absorption)', [10, 1, 90]],
};
export const isFlow = type => Object.hasOwn(FLOW_RULES, type);
const DAILY = new Set(['vwapUp', 'vwapDown', 'vwapBounce', 'vwapReject', 'lowBounce', 'highReject', 'overHigh', 'underLow']);
/** The day's levels only mean something when a day has many candles. */
export const hasDay = frame => FRAMES[frame].ms <= 36e5;
export const MOST = 4;
export const RULES = {
  ...FLOW_RULES,
  above: ['Price is above its average of the last # candles', [50, 2, 400]], below: ['Price is below its average of the last # candles', [50, 2, 400]],
  crossUp: ['The #-candle average crosses above the #-candle average', [10, 2, 200], [30, 3, 400]], crossDown: ['The #-candle average crosses below the #-candle average', [10, 2, 200], [30, 3, 400]],
  rsiBelow: ['RSI (14) is below #', [30, 1, 99]], rsiAbove: ['RSI (14) is above #', [70, 1, 99]],
  breakHigh: ['Price closes above the highest price of the last # candles', [20, 2, 400]], breakLow: ['Price closes below the lowest price of the last # candles', [20, 2, 400]],
  upRow: ['# candles in a row closed up', [3, 1, 10]], downRow: ['# candles in a row closed down', [3, 1, 10]],
};
const within = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi, whole = (v, r) => Number.isInteger(v) && within(v, r[1], r[2]);
const cleanRule = r => { const d = Object.hasOwn(RULES, r?.type) ? RULES[r.type] : null; if (d && !d[1]) return { type: r.type }; if (!d || !whole(r.a, d[1]) || (d[2] && (!whole(r.b, d[2]) || r.b <= r.a))) return null; return { type: r.type, a: r.a, ...(d[2] && { b: r.b }) }; };
/** The parts that decide trades, checked. null when something is missing or out of range. */
export function cleanStrategy(s) {
  const when = (Array.isArray(s?.when) ? s.when : []).slice(0, MOST).map(cleanRule), exit = s?.exit ? cleanRule(s.exit) : null;
  if (!when.length || when.includes(null) || (s.exit && !exit) || !COINS.includes(s.coin) || !Object.hasOwn(FRAMES, s.frame) || !['long', 'short'].includes(s.side)) return null;
  if (!hasDay(s.frame) && [...when, exit].some(r => r && DAILY.has(r.type))) return null;
  if (!within(s.stop, .1, 50) || !within(s.target, .1, 100) || !within(s.risk, .1, 5)) return null;
  return { coin: s.coin, frame: s.frame, side: s.side, when, exit, stop: s.stop, target: s.target, risk: s.risk };
}
export const say = r => { let i = 0; return RULES[r.type][0].replace(/#/g, () => String(i++ ? r.b : r.a)); };
export const sameRules = (a, b) => JSON.stringify(cleanStrategy(a)) === JSON.stringify(cleanStrategy(b));

const average = (c, n) => { const out = Array(c.length).fill(null); let sum = 0; for (let i = 0; i < c.length; i++) { sum += c[i].c; if (i >= n) sum -= c[i - n].c; if (i >= n - 1) out[i] = sum / n; } return out; };
export function rsi(c, n = 14) {
  const out = Array(c.length).fill(null); let up = 0, down = 0;
  for (let i = 1; i < c.length; i++) { const d = c[i].c - c[i - 1].c, u = Math.max(d, 0), v = Math.max(-d, 0); if (i <= n) { up += u / n; down += v / n; } else { up = (up * (n - 1) + u) / n; down = (down * (n - 1) + v) / n; } if (i >= n) out[i] = up + down === 0 ? 50 : 100 * up / (up + down); }
  return out;
}
/** A rule as a test for candle i, which looks at candle i and earlier ones only. */
function tester(c, r) {
  const a = r.a;
  if (r.type === 'vwapUp' || r.type === 'vwapDown') { const w = vwap(c), k = r.type === 'vwapUp' ? 1 : -1; return i => w[i] > 0 && settled(c, i) && k * (c[i].c - w[i]) > 0; }
  if (DAILY.has(r.type)) {
    const w = /^vwap/.test(r.type) ? vwap(c) : null, at = w ? i => w[i] : (l => i => l(i)?.[/^(low|under)/i.test(r.type) ? 'val' : 'vah'] ?? null)(levels(c)), up = /Bounce$|^over/.test(r.type) ? 1 : -1, touch = /Bounce$|Reject$/.test(r.type);
    return i => { if (!settled(c, i)) return false; const p = at(i - 1); if (p === null || up * (c[i].c - p) <= 0) return false; return touch ? up * (c[i - 1].c - p) > 0 && up * ((up > 0 ? c[i].l : c[i].h) - p) <= 0 : up * (c[i - 1].c - p) <= 0; };
  }
  if (r.type === 'buyers' || r.type === 'sellers') { const k = r.type === 'buyers' ? 1 : -1; return i => i >= 0 && k * push(c[i]) >= a; }
  if (r.type === 'cvdUp' || r.type === 'cvdDown') { const k = r.type === 'cvdUp' ? 1 : -1, sum = [0]; for (const x of c) sum.push(sum.at(-1) + delta(x)); return i => i >= a - 1 && k * (sum[i + 1] - sum[i + 1 - a]) > 0; }
  if (r.type === 'absorbLow' || r.type === 'absorbHigh') { const k = r.type === 'absorbLow' ? 1 : -1; return i => i >= 0 && -k * push(c[i]) >= a && k * (c[i].c - (c[i].h + c[i].l) / 2) > 0; }
  if (r.type === 'above' || r.type === 'below') { const m = average(c, a), up = r.type === 'above'; return i => m[i] !== null && (up ? c[i].c > m[i] : c[i].c < m[i]); }
  if (r.type === 'crossUp' || r.type === 'crossDown') { const f = average(c, a), s = average(c, r.b), k = r.type === 'crossUp' ? 1 : -1; return i => i > 0 && s[i - 1] !== null && k * (f[i - 1] - s[i - 1]) <= 0 && k * (f[i] - s[i]) > 0; }
  if (r.type === 'rsiBelow' || r.type === 'rsiAbove') { const v = rsi(c), lo = r.type === 'rsiBelow'; return i => v[i] !== null && (lo ? v[i] < a : v[i] > a); }
  if (r.type === 'breakHigh') return i => { if (i < a) return false; for (let k = i - a; k < i; k++) if (c[k].h >= c[i].c) return false; return true; };
  if (r.type === 'breakLow') return i => { if (i < a) return false; for (let k = i - a; k < i; k++) if (c[k].l <= c[i].c) return false; return true; };
  const k = r.type === 'upRow' ? 1 : -1; return i => { if (i < a - 1) return false; for (let j = i - a + 1; j <= i; j++) if (k * (c[j].c - c[j].o) <= 0) return false; return true; };
}
/** How many candles the rules need before they mean anything. */
export const warmUp = s => Math.max(...[...s.when, ...(s.exit ? [s.exit] : [])].map(r => DAILY.has(r.type) ? DAY / FRAMES[s.frame].ms : /^rsi/.test(r.type) ? 100 : Math.max(r.a, r.b ?? 0))) + 1;

/** Runs the rules over closed candles [{t,o,h,l,c}], oldest first. Trades start at candle `from` (a time) or after the warm-up. */
export function run(c, s, { from = 0, costs = 'exchange' } = {}) {
  const { fee: FEE, slip: SLIP } = COSTS[costs];
  const tests = s.when.map(r => tester(c, r)), leave = s.exit ? tester(c, s.exit) : () => false, k = s.side === 'long' ? 1 : -1, trades = [], curve = []; let cash = START, pos = null, fees = 0, first = -1;
  const close = (i, price, why) => {
    const px = price * (1 - k * SLIP), fee = pos.size * px * FEE, lost = pos.size * (px + pos.entry) * SLIP, pnl = k * (px - pos.entry) * pos.size - pos.fee - fee; cash += pnl; fees += pos.fee + fee + lost;
    trades.push({ side: s.side, in: pos.t, out: c[i].t, entry: pos.entry, exit: px, stop: pos.stop, target: pos.target, pnl, why }); pos = null;
  };
  for (let i = warmUp(s); i < c.length; i++) {
    if (c[i].t < from) continue; if (first < 0) first = i;
    const bar = c[i];
    if (pos && leave(i - 1)) close(i, bar.o, 'exit rule');
    else if (!pos && cash > 1 && tests.every(f => f(i - 1))) {
      const entry = bar.o * (1 + k * SLIP), gap = entry * s.stop / 100, size = Math.min(cash * s.risk / 100 / gap, cash / (1 + FEE) / entry);   // never more than the cash it has: no borrowing
      pos = { t: bar.t, entry, size, fee: entry * size * FEE, stop: entry - k * gap, target: entry + k * entry * s.target / 100 };
    }
    if (pos) {
      // Inside one candle nobody knows which price came first, so the stop always counts first. A jump past the stop gets the worse price.
      if (k * ((k > 0 ? bar.l : bar.h) - pos.stop) <= 0) close(i, k * (bar.o - pos.stop) < 0 ? bar.o : pos.stop, 'stop');
      else if (k * ((k > 0 ? bar.h : bar.l) - pos.target) >= 0) close(i, pos.target, 'target');
    }
    curve.push(cash + (pos ? k * (bar.c - pos.entry) * pos.size - pos.fee : 0));
  }
  const last = c.at(-1), days = first < 0 ? 0 : (last.t - c[first].t) / 864e5;
  return { trades, curve, fees, days, first: first < 0 ? null : c[first].t, last: last?.t ?? null, open: pos && { side: s.side, in: pos.t, entry: pos.entry, stop: pos.stop, target: pos.target, now: last.c, pnl: k * (last.c - pos.entry) * pos.size - pos.fee },
    worth: curve.at(-1) ?? START, hold: first < 0 ? 0 : START * (1 - FEE) ** 2 * last.c / c[first].o - START, drop: deepest(curve) };
}
const deepest = curve => { let top = START, worst = 0; for (const v of curve) { top = Math.max(top, v); worst = Math.max(worst, (top - v) / top * 100); } return worst; };
export function score(trades) {
  const win = trades.filter(t => t.pnl > 0), loss = trades.filter(t => t.pnl <= 0), sum = l => l.reduce((a, t) => a + t.pnl, 0);
  return { n: trades.length, wins: win.length, losses: loss.length, rate: trades.length ? win.length / trades.length * 100 : null, pnl: sum(trades), avgWin: win.length ? sum(win) / win.length : null, avgLoss: loss.length ? sum(loss) / loss.length : null };
}
/** The oldest 70% of the time and the newest 30%, scored apart. An idea that only worked long ago shows up here. */
export function halves(r) { const cut = r.first + (r.last - r.first) * .7; return { cut, old: score(r.trades.filter(t => t.in < cut)), recent: score(r.trades.filter(t => t.in >= cut)) }; }
