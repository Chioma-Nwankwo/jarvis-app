// Looks back at closed practice trades, one at a time: the chart, what happened, and the person's own verdict.
import { h, add, fill, card, btn, toast, sure } from '../ui.js';
import { between } from '../prices.js';
import { candles, price } from '../chart.js';
import { FRAMES } from '../trade.js';
import { fake } from './trading.js';
const cash = v => `${v < 0 ? '−' : '+'}$${Math.abs(v).toFixed(2)}`, stamp = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), SAYS = { good: 'Good trade', bad: 'Bad trade', unsure: 'Not sure' }, WHY = { stop: 'It hit the stop.', target: 'It hit the target.', 'exit rule': 'The exit rule said get out.' };
/** Every trade that can be reviewed: the ones from tests and practice runs, and the ones already reviewed. */
export function trades(store) {
  const done = new Map(store.list('reviews').map(r => [r.id, r])), all = new Map([...done].map(([id, r]) => [id, { id, ...r, review: r }]));
  for (const t of store.list('tests')) for (const x of t.trades) { const id = `${t.strategy}.${x.in}`; if (!all.has(id)) all.set(id, { id, name: t.name, coin: t.coin, frame: t.frame, live: t.live, trade: x }); }
  return [...all.values()].sort((a, b) => b.trade.in - a.trade.in);
}
export default function review({ store, body, part, go, redraw }) {
  const all = trades(store), at = all.findIndex(t => t.id === part);
  if (part && at >= 0) return one(all[at]);
  const open = all.filter(t => !t.review), shut = all.filter(t => t.review), row = t => h('li', null, h('a', { href: '#/review/' + t.id }, h('span', null, h('b', null, `${t.coin}, ${stamp(t.trade.in)}`), h('small', null, `${t.name}${t.live ? ', practice' : ''}${t.review ? ` · ${SAYS[t.review.verdict] ?? 'Note only'}` : ''}`)), h('span.sum', { class: t.trade.pnl > 0 ? 'sum profit' : 'sum loss' }, cash(t.trade.pnl))));
  if (!all.length) return void add(body, card(h('p.big', null, 'No trades to review yet'), h('p', null, 'Build an idea in Trading and test it. Its trades then show up here.'), h('a.btn.go', { href: '#/trading' }, 'Go to Trading')), fake());
  const good = shut.filter(t => t.review.verdict === 'good').length, bad = shut.filter(t => t.review.verdict === 'bad').length;
  add(body, shut.length > 0 && card(h('p.big', null, `${shut.length} reviewed: ${good} good, ${bad} bad`), h('p', null, 'A good trade followed the plan for a good reason, even if it lost. A bad one may have won by luck.')), open.length > 0 && h('h2.sub', null, `To review (${open.length})`), open.length > 0 && h('ul.menu', null, open.slice(0, 40).map(row)), shut.length > 0 && h('h2.sub', null, 'Reviewed'), shut.length > 0 && h('ul.menu', null, shut.slice(0, 60).map(row)), fake());
  function one(t) {
    const x = t.trade, ms = FRAMES[t.frame].ms, ctl = new AbortController(), pic = h('div', null, h('p.wait', null, 'Getting the chart…')), words = h('textarea', { rows: 3, maxlength: 1000, 'aria-label': 'What do you notice?', placeholder: 'What do you notice? What would you do next time?', value: t.review?.note ?? '' }), long = Math.round((x.out - x.in) / ms);
    let verdict = t.review?.verdict ?? ''; const next = all.slice(at + 1).concat(all.slice(0, at)).find(o => !o.review && o.id !== t.id);
    between(t.coin, t.frame, x.in - 40 * ms, x.out + 15 * ms, Math.min(400, 56 + long), { signal: ctl.signal }).then(c => c.length ? fill(pic, candles(c, x)) : fill(pic, h('p.small', null, 'There are no prices for that time.'))).catch(e => { if (!e.stopped) fill(pic, h('p.small', null, e.message)); });
    add(body, h('a.back', { href: '#/review' }, '← All trades'), card(h('h2', null, `${x.side === 'long' ? 'Bought' : 'Sold short'} ${t.coin}`), h('p', null, h('b', { class: x.pnl > 0 ? 'profit' : 'loss' }, cash(x.pnl)), ` after costs. ${WHY[x.why] ?? ''}`), pic, h('p.small', null, `${t.name}. In ${stamp(x.in)} at ${price(x.entry)}, out ${stamp(x.out)} at ${price(x.exit)}. Stop ${price(x.stop)}, target ${price(x.target)}.`)),
      card(h('h2', null, 'Was it a good trade?'), h('div.pick', { role: 'radiogroup', 'aria-label': 'Was it a good trade?' }, Object.entries(SAYS).map(([v, n]) => h('label', null, h('input', { type: 'radio', name: 'verdict', value: v, checked: v === verdict, onchange: () => { verdict = v; } }), h('span', null, n)))), words,
        h('div.row', null, btn('Save', () => { if (!verdict && !words.value.trim()) return toast('Choose one, or write a note.'); if (!store.put('reviews', { id: t.id, name: t.name, coin: t.coin, frame: t.frame, trade: x, verdict, note: words.value, at: t.review?.at ?? Date.now() })) return toast('That could not be saved. This browser may be out of space.'); toast('Saved.'); go(next ? 'review/' + next.id : 'review'); }, 'go'), next && h('a.btn', { href: '#/review/' + next.id }, 'Skip'), t.review && btn('Delete review', async () => { if (await sure('Delete this review?', 'Your verdict and note are deleted.', 'Delete')) { store.remove('reviews', t.id); go('review'); } }, 'quiet'))));
    return () => ctl.abort();
  }
}
