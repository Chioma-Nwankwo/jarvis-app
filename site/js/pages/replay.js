// "Trade it myself": past candles one at a time, with the order flow under them, and a person who presses Buy or Sell.
import { h, add, fill, card, btn, toast, sure } from '../ui.js';
import { COINS, FRAMES, COSTS, hasDay } from '../trade.js';
import { between, inside } from '../prices.js';
import { DAY, delta, cvd, vwap, levels, footprint } from '../flow.js';
import { candles, pushes, prints, price, table } from '../chart.js';
import { RISK, FIRST, LAST, DAYLIKE, randomDay, wrong, suggest, step, made, saw, habits, sheet } from '../replay.js';
import { fake, WORDS } from './trading.js';
import { KEY } from './review.js';
const cash = v => `${v < 0 ? '−' : '+'}$${Math.abs(v).toFixed(2)}`, tone = v => v > 0 ? 'profit' : v < 0 ? 'loss' : null, AHEAD = 1000, stamp = t => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const mine = store => store.list('reviews').filter(r => /^mine-/.test(r.id)).sort((a, b) => b.at - a.at);
const facts = rows => h('dl.facts', null, rows.map(([k, v, c]) => h('div', null, h('dt', null, k), h('dd', { class: c || null }, v))));
/** The same trades three ways, so it is plain what the costs did. */
const ways = l => facts(['none', 'spread', 'exchange'].map(c => { const v = l.reduce((a, t) => a + made(t, c), 0); return [{ none: 'Before costs', spread: 'With a spread, like Capital.com', exchange: 'With exchange fees, like Binance' }[c], cash(v), tone(v)]; }));
export const costWords = () => h('details', null, h('summary', null, 'What are costs?'), h('p', null, 'Whoever runs the market takes a little from every trade. You may never see it written as a fee: with a spread, a new trade simply starts a little below zero. It matters most when your stop is close, because the same cost is then a bigger part of what you risk.'), h('ul.plain', null, Object.values(COSTS).map(c => h('li', null, h('b', null, c.name + ': '), c.words + '.'))));

