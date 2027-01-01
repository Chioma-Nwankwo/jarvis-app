// The practice-trading engine: it must never see the future, and its money sums must be right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, cleanStrategy, RULES, rsi, score, halves, START, FEE, SLIP, warmUp, say } from '../site/js/trade.js';
import { tidy, latest, between } from '../site/js/prices.js';
import { fakeWorld } from '../tools/fake-world.mjs';
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647, HOUR = 36e5;
const market = (n, seed = 7) => { const r = rnd(seed); let p = 100; return Array.from({ length: n }, (_, i) => { const o = p, c = p = Math.max(5, p * (1 + (r() - .5) * .03)); return { t: i * HOUR, o, c, h: Math.max(o, c) * (1 + r() * .008), l: Math.min(o, c) * (1 - r() * .008) }; }).map(k => { const v = 1 + r() * 9; return { ...k, v, b: v * r(), q: v * (k.h + k.l) / 2 }; }); };
const base = { coin: 'BTC', frame: '1h', side: 'long', when: [{ type: 'upRow', a: 1 }], exit: null, stop: 2, target: 4, risk: 1 }, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('no rule looks ahead: cutting off the future, or changing it, never changes an earlier trade', () => {
  const c = market(900);
  for (const type of Object.keys(RULES)) for (const side of ['long', 'short']) {
    const s = { ...base, side, when: [{ type, ...(RULES[type][1] && { a: Math.min(RULES[type][1][0], 30) }), ...(RULES[type][2] && { b: 40 }) }], exit: { type: 'rsiAbove', a: 75 } }; if (/^rsi/.test(type)) s.when[0].a = 45;
    const all = run(c, s).trades;
    assert.ok(all.length, `${type} ${side} never trades here, so this proves nothing`);
    for (const cut of [300, 551, 777]) { const gone = c[cut].t, want = all.filter(t => t.out < gone), now = run(c.slice(0, cut), s).trades; assert.deepEqual(now, want, `${type} ${side} at ${cut}`);
      const wild = run([...c.slice(0, cut), ...market(900, 99).slice(cut).map(k => ({ ...k, o: k.o * 3, h: k.h * 3, l: k.l * 3, c: k.c * 3, v: k.v * 5, b: k.v * 4, q: k.q * 15 }))], s).trades.filter(t => t.out < gone); assert.deepEqual(wild, want, `${type} ${side} changed by the future`); }
  }
  assert.ok(run(c, base).trades.length > 30);
});
test('a trade starts at the next open, and the money adds up', () => {
  const flat = (t, o, h, l, c) => ({ t: t * HOUR, o, h, l, c }), c = [flat(0, 100, 100, 100, 100), flat(1, 100, 101, 100, 101), flat(2, 102, 102.5, 101.9, 102), flat(3, 102, 110, 102, 109), flat(4, 109, 109, 109, 109)];
  const s = { ...base, when: [{ type: 'upRow', a: 1 }] }, r = run(c, s), t = r.trades[0], entry = 102 * (1 + SLIP), size = Math.min(START * .01 / (entry * .02), START / (1 + FEE) / entry), exit = entry * 1.04 * (1 - SLIP);
  assert.equal(warmUp(s), 2); assert.equal(t.in, 2 * HOUR); assert.equal(t.why, 'target'); near(t.entry, entry); near(t.exit, exit); near(t.pnl, (exit - entry) * size - (exit + entry) * size * FEE); near(r.worth - (r.open?.pnl ?? 0), START + t.pnl);
});
test('when a candle touches both, the stop counts, and a jump past it gets the worse price', () => {
  const c = [[100, 100, 100, 100], [100, 101, 100, 101], [101, 120, 80, 101], [101, 101, 101, 101]].map(([o, h, l, k], i) => ({ t: i * HOUR, o, h, l, c: k })); assert.equal(run(c, base).trades[0].why, 'stop');
  const gap = [[100, 100, 100, 100], [100, 101, 100, 101], [101, 101, 100.5, 101], [90, 91, 89, 90]].map(([o, h, l, k], i) => ({ t: i * HOUR, o, h, l, c: k })), t = run(gap, base).trades[0]; near(t.exit, 90 * (1 - SLIP));
});
test('it never borrows, never goes below zero, and shorts mirror longs', () => {
  const c = market(1500, 3); for (const side of ['long', 'short']) { const r = run(c, { ...base, side, stop: .1, target: .3, risk: 5 }); assert.ok(Math.min(...r.curve) > 0); for (const t of r.trades) assert.ok(Math.abs(t.pnl) <= START * 3); }
  const down = market(60).map(k => k), r = run(down, { ...base, side: 'short', when: [{ type: 'downRow', a: 1 }] }); for (const t of r.trades) { assert.ok(t.stop > t.entry && t.target < t.entry); assert.equal(t.pnl > 0, t.why === 'target' || t.exit < t.entry * .997); }
});
test('a practice run only trades after it was started, and matches the same candles replayed', () => { const c = market(800), from = c[400].t + 5, r = run(c, base, { from }); assert.ok(r.trades.every(t => t.in >= from)); assert.equal(r.first, c[401].t); const later = run(c.slice(0, 600), base, { from }).trades; assert.deepEqual(r.trades.slice(0, later.length), later); });
test('rules out of range are refused, and words match the numbers', () => {
  assert.ok(cleanStrategy(base)); for (const x of [{ stop: 0 }, { risk: 9 }, { coin: 'DOGE' }, { when: [] }, { when: [{ type: 'above', a: 2.5 }] }, { when: [{ type: 'crossUp', a: 30, b: 10 }] }, { when: [{ type: 'constructor', a: 5 }] }, { exit: { type: 'x' } }, { stop: NaN }, { side: 'up' }]) assert.equal(cleanStrategy({ ...base, ...x }), null, JSON.stringify(x));
  assert.equal(say({ type: 'crossUp', a: 10, b: 30 }), 'The 10-candle average crosses above the 30-candle average');
});
test('RSI, scores and the two parts', () => { const up = Array.from({ length: 30 }, (_, i) => ({ c: 100 + i })); assert.equal(rsi(up).at(-1), 100); const s = score([{ pnl: 4 }, { pnl: -1 }, { pnl: -1 }]); assert.deepEqual([s.n, s.wins, s.losses, s.pnl, s.avgLoss], [3, 1, 2, 2, -1]); const h = halves({ first: 0, last: 100, trades: [{ in: 10, pnl: 1 }, { in: 80, pnl: -2 }] }); assert.deepEqual([h.old.pnl, h.recent.pnl], [1, -2]); });
test('prices: unfinished candles are dropped, pages join up without gaps', async () => {
  assert.equal(tidy([{ t: 1, end: 5, o: 1, h: 1, l: 1, c: 1 }, { t: 6, end: 10, o: 1, h: 1, l: 1, c: 1 }], 8).length, 1); const f = fakeWorld(), c = await latest('BTC', '1h', 2500, { fetch: f }); assert.equal(c.length, 2500); assert.ok(c.every((k, i) => !i || k.t - c[i - 1].t === HOUR)); assert.ok(c.at(-1).end < Date.now());
  const from = Date.now() - 1800 * HOUR, b = await between('ETH', '1h', from, Date.now(), 5000, { fetch: f }); assert.ok(b.length >= 1798 && b[0].t >= from && b.every((k, i) => !i || k.t - b[i - 1].t === HOUR));
});
