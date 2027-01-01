// Looks back at closed practice trades, one at a time: the chart, what happened, and the person's own verdict.
import { h, add, fill, card, btn, toast, sure } from '../ui.js';
import { between, inside } from '../prices.js';
import { candles, pushes, prints, price } from '../chart.js';
import { FRAMES, hasDay } from '../trade.js';
import { DAY, delta, cvd, vwap, levels, footprint } from '../flow.js';
import { fake } from './trading.js';
const cash = v => `${v < 0 ? '−' : '+'}$${Math.abs(v).toFixed(2)}`, stamp = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), SAYS = { good: 'Good trade', bad: 'Bad trade', unsure: 'Not sure' }, WHY = { stop: 'It hit the stop.', target: 'It hit the target.', 'exit rule': 'The exit rule said get out.' };
const KEY = () => h('ul.levels', { 'aria-label': 'What the lines are' }, [['vwap', 'VWAP', 'the day\'s average price'], ['value', 'VAH and VAL', 'the edges of the value area'], ['poc', 'POC', 'the busiest price'], ['prof', 'Bars on the left', 'how much traded at each price that day, before the signal (estimated from the candles)']].map(([k, n, w]) => h('li', { class: 'k-' + k }, h('b', null, n), ` ${w}`)));
/** Every trade that can be reviewed: the ones from tests and practice runs, and the ones already reviewed. */
export function trades(store) {
  const done = new Map(store.list('reviews').map(r => [r.id, r])), all = new Map([...done].map(([id, r]) => [id, { id, ...r, review: r }]));
  for (const t of store.list('tests')) for (const x of t.trades) { const id = `${t.strategy}.${x.in}`; if (!all.has(id)) all.set(id, { id, name: t.name, coin: t.coin, frame: t.frame, live: t.live, trade: x }); }
  return [...all.values()].sort((a, b) => b.trade.in - a.trade.in);
}
/** The candles around a trade, with the day's levels as they stood before the candle that gave the signal. */
async function picture(t, signal) {
  const x = t.trade, ms = FRAMES[t.frame].ms, day = hasDay(t.frame), first = x.in - 40 * ms, from = day ? Math.floor(Math.min(first, x.in - ms) / DAY) * DAY : first, all = await between(t.coin, t.frame, from, x.out + 15 * ms, 1000, { signal }); if (!all.length) return null;
  const a = Math.max(0, all.findIndex(k => k.t >= first)), z = Math.min(all.length, a + 400), sig = all.findIndex(k => k.t >= x.in) - 1, p = day && sig > 0 ? levels(all)(sig - 1) : null;
  return { c: all.slice(a, z), flow: day ? { vwap: vwap(all).slice(a, z), ...p } : null };
}
const SHOW = 8;
/** Cards with a picture each. A picture is only fetched when it is about to be seen. */
function gallery(list, ctl) {
  const ul = h('ul.shots'); let n = 0;
  const eye = new IntersectionObserver(seen => { for (const e of seen) if (e.isIntersecting) { eye.unobserve(e.target); const t = e.target.trade; picture(t, ctl.signal).then(p => fill(e.target, p ? candles(p.c, t.trade, { flow: p.flow, small: true }) : h('p.small', null, 'There are no prices for that time.'))).catch(x => { if (!x.stopped) fill(e.target, h('p.small', null, x.message)); }); } }, { rootMargin: '200px' });
  const more = btn('Show more', () => next()), next = () => { for (const t of list.slice(n, n += SHOW)) { const pic = h('div.pic', null, h('p.wait', null, 'Getting the picture…')); pic.trade = t; add(ul, h('li', null, h('a.card.pickme', { href: '#/review/' + t.id }, h('span.what', null, h('span', null, h('b', null, `${t.trade.side === 'long' ? 'Bought' : 'Sold short'} ${t.coin}`), h('small', null, `${stamp(t.trade.in)} · ${t.name}${t.live ? ', practice' : ''}`)), h('span.sum', { class: t.trade.pnl > 0 ? 'sum profit' : 'sum loss' }, cash(t.trade.pnl))), pic))); eye.observe(pic); } more.hidden = n >= list.length; };
  next(); ctl.signal.addEventListener('abort', () => eye.disconnect()); return [ul, h('div', null, more)];
}
export default function review({ store, body, part, go, redraw }) {
  const all = trades(store), at = all.findIndex(t => t.id === part);
  if (part && at >= 0) return one(all[at]);
  const open = all.filter(t => !t.review), shut = all.filter(t => t.review), row = t => h('li', null, h('a', { href: '#/review/' + t.id }, h('span', null, h('b', null, `${t.coin}, ${stamp(t.trade.in)}`), h('small', null, `${t.name}${t.live ? ', practice' : ''}${t.review ? ` · ${SAYS[t.review.verdict] ?? 'Note only'}` : ''}`)), h('span.sum', { class: t.trade.pnl > 0 ? 'sum profit' : 'sum loss' }, cash(t.trade.pnl))));
  if (!all.length) return void add(body, card(h('p.big', null, 'No trades to review yet'), h('p', null, 'Build an idea in Trading and test it. Its trades then show up here.'), h('a.btn.go', { href: '#/trading' }, 'Go to Trading')), fake());
  const ctl = new AbortController(), good = shut.filter(t => t.review.verdict === 'good').length, bad = shut.filter(t => t.review.verdict === 'bad').length;
  add(body, shut.length > 0 && card(h('p.big', null, `${shut.length} reviewed: ${good} good, ${bad} bad`), h('p', null, 'A good trade followed the plan for a good reason, even if it lost. A bad one may have won by luck.')), open.length > 0 && h('h2.sub', null, `To review (${open.length})`), open.length > 0 && h('p.small', null, 'Tap a picture to open it, judge the trade and write what you notice.'), open.length > 0 && gallery(open, ctl), shut.length > 0 && h('h2.sub', null, 'Reviewed'), shut.length > 0 && h('ul.menu', null, shut.slice(0, 60).map(row)), fake()); return () => ctl.abort();
  function one(t) {
    const x = t.trade, ms = FRAMES[t.frame].ms, ctl = new AbortController(), mine = store.get('strategies', t.id.slice(0, t.id.lastIndexOf('.'))), feet = h('div.stackup'), pic = h('div', null, h('p.wait', null, 'Getting the chart…')), words = h('textarea', { rows: 3, maxlength: 1000, 'aria-label': 'What do you notice?', placeholder: 'What do you notice? What would you do next time?', value: t.review?.note ?? '' });
    let verdict = t.review?.verdict ?? ''; const next = all.slice(at + 1).concat(all.slice(0, at)).find(o => !o.review && o.id !== t.id);
    picture(t, ctl.signal).then(p => p ? fill(pic, h('div.stackup', null, candles(p.c, x, { flow: p.flow }), pushes(p.c, p.c.map(delta), cvd(p.c), t.coin), p.flow && KEY())) : fill(pic, h('p.small', null, 'There are no prices for that time.'))).catch(e => { if (!e.stopped) fill(pic, h('p.small', null, e.message)); });
    const open = ms <= 9e5 && btn('Open up the signal candle', async () => { open.disabled = true; fill(feet, h('p.wait', null, 'Getting every trade in that candle…')); try { const f = footprint(await inside(t.coin, x.in - ms, ms, { signal: ctl.signal })); fill(feet, f ? [h('h3', null, `Footprint of the candle at ${stamp(x.in - ms)}`), h('p.small', null, `The candle that gave the signal. ${f.buy.toFixed(1)} ${t.coin} bought and ${f.sell.toFixed(1)} sold.`), prints(f, t.coin)] : h('p.small', null, 'There were no trades in that candle.')); } catch (e) { if (!e.stopped) { open.disabled = false; fill(feet, h('p.small', null, e.message)); } } });
    add(body, h('a.back', { href: '#/review' }, '← All trades'), card(h('h2', null, `${x.side === 'long' ? 'Bought' : 'Sold short'} ${t.coin}`), h('p', null, h('b', { class: x.pnl > 0 ? 'profit' : 'loss' }, cash(x.pnl)), ` after costs. ${WHY[x.why] ?? ''}`), pic, h('p.small', null, `${t.name}. In ${stamp(x.in)} at ${price(x.entry)}, out ${stamp(x.out)} at ${price(x.exit)}. Stop ${price(x.stop)}, target ${price(x.target)}.`), open && h('div', null, open), feet),
      card(h('h2', null, 'Was it a good trade?'), h('div.pick', { role: 'radiogroup', 'aria-label': 'Was it a good trade?' }, Object.entries(SAYS).map(([v, n]) => h('label', null, h('input', { type: 'radio', name: 'verdict', value: v, checked: v === verdict, onchange: () => { verdict = v; } }), h('span', null, n)))), words,
        h('div.row', null, btn('Save', () => { if (!verdict && !words.value.trim()) return toast('Choose one, or write a note.'); if (!store.put('reviews', { id: t.id, name: t.name, coin: t.coin, frame: t.frame, trade: x, verdict, note: words.value, at: t.review?.at ?? Date.now() })) return toast('That could not be saved. This browser may be out of space.'); toast('Saved.'); go(next ? 'review/' + next.id : 'review'); }, 'go'), next && h('a.btn', { href: '#/review/' + next.id }, 'Skip'), t.review && btn('Delete review', async () => { if (await sure('Delete this review?', 'Your verdict and note are deleted.', 'Delete')) { store.remove('reviews', t.id); go('review'); } }, 'quiet'))), mine && card(h('h2', null, 'See something to change?'), h('p', null, mine.from && !mine.to ? 'This idea is practising, so its rules are locked. Stop the practice run to change them.' : 'Your notes show beside the rules, so you can adjust them and test again.'), h('div', null, h('a.btn', { href: '#/trading/' + mine.id }, 'Go to the rules'))));
    return () => ctl.abort();
  }
}
