// Order flow sums: who was pushing, buyers or sellers, and where most of the day's trading happened. Plain maths, no page, no network.
// Candles carry v (volume), b (the part bought at the asking price) and q (money traded). A day starts at 00:00 UTC.
export const DAY = 864e5, ROWS = 24, SHARE = .7;
const dayOf = t => Math.floor(t / DAY);
/** Buying minus selling, in coins. */
export const delta = k => 2 * k.b - k.v;
/** The same as a share of the candle's volume, in percent: 100 is all buying, -100 all selling. */
export const push = k => k.v > 0 ? delta(k) / k.v * 100 : 0;
/** Where candle i's day begins in the list, or -1 when the list starts part-way through that day, so its levels can't be known. */
function starts(c) { const out = []; let a = -1; c.forEach((k, i) => { if (!i || dayOf(k.t) !== dayOf(c[i - 1].t)) a = i || k.t % DAY === 0 ? i : -1; out.push(a); }); return out; }
/** The volume profile of candles a to i: 24 rows from the low to the high, each candle's volume spread evenly over the prices it covered. */
export function profile(c, a, i) {
  let low = Infinity, high = -Infinity; for (let k = a; k <= i; k++) { low = Math.min(low, c[k].l); high = Math.max(high, c[k].h); } if (!(high > low)) return null;
  const step = (high - low) / ROWS, vol = Array(ROWS).fill(0), row = p => Math.max(0, Math.min(ROWS - 1, Math.floor((p - low) / step)));
  for (let k = a; k <= i; k++) { const { l, h, v } = c[k], x = row(l), y = row(h); if (x === y) { vol[x] += v; continue; } for (let r = x; r <= y; r++) vol[r] += v * Math.max(0, Math.min(h, low + (r + 1) * step) - Math.max(l, low + r * step)) / (h - l); }
  const all = vol.reduce((s, v) => s + v, 0); if (!all) return null;
  // The value area grows from the busiest row, towards the busier side, until it holds 70% of the volume.
  const top = vol.indexOf(Math.max(...vol)); let lo = top, hi = top, held = vol[top];
  while (held < SHARE * all && (lo > 0 || hi < ROWS - 1)) { const down = lo > 0 ? vol[lo - 1] : -1, up = hi < ROWS - 1 ? vol[hi + 1] : -1; if (up >= down) held += vol[++hi]; else held += vol[--lo]; }
  return { rows: vol.map((v, r) => ({ low: low + r * step, high: low + (r + 1) * step, of: v / vol[top] })), poc: low + (top + .5) * step, val: low + lo * step, vah: low + (hi + 1) * step };
}
/** The day's average price so far, weighted by volume (VWAP), at each candle's close. null where the day's start is missing. */
export function vwap(c) {
  const from = starts(c); let money = 0, coins = 0;
  return c.map((k, i) => { if (from[i] < 0) return null; if (from[i] === i) money = coins = 0; money += k.q; coins += k.v; return coins ? money / coins : null; });
}
/** The levels as they stood when candle i closed. */
export function levels(c) { const from = starts(c), kept = new Map(); return i => { if (i < 0 || from[i] < 0) return null; if (!kept.has(i)) kept.set(i, profile(c, from[i], i)); return kept.get(i); }; }
export const sameDay = (c, i) => i > 0 && dayOf(c[i].t) === dayOf(c[i - 1].t);
/** Is there enough of the day before candle i for its levels to mean anything? At least an hour, and four candles. */
export const settled = (c, i) => sameDay(c, i) && c[i].t % DAY >= Math.max(36e5, 4 * (c[i].t - c[i - 1].t));
/** Running total of buying minus selling (CVD), from the first candle given. */
export const cvd = c => { let sum = 0; return c.map(k => sum += delta(k)); };

/** One candle opened up: how much was sold and bought at each price. trades: [{p, q, sell}]. About 16 rows, in round steps. */
export function footprint(trades) {
  if (!trades.length) return null;
  let low = Infinity, high = -Infinity; for (const t of trades) { low = Math.min(low, t.p); high = Math.max(high, t.p); }
  const raw = Math.max((high - low) / 16, high * 1e-6), ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(k => k * ten).find(s => s >= raw * .999), first = Math.floor(low / step), rows = Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => ({ p: (first + i) * step, sell: 0, buy: 0 }));
  for (const t of trades) { const r = rows[Math.floor(t.p / step) - first]; if (t.sell) r.sell += t.q; else r.buy += t.q; }
  return { step, rows: rows.reverse(), sell: rows.reduce((s, r) => s + r.sell, 0), buy: rows.reduce((s, r) => s + r.buy, 0) };
}
