// Trading past prices by hand, what trades cost, and the US news dates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RISK, FIRST, LAST, randomDay, wrong, suggest, step, made, saw, habits, sheet } from '../site/js/replay.js';
import { run, COSTS, FEE, SLIP, START } from '../site/js/trade.js';
import { ALL, KINDS, newYork, coming, onDay } from '../site/js/usnews.js';
import { createStore, memoryBackend } from '../site/js/store.js';
import { trades } from '../site/js/pages/review.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`), M = 3e5;
const day = Array.from({ length: 60 }, (_, i) => { const o = 100 + Math.sin(i / 5), c = 100 + Math.sin((i + 1) / 5); return { t: Date.UTC(2023, 4, 2) + i * M, o, c, h: Math.max(o, c) + .1, l: Math.min(o, c) - .1, v: 10, b: c > o ? 8 : 2, q: 10 * (o + c) / 2 }; });

test('the stop counts first, and a jump past it gets the worse price', () => {
  const long = { side: 'long', entry: 100, stop: 98, target: 104 }, short = { side: 'short', entry: 100, stop: 102, target: 96 }, k = (o, h, l, c) => ({ o, h, l, c });
  assert.equal(step(long, k(100, 103, 99, 101)), null); assert.deepEqual(step(long, k(100, 105, 97, 104)), { exit: 98, why: 'stop' }); assert.deepEqual(step(long, k(95, 96, 94, 95)), { exit: 95, why: 'stop' }); assert.deepEqual(step(long, k(103, 109, 102, 108)), { exit: 104, why: 'target' });
  assert.deepEqual(step(short, k(100, 103, 95, 97)), { exit: 102, why: 'stop' }); assert.deepEqual(step(short, k(105, 106, 104, 105)), { exit: 105, why: 'stop' }); assert.deepEqual(step(short, k(97, 98, 95, 96)), { exit: 96, why: 'target' });
});
test('every trade risks the same, and costs are only ever taken away', () => {
  const t = { side: 'long', entry: 90_000, stop: 89_000, target: 92_000 }; near(made({ ...t, exit: 89_000 }), -RISK); near(made({ ...t, exit: 92_000 }), 2 * RISK); near(made({ ...t, side: 'short', stop: 91_000, exit: 88_000 }), 2 * RISK);
  // Capital.com's example: a $50 spread on one bitcoin at 90,000. Here the size is a hundredth of one, so 50 cents.
  near(made({ ...t, exit: 90_000 }, 'spread'), -.5); near(made({ ...t, exit: 90_000 }, 'exchange'), -180_000 * .01 * (FEE + SLIP)); assert.ok(made({ ...t, exit: 92_000 }, 'exchange') < made({ ...t, exit: 92_000 }, 'spread'));
});
test('a ticket must make sense, and the first guess always does', () => {
  const t = { side: 'long', entry: 100, stop: 98, target: 104 }; assert.equal(wrong(t), ''); assert.match(wrong({ ...t, stop: 101 }), /below/); assert.match(wrong({ ...t, target: 99 }), /above/); assert.match(wrong({ ...t, stop: NaN }), /Type/); assert.match(wrong({ ...t, stop: 99.999 }), /too close/); assert.match(wrong({ side: 'short', entry: 100, stop: 98, target: 96 }), /above/);
  for (let n = 6; n < 60; n++) for (const side of ['long', 'short']) assert.equal(wrong({ side, ...suggest(day.slice(0, n), side) }), '');
});
test('what the order flow showed comes only from candles that had closed', () => {
  const now = saw(day.slice(0, 40), '5m'), wild = [...day.slice(0, 40), ...day.slice(40).map(k => ({ ...k, c: 500, h: 500, v: 900 }))]; assert.deepEqual(saw(wild.slice(0, 40), '5m'), now); assert.equal(now.push, Math.round((day[39].b * 2 - 10) * 10)); assert.ok([-1, 0, 1].includes(now.value)); assert.equal(saw(day, '4h').value, null);
});
test('trades are grouped by what the order flow showed', () => {
  const t = (push, exit, side = 'long') => ({ side, entry: 100, stop: side === 'long' ? 99 : 101, exit, saw: { push, cvd: 1, vwap: -1, value: 0 } }), h = habits([t(40, 102), t(30, 99), t(-40, 98, 'short')], 'none'), by = n => h.find(x => x.name.includes(n));
  assert.deepEqual([by('delta agreed').n, by('delta agreed').won], [3, 2]); near(by('delta agreed').each, (20 - 10 + 20) / 3); assert.equal(by('CVD agreed').n, 2); assert.equal(by('delta was against'), undefined); assert.equal(by('Inside').n, 3);
});
test('random days stay in the old prices', () => { for (const r of [0, .3, .999999]) { const d = randomDay(() => r); assert.ok(d >= FIRST && d < LAST, d); } assert.equal(LAST, '2024-12-31'); });
test('the spreadsheet can\'t run a note as a formula', () => { const s = sheet([{ coin: 'BTC', frame: '5m', note: '=HYPERLINK("x")', trade: { side: 'long', in: 0, out: M, entry: 100, stop: 99, target: 102, exit: 99, why: 'stop' } }]); assert.ok(s.includes('"\'=HYPERLINK(""x"")"')); assert.ok(s.includes('"-10.00"')); });
test('a trade taken by hand keeps what was seen, and waits in Review until it is judged', () => {
  const s = createStore(memoryBackend()), t = { side: 'long', in: M, out: 2 * M, entry: 100, exit: 102, stop: 99, target: 102, pnl: 19, why: 'target', saw: { push: 40, cvd: 1, vwap: 1, value: null } };
  s.put('reviews', { id: 'mine-BTC-5m.300000', name: 'My own trade', coin: 'BTC', frame: '5m', trade: t, verdict: '', note: 'held the low', at: 1 }); const [r] = trades(s); assert.deepEqual(r.trade.saw, t.saw); assert.equal(r.review, null); assert.equal(r.note, 'held the low');
  s.put('reviews', { id: 'mine-BTC-5m.300000', verdict: 'good' }); assert.equal(trades(s)[0].review.verdict, 'good');
});
test('tests can use other costs, and the exchange fee stays the usual one', () => {
  const c = Array.from({ length: 400 }, (_, i) => { const o = 100 + 8 * Math.sin(i / 9), k = 100 + 8 * Math.sin((i + 1) / 9); return { t: i * 36e5, o, c: k, h: Math.max(o, k) + .2, l: Math.min(o, k) - .2, v: 5, b: 2, q: 500 }; }), s = { coin: 'BTC', frame: '1h', side: 'long', when: [{ type: 'upRow', a: 2 }], exit: null, stop: 2, target: 4, risk: 1 };
  const [usual, same, spread, none] = [run(c, s), run(c, s, { costs: 'exchange' }), run(c, s, { costs: 'spread' }), run(c, s, { costs: 'none' })]; assert.deepEqual(usual, same); assert.equal(none.fees, 0); assert.ok(none.worth > spread.worth && spread.worth > usual.worth); assert.ok(spread.fees > 0 && spread.fees < usual.fees); assert.deepEqual(Object.keys(COSTS), ['exchange', 'spread', 'none']); assert.equal(START, 1000);
});
test('US news dates: New York time, summer and winter, and never on a weekend', () => {
  assert.equal(new Date(newYork('2027-01-08', '08:30')).toISOString(), '2027-01-08T13:30:00.000Z'); assert.equal(new Date(newYork('2027-07-28', '14:00')).toISOString(), '2027-07-28T18:00:00.000Z');
  assert.equal(ALL.length, 68); for (const x of ALL) assert.ok(![0, 6].includes(new Date(x.at).getUTCDay()), x.kind + new Date(x.at).toISOString()); for (const k of Object.values(KINDS)) assert.match(k.link, /^https:\/\/www\.(bls|bea|federalreserve)\.gov\//);
  const now = Date.UTC(2027, 0, 2); assert.equal(coming(now)[0].kind, 'jobs'); assert.equal(coming(Date.UTC(2028, 0, 1)).length, 0); assert.deepEqual(onDay(newYork('2027-01-28', '09:00')).map(x => x.kind).sort(), ['gdp', 'pce']);
});