export default function replay({ store, body, redraw }) {
  const ctl = new AbortController(), now = store.get('replay', 'now'); let timer = null; const leave = () => { ctl.abort(); clearInterval(timer); };
  add(body, h('a.back', { href: '#/trading' }, '← Trading')); const stage = h('div.stackup'), log = h('div.stackup'); add(body, stage, log, fake()); history(); now ? play(now) : begin(); return leave;

  function begin() {
    const pick = (list, v) => h('select', null, list.map(([k, n]) => h('option', { value: k, selected: k === v }, n))), coin = pick(COINS.map(c => [c, c]), 'BTC'), frame = pick(DAYLIKE.map(f => [f, FRAMES[f].name]), '5m'), day = h('input', { type: 'date', min: FIRST, max: LAST, value: randomDay() });
    fill(stage, card(h('p.big', null, 'Trade the past, one candle at a time'), h('p', null, 'You see only what had happened by then. Press Buy if you think it will go up, or Sell short if you think it will go down. Jarvis keeps a picture of each trade, what the order flow showed, and the result with and without costs.'),
      h('form', { onsubmit: e => { e.preventDefault(); if (!(day.value >= FIRST && day.value <= LAST)) return toast('Choose a day from 2021 to 2024.'); store.put('replay', { id: 'now', coin: coin.value, frame: frame.value, at: Date.parse(day.value) + 12 * 36e5, pos: null }); redraw(); } }, h('div.three', null, h('label.field', null, 'Coin', coin), h('label.field', null, 'Candle length', frame), h('label.field', null, 'Start on', day)),
        h('div.row', null, h('button.btn.go', { type: 'submit' }, 'Start'), btn('Pick another day', () => { day.value = randomDay(); }))), h('p.small', null, 'Days go from 2021 to 2024. Newer prices are left out on purpose: rules you write from these trades can then be tested on prices you have not seen.')));
  }

  /** s: { coin, frame, at: when the newest candle on screen closed, pos } */
  async function play(s) {
    const ms = FRAMES[s.frame].ms, back = 90, from = Math.floor((s.at - back * ms) / DAY) * DAY; let all = [], i = -1, ticket = null, over = null, ended = false; const pos = () => s.pos;
    const note = h('p.small', { role: 'alert' }), head = h('p.big'), pic = h('div.stackup'), desk = h('div.stackup', { 'aria-live': 'polite' }), feet = h('div.stackup'), save = () => store.put('replay', { ...s, id: 'now' });
    const more = async () => { const a = all.length ? all.at(-1).t + ms : from, got = await between(s.coin, s.frame, a, Math.min(a + AHEAD * ms, Date.parse(LAST) + DAY) - 1, AHEAD, { signal: ctl.signal }); all.push(...got); ended = !got.length; };
    fill(stage, h('p.wait', null, 'Getting the prices…'));
    try { await more(); while (!ended && all.at(-1).t < s.at) await more(); i = all.findLastIndex(k => k.t + ms <= s.at); if (i < 20) throw Error('There are no prices for that day.'); }
    catch (e) { if (!e.stopped) fill(stage, h('div.problem', null, h('p', null, e.message), h('div.row', null, btn('Try again', redraw), btn('Choose another day', stop)))); return; }
    let moving = false; const seen = () => all.slice(0, i + 1), last = () => all[i];
    async function next(n = 1) {
      if (moving) return; moving = true; over = null; fill(feet);
      try { for (; n > 0; n--) {
        if (i + 1 >= all.length) { if (!ended) await more(); if (i + 1 >= all.length) { halt(); toast('That is the last candle here. Choose another day.'); break; } }
        i++; s.at = last().t + ms; if (pos()) { const end = step(pos(), last()); if (end) { finish(end); break; } }
      } } catch (e) { halt(); if (!e.stopped) toast(e.message); } finally { moving = false; } if (ctl.signal.aborted) return; save(); draw();
    }
    const halt = () => { clearInterval(timer); timer = null; run.textContent = 'Play'; }, run = btn('Play', () => { if (timer) return halt(); run.textContent = 'Pause'; timer = setInterval(() => { if (!document.hidden) next(); }, 900); }), one = btn('Next candle', () => next(), 'go'), ten = btn('Skip 10', () => next(10));
    function finish({ exit, why }) {
      const p = pos(), costs = store.setting('costs') || 'spread', t = { side: p.side, in: p.in, out: last().t, entry: p.entry, exit, stop: p.stop, target: p.target, why, saw: p.saw }; t.pnl = made(t, costs); s.pos = null; halt(); ticket = null;
      let id = `mine-${s.coin}-${s.frame}.${t.in}`; for (let n = 2; store.get('reviews', id); n++) id = `mine-${s.coin}-${s.frame}.${t.in}-${n}`;   // the same candle traded again is another trade, not a correction
      const r = store.put('reviews', { id, name: 'My own trade', coin: s.coin, frame: s.frame, trade: t, verdict: '', note: p.note ?? '', at: Date.now() }); if (!r) toast('That trade could not be saved. This browser may be out of space.'); over = { t, id }; history();
    }
    function buy(side) { halt(); const g = suggest(seen(), side); ticket = { side, ...g }; draw(); }
    function desktop() {
      if (pos()) {
        const p = pos(), k = p.side === 'long' ? 1 : -1, was = k * (last().c - p.entry) * RISK / Math.abs(p.entry - p.stop), fresh = last().t < p.in;
        return card(h('h2', null, `You ${p.side === 'long' ? 'bought' : 'sold short'} at ${price(p.entry)}`), facts([['Now, before costs', cash(was), tone(was)]]), h('div.row', null, one, ten, run, btn('Close it now', () => { finish({ exit: last().c, why: 'closed by you' }); save(); draw(); }, '', { disabled: fresh })), fresh && h('p.small', null, 'Press Next candle to see what happened.'));
      }
      if (ticket) {
        const num = (v, label) => h('input', { type: 'number', inputmode: 'decimal', step: 'any', value: Number(v.toPrecision(7)), 'aria-label': label }), stopBox = num(ticket.stop, 'Stop'), goal = num(ticket.target, 'Target'), why = h('input', { maxlength: 300, placeholder: 'For example: sellers pushed but price held the low', value: ticket.note ?? '' }), sum = h('p.small');
        const look = () => { Object.assign(ticket, { stop: Number(stopBox.value), target: Number(goal.value), note: why.value }); const bad = wrong(ticket); note.textContent = bad; const t = { ...ticket, exit: ticket.target }, cut = bad ? 0 : made(t) - made(t, 'spread'); sum.textContent = bad ? '' : `If the stop is hit you lose $${RISK} of fake money. If the target is hit you make $${made(t).toFixed(2)}. A spread like Capital.com's would take about $${cut.toFixed(2)} of it.`; drawChart(); }; for (const b of [stopBox, goal]) b.addEventListener('change', look); why.addEventListener('change', () => { ticket.note = why.value; });
        queueMicrotask(look); return card(h('h2', null, `${ticket.side === 'long' ? 'Buy' : 'Sell short'} at ${price(ticket.entry)}`), h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); look(); if (wrong(ticket)) return; s.pos = { side: ticket.side, in: last().t + ms, entry: ticket.entry, stop: ticket.stop, target: ticket.target, note: ticket.note.trim(), saw: saw(seen(), s.frame) }; ticket = null; save(); draw(); } },
          h('div.two', null, h('label.field', null, 'Stop: get out if I am wrong', stopBox), h('label.field', null, 'Target: take the win', goal)), h('label.field', null, 'Why now? (optional)', why), sum, note, h('div.row', null, h('button.btn.go', { type: 'submit' }, ticket.side === 'long' ? 'Buy now' : 'Sell now'), btn('Cancel', () => { ticket = null; draw(); }))));
      }
      return card(over && h('div.stackup', null, h('h2', null, { stop: 'It hit your stop', target: 'It hit your target' }[over.t.why] ?? 'You closed it'), ways([over.t]), h('p.small', null, 'Saved in Review, with its picture. ', h('a', { href: '#/review/' + over.id }, 'Open it'))), h('div.row', null, one, ten, run), h('div.row', null, btn('Buy', () => buy('long')), btn('Sell short', () => buy('short'))));
    }
    async function open(e) { const b = e.currentTarget, k = last(); halt(); b.disabled = true; fill(feet, h('p.wait', null, 'Getting every trade in that candle…')); try { const f = footprint(await inside(s.coin, k.t, ms, { signal: ctl.signal })); if (k !== last()) return; fill(feet, f ? card(h('h2', null, 'Footprint of the newest candle'), h('p.small', null, `${f.buy.toFixed(1)} ${s.coin} bought and ${f.sell.toFixed(1)} sold.`), prints(f, s.coin)) : h('p.small', null, 'There were no trades in that candle.')); } catch (x) { if (!x.stopped) fill(feet, h('p.small', null, x.message)); } finally { b.disabled = false; } }
    function drawChart() {
      const c = seen(), a = Math.max(0, c.length - (innerWidth < 700 ? 50 : back)), view = c.slice(a), day = hasDay(s.frame), flow = day ? { vwap: vwap(c).slice(a), ...levels(c)(i - 1) } : null, p = pos() ?? (ticket && !wrong(ticket) ? { ...ticket, in: last().t } : null);
      fill(pic, candles(view, p ? { ...p, out: last().t, exit: last().c } : over ? { ...over.t, in: Math.max(over.t.in, view[0].t) } : null, { flow }), pushes(view, view.map(delta), cvd(view), s.coin));
    }
    function draw() { head.textContent = `${s.coin}, ${price(last().c)}`; fill(when, `Each candle is ${FRAMES[s.frame].name}. The newest closed ${stamp(s.at)}, your time.`); drawChart(); fill(desk, desktop()); desk.classList.toggle('dock', !ticket && !over); }
    const when = h('p.small'); fill(stage, card(h('div', null, head, when), pic), desk, h('div.row', null, ['5m', '15m'].includes(s.frame) && btn('Open up this candle', open), btn('Finish', stop, 'quiet')), feet, card(hasDay(s.frame) && KEY(), h('details', null, h('summary', null, 'What do the order flow words mean?'), h('ul.plain', null, WORDS.map(([w, t]) => h('li', null, h('b', null, w + ': '), t)))), costWords())); draw();
  }
  async function stop() { const s = store.get('replay', 'now'); if (s?.pos && !await sure('Stop here?', 'Your open trade is thrown away and not counted.', 'Stop')) return; store.remove('replay', 'now'); redraw(); }

  function history() {
    const l = mine(store), t = l.map(r => r.trade), costs = store.setting('costs') || 'spread'; if (!l.length) return void fill(log); const won = t.filter(x => made(x, costs) > 0).length, rows = habits(t, costs);
    fill(log, card(h('h2', null, 'Your own trades'), h('p', null, `${t.length} ${t.length === 1 ? 'trade' : 'trades'}, ${won} won after costs. You risk $${RISK} of fake money each time.`), ways(t), t.length < 30 && h('div.banner.soft', null, h('p', null, `Aim for at least 30. With ${t.length}, luck can still look like skill.`)),
      h('label.field', null, 'Costs to count', h('select', { onchange: e => { store.set('costs', e.target.value); history(); } }, Object.entries(COSTS).map(([k, c]) => h('option', { value: k, selected: k === costs }, c.name)))),
      rows.length > 0 && h('div', null, h('h3', null, 'What the order flow showed'), h('p.small', null, 'This is where your own rules may be hiding. Look for a big difference that holds over many trades.'), table(['When you got in', 'Trades', 'Won', 'Each, after costs'], rows.map(r => [r.name, r.n, `${Math.round(r.won / r.n * 100)}%`, cash(r.each)]), 'Show what your trades had in common')),
      h('div.row', null, h('a.btn', { href: '#/review' }, 'See the pictures'), btn('Save as a spreadsheet', () => { const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + sheet(l)], { type: 'text/csv' })), download: 'my-practice-trades.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); }))));
  }
}
