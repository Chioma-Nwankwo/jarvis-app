// Charts drawn as SVG, with words and numbers kept as normal text beside them. Every chart has a table under it with the same data.
import { h } from './ui.js';
const NS = 'http://www.w3.org/2000/svg', W = 1000, H = 300;
const el = (tag, props) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); return e; };
const line = (x1, y1, x2, y2, cls) => el('line', { x1, y1, x2, y2, class: cls });
/** The frame: marks that stretch to fit, labels that don't, and a line of text that follows the pointer. */
function plot({ n, label, marks, side, foot, read, rest }) {
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': label }), cross = line(0, 0, 0, H, 'cross'), says = h('p.small.says', null, rest);
  cross.setAttribute('visibility', 'hidden'); svg.append(...side.map(s => line(0, s.y, W, s.y, 'grid')), ...marks, cross);
  const names = h('div.ticks', { 'aria-hidden': 'true' }, side.map(s => { const e = h('span', { class: s.cls }, s.text); e.style.top = `${(s.at ?? s.y) / H * 100}%`; return e; }));
  const move = e => { const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - b.left) / b.width * n))), x = (i + .5) * W / n; cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible'); says.textContent = read(i); };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); says.textContent = rest; });
  return h('div.plot', null, svg, names, h('p.foot', { 'aria-hidden': 'true' }, foot.map(t => h('span', null, t))), says);
}
export const table = (heads, rows, name = 'Show the numbers') => h('details', null, h('summary', null, name), h('div.scroll', null, h('table', null, h('thead', null, h('tr', null, heads.map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, rows.map(r => h('tr', null, r.map(c => h('td', null, String(c)))))))));
const ends = l => [l[0]?.label, l[Math.floor(l.length / 2)]?.label, l.at(-1)?.label].filter(Boolean);
/** One bar per day. list: [{label, value}]. */
export function columns(list, { label, unit }) {
  const top = Math.max(4, ...list.map(d => d.value)), step = W / list.length, y = v => H - v / top * (H - 14), half = Math.round(top / 2);
  const marks = list.filter(d => d.value).map(d => el('rect', { x: list.indexOf(d) * step + step * .14, width: step * .72, y: y(d.value), height: H - y(d.value), class: 'bar' }));
  return h('figure.chart', null, plot({ n: list.length, label, marks, side: [{ y: y(top), text: String(top) }, { y: y(half), text: String(half) }, { y: H, text: '0' }], foot: ends(list), read: i => `${list[i].label}: ${list[i].value} ${unit}`, rest: `${list.reduce((a, d) => a + d.value, 0)} ${unit} in all` }), table(['Day', unit[0].toUpperCase() + unit.slice(1)], list.map(d => [d.label, d.value])));
}
/** Scores out of 10, in the order they happened. */
export function scoreLine(list, { label }) {
  const step = W / list.length, x = i => (i + .5) * step, y = v => H - 8 - (v - 1) / 9 * (H - 16), pts = list.map((d, i) => `${x(i)},${y(d.value)}`).join(' ');
  return h('figure.chart', null, plot({ n: list.length, label, marks: [el('polyline', { points: pts, class: 'line' }), ...list.map((d, i) => line(x(i), y(d.value), x(i), y(d.value), 'dot'))], side: [10, 5, 1].map(v => ({ y: y(v), text: String(v) })), foot: ends(list), read: i => `${list[i].label}: ${list[i].value} out of 10`, rest: `Latest: ${list.at(-1).value} out of 10` }), table(['Day', 'Score'], list.map(d => [d.label, d.value])));
}
export const price = v => v.toLocaleString('en-GB', { maximumFractionDigits: v < 10 ? 4 : v < 1000 ? 2 : 0 });
const stampOf = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Labels that would sit on top of each other are pushed apart. `gap` is in the picture's own units. */
export function apart(list, gap = 21) {
  const l = list.sort((a, b) => a.y - b.y).map(s => ({ ...s, at: s.y })); l.forEach((s, i) => { s.at = Math.max(s.at, i ? l[i - 1].at + gap : 6); });
  let floor = H - 4; for (const s of [...l].reverse()) { s.at = Math.min(s.at, floor); floor = s.at - gap; } return l;
}
/** Candles, and a trade drawn on them when there is one: where it got in and out, its stop and its target. flow: {vwap, vah, val, poc, rows} adds the day's levels. */
export function candles(c, t, { flow = null, small = false } = {}) {
  const must = [...c.flatMap(k => [k.h, k.l]), ...(t ? [t.entry, t.exit, t.stop, t.target] : [])]; let lo = Math.min(...must), hi = Math.max(...must); const room = (hi - lo) * .6, near = v => v >= lo - room && v <= hi + room;
  const extra = flow ? [['VAH', flow.vah, 'value'], ['VAL', flow.val, 'value'], ['POC', flow.poc, 'poc']].filter(([, v]) => near(v)) : []; for (const [, v] of extra) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = (hi - lo) * .05 || 1, y = v => (hi + pad - v) / (hi - lo + 2 * pad) * H, step = W / c.length, at = time => { let i = c.findIndex(k => k.t >= time); return ((i < 0 ? c.length - 1 : i) + .5) * step; }, marks = [];
  for (const r of flow?.rows ?? []) { const top = Math.max(0, y(r.high)), low = Math.min(H, y(r.low)); if (low > top) marks.push(el('rect', { x: 0, width: Math.max(1, r.of * W * .25), y: top, height: Math.max(.5, low - top - 1), class: 'prof' })); }
  marks.push(...c.flatMap((k, i) => { const up = k.c >= k.o ? 'up' : 'down', x = (i + .5) * step; return [line(x, y(k.h), x, y(k.l), up), el('rect', { x: x - step * .32, width: step * .64, y: y(Math.max(k.o, k.c)), height: Math.max(1, Math.abs(y(k.o) - y(k.c))), class: up })]; }));
  for (const [, v, cls] of extra) marks.push(line(0, y(v), W, y(v), cls));
  // The VWAP starts again each day, so each day is its own line. Where it leaves the picture, the line stops.
  let run = []; const draw = () => { if (run.length > 1) marks.push(el('polyline', { points: run.join(' '), class: 'line' })); run = []; };
  if (flow) { c.forEach((k, i) => { const v = flow.vwap[i], ok = v !== null && y(v) >= 0 && y(v) <= H; if (!ok || (i && Math.floor(k.t / 864e5) !== Math.floor(c[i - 1].t / 864e5))) draw(); if (ok) run.push(`${(i + .5) * step},${y(v)}`); }); draw(); }
  if (t) marks.push(el('rect', { x: at(t.in), width: Math.max(2, at(t.out) - at(t.in)), y: 0, height: H, class: 'held' }), line(0, y(t.stop), W, y(t.stop), 'stop'), line(0, y(t.target), W, y(t.target), 'target'), line(at(t.in), y(t.entry), at(t.out), y(t.exit), 'path'), line(at(t.in), y(t.entry), at(t.in), y(t.entry), 'dot'), line(at(t.out), y(t.exit), at(t.out), y(t.exit), 'dot'));
  const last = flow?.vwap.findLast(v => v !== null), side = apart([...(t ? [{ v: t.target, text: `Target ${price(t.target)}`, cls: 'target' }, { v: t.entry, text: `In ${price(t.entry)}` }, { v: t.stop, text: `Stop ${price(t.stop)}`, cls: 'stop' }] : [{ v: c.at(-1).c, text: `Now ${price(c.at(-1).c)}` }]), ...extra.map(([n, v]) => ({ v, text: `${n} ${price(v)}`, cls: 'level' })), ...(last && y(last) >= 0 && y(last) <= H ? [{ v: last, text: `VWAP ${price(last)}`, cls: 'level' }] : [])].map(s => ({ ...s, y: y(s.v) })));
  return h('figure.chart.candles', { class: small ? 'chart candles small' : 'chart candles' }, plot({ n: c.length, label: t ? `Candles around the trade. In at ${price(t.entry)}, out at ${price(t.exit)}.` : `Candles up to ${stampOf(c.at(-1).t)}. The last closed at ${price(c.at(-1).c)}.`, marks, side, foot: [stampOf(c[0].t), stampOf(c.at(-1).t)], read: i => `${stampOf(c[i].t)}: opened ${price(c[i].o)}, high ${price(c[i].h)}, low ${price(c[i].l)}, closed ${price(c[i].c)}`, rest: t ? 'The shaded part is when the trade was open.' : 'Touch or point at a candle to read it.' }));
}
const coins = v => Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-GB') : v.toFixed(Math.abs(v) < 1 ? 3 : 1), signed = v => `${v < 0 ? '−' : '+'}${coins(Math.abs(v))}`;
/** Two strips under the candles: who pushed in each candle (delta), and the running total (CVD). */
export function pushes(c, deltas, total, coin) {
  const step = W / c.length, top = Math.max(...deltas.map(Math.abs), 1e-9), y = v => H / 2 - v / top * (H / 2 - 6), lo = Math.min(...total), hi = Math.max(...total), z = v => H - 10 - (v - lo) / (hi - lo || 1) * (H - 20);
  const strip = (title, o) => h('figure.chart.candles.strip', null, h('figcaption', null, title), plot({ n: c.length, foot: [], rest: '', ...o }));
  return [strip('Delta: buying minus selling in each candle', { label: 'Delta in each candle', marks: [line(0, H / 2, W, H / 2, 'base'), ...deltas.map((v, i) => el('rect', { x: (i + .16) * step, width: step * .68, y: Math.min(y(v), H / 2), height: Math.max(1, Math.abs(y(v) - H / 2)), class: v >= 0 ? 'up' : 'down' }))], side: [{ y: 20, text: `${signed(top)} ${coin}` }, { y: H - 20, text: `${signed(-top)} ${coin}` }], read: i => `${stampOf(c[i].t)}: ${signed(deltas[i])} ${coin}` }),
    strip('CVD: the running total of delta', { label: 'Running total of delta', marks: [el('polyline', { points: total.map((v, i) => `${(i + .5) * step},${z(v)}`).join(' '), class: 'total' })], side: [{ y: z(total.at(-1)), text: `${signed(total.at(-1))} ${coin}` }], read: i => `${stampOf(c[i].t)}: ${signed(total[i])} ${coin} so far` })];
}
/** One candle opened up: selling on the left, buying on the right, at each price. */
export function prints(f, coin) {
  const top = Math.max(...f.rows.flatMap(r => [r.sell, r.buy])), bar = (v, cls) => { const i = h('i', { class: cls }); i.style.width = `${v / top * 62}%`; return i; }, busy = f.rows.reduce((a, r) => r.sell + r.buy > a.sell + a.buy ? r : a);
  return h('div.scroll', null, h('table.prints', null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, `Sold (${coin})`), h('th', { scope: 'col' }, 'Price'), h('th', { scope: 'col' }, `Bought (${coin})`))), h('tbody', null, f.rows.map(r => h('tr', { class: r === busy ? 'busy' : null }, h('td', null, h('span', null, coins(r.sell), bar(r.sell, 'sold'))), h('th', { scope: 'row' }, price(r.p)), h('td', null, h('span', null, bar(r.buy, 'bought'), coins(r.buy))))))));
}
/** How the fake money went up and down. */
export function worth(curve, from, to, start) {
  const every = Math.max(1, Math.ceil(curve.length / 400)), v = curve.filter((_, i) => i % every === 0 || i === curve.length - 1), lo = Math.min(start, ...v), hi = Math.max(start, ...v), pad = (hi - lo) * .06 || 1, y = k => (hi + pad - k) / (hi - lo + 2 * pad) * H, when = i => new Date(from + (to - from) * i / Math.max(1, v.length - 1)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), gaps = [hi, start, lo].filter((k, i, l) => l.findIndex(o => Math.abs(y(o) - y(k)) < 30) === i);
  return h('figure.chart', null, plot({ n: v.length, label: 'The value of the fake money over the test', marks: [line(0, y(start), W, y(start), 'base'), el('polyline', { points: v.map((k, i) => `${(i + .5) * W / v.length},${y(k)}`).join(' '), class: 'line' })], side: gaps.map(k => ({ y: y(k), text: '$' + Math.round(k).toLocaleString('en-GB') })), foot: [when(0), when(v.length - 1)], read: i => `${when(i)}: $${Math.round(v[i]).toLocaleString('en-GB')}`, rest: `Started with $${start.toLocaleString('en-GB')} of fake money` }));
}
