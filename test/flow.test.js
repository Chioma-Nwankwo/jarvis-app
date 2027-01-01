// Order flow: the sums must be right, and no level may know anything the trader could not have known.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { delta, push, cvd, vwap, levels, profile, footprint, DAY } from '../site/js/flow.js';
import { run, cleanStrategy, warmUp, say } from '../site/js/trade.js';
import { between, inside } from '../site/js/prices.js';
import { apart } from '../site/js/chart.js';
import { fakeWorld } from '../tools/fake-world.mjs';
const M15 = 9e5, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
const k = (i, o, h, l, c, v = 10, b = 5) => ({ t: i * M15, o, h, l, c, v, b, q: v * (h + l) / 2 });

test('delta, push and CVD', () => { const c = [k(0, 1, 2, 1, 2, 10, 8), k(1, 1, 2, 1, 2, 10, 1)]; assert.equal(delta(c[0]), 6); assert.equal(push(c[1]), -80); assert.deepEqual(cvd(c), [6, -2]); assert.equal(push(k(0, 1, 1, 1, 1, 0, 0)), 0); });
test('the VWAP is money over coins, starts again each day, and is unknown for a day whose start is missing', () => {
  const c = [k(0, 10, 12, 8, 11, 10), k(1, 11, 21, 19, 20, 30)], v = vwap(c); near(v[0], 10); near(v[1], (100 + 600) / 40);
  const days = [k(95, 10, 12, 8, 11), k(96, 50, 52, 48, 51)]; assert.deepEqual(vwap(days), [null, 50]); assert.equal(levels(days)(0), null);
});
test('the value area holds at least 70% of the volume around the busiest price', () => {
  const c = [k(0, 100, 124, 100, 110, 24), k(1, 110, 112.9, 110.1, 112, 100)], p = profile(c, 0, 1), sum = l => l.reduce((a, r) => a + r.of, 0);
  assert.equal(p.rows.length, 24); assert.ok(p.poc > 110 && p.poc < 113); assert.ok(p.val >= 109 && p.vah <= 114);
  assert.ok(sum(p.rows.filter(r => r.low >= p.val - 1e-9 && r.high <= p.vah + 1e-9)) >= .7 * sum(p.rows) - 1e-9);
  assert.equal(profile([k(0, 5, 5, 5, 5)], 0, 0), null);
});
test('a bounce needs the level from before the candle, a dip to it and a close back above', () => {
  const c = Array.from({ length: 101 }, (_, i) => k(i - (i > 96 ? 0 : 0), 100, 101, 99, 100.5)); const s = { coin: 'BTC', frame: '15m', side: 'long', when: [{ type: 'vwapBounce' }], exit: null, stop: 5, target: 9, risk: 1 };
  assert.equal(warmUp(s), 97); c[98] = k(98, 100.5, 101, 99.5, 100.6); assert.equal(run(c, s).open.in, 98 * M15);
  const above = c.map(x => ({ ...x, l: x.t >= 97 * M15 ? 100.2 : x.l, o: 100.5 })); assert.equal(run(above, s).open, null);
});
test('absorption: sellers push but the candle closes high', () => {
  const s = { coin: 'BTC', frame: '15m', side: 'long', when: [{ type: 'absorbLow', a: 20 }], exit: null, stop: 5, target: 9, risk: 1 }, flat = [...Array(25)].map((_, i) => k(i, 100, 101, 99, 100));
  const yes = [...flat]; yes[23] = k(23, 100, 101, 99, 100.8, 10, 2); assert.equal(run(yes, s).open?.in, 24 * M15); const weak = [...flat]; weak[23] = k(23, 100, 101, 99, 100.8, 10, 4.5); assert.equal(run(weak, s).open, null); const low = [...flat]; low[23] = k(23, 100, 101, 99, 99.2, 10, 2); assert.equal(run(low, s).open, null);
});
test('day levels need candles of an hour or less, and rules without a number read well', () => {
  const s = { coin: 'BTC', frame: '1h', side: 'long', when: [{ type: 'lowBounce', a: 'x' }], exit: { type: 'overHigh' }, stop: 1, target: 2, risk: 1 }; assert.deepEqual(cleanStrategy(s).when, [{ type: 'lowBounce' }]); assert.equal(cleanStrategy({ ...s, frame: '4h' }), null); assert.ok(cleanStrategy({ ...s, frame: '4h', when: [{ type: 'buyers', a: 10 }], exit: null }));
  assert.ok(!/#|undefined/.test(say({ type: 'lowBounce' }) + say({ type: 'buyers', a: 10 })));
});
test('a footprint keeps every coin, sellers apart from buyers', () => {
  const f = footprint([{ p: 100, q: 1, sell: true }, { p: 100.01, q: 2, sell: false }, { p: 131.9, q: 4, sell: true }]); near(f.sell, 5); near(f.buy, 2); assert.ok(f.rows.length >= 8 && f.rows.length <= 20); assert.ok(f.rows[0].p > f.rows.at(-1).p); assert.equal(footprint([]), null); assert.equal(footprint([{ p: 50000, q: 1, sell: true }]).rows.length, 1);
});
test('a candle\'s trades are read page after page, none twice and none from the next minute', async () => {
  const all = Array.from({ length: 2500 }, (_, i) => ({ a: i, p: '100', q: '1', T: Math.floor(i * 28), m: i % 2 === 0 })), fetch = async u => { const p = new URL(u).searchParams, from = p.has('fromId') ? all.filter(x => x.a >= Number(p.get('fromId'))) : all.filter(x => x.T >= Number(p.get('startTime')) && x.T <= Number(p.get('endTime'))); return new Response(JSON.stringify(from.slice(0, 1000))); };
  const got = await inside('BTC', 0, 6e4, { fetch }); assert.equal(got.length, all.filter(x => x.T < 6e4).length); assert.equal(got.filter(x => x.sell).length, all.filter(x => x.T < 6e4 && x.m).length);
});
test('prices bring the buy and sell volumes, and labels on a picture never overlap', async () => {
  const from = Date.now() - DAY, c = await between('BTC', '15m', from, Date.now(), 200, { fetch: fakeWorld() }); assert.ok(c.length > 90 && c.every(x => x.v > 0 && x.b >= 0 && x.b <= x.v && x.q > 0));
  const l = apart([{ y: 100 }, { y: 101 }, { y: 102 }, { y: 295 }, { y: 299 }]); assert.ok(l.every((s, i) => !i || s.at - l[i - 1].at >= 20.9)); assert.ok(l.at(-1).at <= 300 && l[0].at >= 0);
});
test('a price download that fails is asked for again, but not when the service itself says no', async () => {
  const real = fakeWorld(); let n = 0; const shaky = async (...a) => { if (++n % 2) throw Error('stuck'); return real(...a); }, from = Date.now() - DAY;
  assert.ok((await between('BTC', '15m', from, Date.now(), 200, { fetch: shaky })).length > 90); assert.equal(n, 2);
  let busy = 0; await assert.rejects(between('BTC', '15m', from, Date.now(), 200, { fetch: async () => { busy++; return new Response('', { status: 429 }); } }), /busy/); assert.equal(busy, 1);
});
