// Practice trading. Rules you build, tested on real past prices and then practised on new ones, always with fake money.
import { h, add, fill, card, btn, link, toast, sure } from '../ui.js';
import { COINS, FRAMES, RULES, MOST, isFlow, START, COSTS, cleanStrategy, say, sameRules, run, score, halves, warmUp } from '../trade.js';
import { latest, between } from '../prices.js';
import { worth, table, price } from '../chart.js';
import { coming } from '../usnews.js';
import replay, { mine, costWords } from './replay.js';
const cash = v => `${v < 0 ? '−' : '+'}$${Math.abs(v).toFixed(2)}`, tone = v => v > 0 ? 'profit' : v < 0 ? 'loss' : '', stamp = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), LIVE = 10_000;
export const fake = () => h('p.small', null, 'Fake money only. This is for learning, not advice. Past prices say nothing certain about the future, and most trading ideas lose.');
const EXAMPLES = [
  { name: 'Order flow: bounce from the value area low', coin: 'BTC', frame: '15m', side: 'long', when: [{ type: 'lowBounce' }, { type: 'buyers', a: 10 }], exit: { type: 'overHigh' }, stop: 1, target: 2, risk: 1 },
  { name: 'Order flow: VWAP pullback', coin: 'BTC', frame: '15m', side: 'long', when: [{ type: 'vwapBounce' }, { type: 'cvdUp', a: 12 }], exit: { type: 'vwapDown' }, stop: 1, target: 2, risk: 1 },
  { name: 'Follow the trend', coin: 'BTC', frame: '4h', side: 'long', when: [{ type: 'crossUp', a: 20, b: 50 }], exit: { type: 'crossDown', a: 20, b: 50 }, stop: 4, target: 12, risk: 1 },
  { name: 'Buy the dip', coin: 'ETH', frame: '1h', side: 'long', when: [{ type: 'above', a: 200 }, { type: 'rsiBelow', a: 35 }], exit: { type: 'rsiAbove', a: 60 }, stop: 3, target: 5, risk: 1 },
  { name: 'Breakout', coin: 'SOL', frame: '4h', side: 'long', when: [{ type: 'breakHigh', a: 30 }], exit: null, stop: 4, target: 8, risk: 1 },
];
export const idea = s => `${s.side === 'long' ? 'Buy' : 'Sell short'} ${s.coin} on ${FRAMES[s.frame].name} candles when: ${s.when.map(say).join(', and ')}. Get out at ${s.stop}% against or ${s.target}% in favour${s.exit ? `, or when: ${say(s.exit)}` : ''}. Risk ${s.risk}% of the money each time.`;
export const WORDS = [['Delta', 'buying minus selling in one candle. Above zero, buyers were pushing.'], ['CVD', 'delta added up over time.'], ['VWAP', 'the average price paid today, counting big trades more. Each day starts at 00:00 UTC. Rules about the day\'s levels wait for its first hour (and four candles), because until then there is too little to go on.'], ['Value area', 'the prices where 70% of today\'s trading happened. VAL is its low edge and VAH its high edge.'], ['POC', 'the price with the most trading today.'], ['Absorption', 'one side pushes hard but the price doesn\'t give way, so someone is taking the other side.']];
/** Keeps the trades so that Review can show them. */
const note = (store, s, live, trades) => store.put('tests', { id: s.id + (live ? '-live' : '-test'), strategy: s.id, name: s.name, coin: s.coin, frame: s.frame, live, trades: trades.slice(-40) });
export default function trading(ctx) {
  const { store, body, part } = ctx, s = part && store.get('strategies', part);
  if (part === 'new') return editor(ctx); if (part === 'replay') return replay(ctx);
  if (s) return detail(ctx, s);
  const list = store.list('strategies'), own = mine(store).length;
  add(body, list.length ? h('div.grid2', null, list.map(x => h('a.card.pickme', { href: '#/trading/' + x.id }, h('h3', null, x.name), h('span.tag' + (x.from && !x.to ? '.on' : ''), null, x.from ? x.to ? 'Practice ended' : 'Practising now' : 'Not practising'), h('p.small', null, idea(x))))) : card(h('p.big', null, 'Have an idea? Test it first.'), h('p', null, 'Use order flow or plain price rules. Jarvis tries it on real past prices, then on new ones as they happen, with $1,000 of fake money.')),
    h('div.row', null, h('a.btn.go', { href: '#/trading/new' }, 'Build an idea'), h('a.btn', { href: '#/review' }, 'Review trades')),
    card(h('h2', null, 'Trade it myself'), h('p', null, 'Go through past prices one candle at a time and press Buy or Sell yourself. Good when you trade well by eye but can\'t put it into rules yet.'), h('div.row', null, h('a.btn', { href: '#/trading/replay' }, store.get('replay', 'now') ? 'Carry on' : 'Start trading the past'), own > 0 && h('span.small', null, `${own} ${own === 1 ? 'trade' : 'trades'} so far`))), news(),
    card(h('h2', null, 'Start from an example'), h('p.small', null, 'These show how rules work. They are not known to make money.'), h('div.chips', null, EXAMPLES.map(x => h('button.chip', { type: 'button', onclick: () => { const r = store.put('strategies', { ...x, at: Date.now() }); r ? ctx.go('trading/' + r.id) : toast('That could not be saved. This browser may be out of space.'); } }, x.name)))), fake());
}
/** The next big US announcements, in the person's own time. */
function news() {
  const l = coming(); return l.length > 0 ? card(h('h2', null, 'Big US news coming up'), h('p.small', null, 'Prices can jump in both directions when these come out. Times are for where you are.'), h('ul.plain', null, l.map(x => h('li', null, h('b', null, new Date(x.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), ': ', link(x.name, x.link), h('small', null, ` ${x.what}`)))), h('p.small', null, 'Dates from the US government\'s own calendars, checked on 2 January 2027. They can change, so open the link to be sure.')) : card(h('h2', null, 'Big US news'), h('p', null, 'The dates for this year are not in Jarvis yet.'));
}
function editor({ store, body, go, redraw }, old) {
  const s = old ?? { name: '', coin: 'BTC', frame: '1h', side: 'long', when: [{ type: 'above', a: 50 }], exit: null, stop: 3, target: 6, risk: 1 }, note = h('p.small', { role: 'alert' });
  const num = (v, lo, hi, label, step = 1) => h('input.num', { type: 'number', inputmode: 'decimal', value: v, min: lo, max: hi, step, 'aria-label': label }), pick = (list, v) => h('select', null, list.map(([k, n]) => h('option', { value: k, selected: k === v }, n)));
  const rule = (r, first, none) => {
    const kind = h('select', { 'aria-label': 'Rule' }, none && h('option', { value: '' }, 'No exit rule'), [['Order flow', isFlow], ['Price', k => !isFlow(k)]].map(([label, of]) => h('optgroup', { label }, Object.entries(RULES).filter(([k]) => of(k)).map(([k, [t]]) => h('option', { value: k, selected: k === r?.type }, t.replaceAll('#', '…')))))), nums = h('div.row'), el = h('div.rule', null, kind, nums);
    const setNumbers = x => { const d = RULES[kind.value]; fill(nums, ...(d?.[1] ? [num(x?.a ?? d[1][0], d[1][1], d[1][2], 'First number'), d[2] && num(x?.b ?? d[2][0], d[2][1], d[2][2], 'Second number')].filter(Boolean) : []), ...(!none && !first ? [btn('Remove', () => { el.remove(); more.hidden = false; }, 'quiet')] : [])); }; kind.addEventListener('change', () => setNumbers()); setNumbers(r);
    el.read = () => { const n = [...nums.querySelectorAll('input')].map(i => Number(i.value)); return kind.value ? { type: kind.value, ...(n.length && { a: n[0] }), ...(n.length > 1 && { b: n[1] }) } : null; }; return el;
  };
  const name = h('input', { value: s.name, maxlength: 60, placeholder: 'Give your idea a name', required: true }), coin = pick(COINS.map(c => [c, c]), s.coin), frame = pick(Object.entries(FRAMES).map(([k, f]) => [k, f.name]), s.frame), side = pick([['long', 'Buy (win when it goes up)'], ['short', 'Sell short (win when it goes down)']], s.side);
  const rules = h('div.stackup', null, s.when.map((r, i) => rule(r, !i))), more = btn('Add another rule', () => { add(rules, rule(null, false)); more.hidden = rules.children.length >= MOST; }, '', { hidden: s.when.length >= MOST }), exit = rule(s.exit, true, true), stop = num(s.stop, .1, 50, 'Stop, percent', .1), target = num(s.target, .1, 100, 'Target, percent', .1), risk = num(s.risk, .1, 5, 'Risk, percent', .1);
  add(body, h('form.stackup', { novalidate: true, onsubmit: e => {
    e.preventDefault(); if (!name.value.trim()) { note.textContent = 'Give your idea a name first.'; return name.focus(); }
    const next = cleanStrategy({ coin: coin.value, frame: frame.value, side: side.value, when: [...rules.children].map(r => r.read()), exit: exit.read(), stop: Number(stop.value), target: Number(target.value), risk: Number(risk.value) });
    if (!next) { note.textContent = 'Check the numbers. Rules about the VWAP or the value area need candles of 1 hour or shorter. Averages need whole numbers, the second average must be longer than the first, the stop can be 0.1 to 50, the target 0.1 to 100 and the risk 0.1 to 5.'; return; }
    const changed = old && !sameRules(old, next), r = store.put('strategies', { ...(old && { id: old.id }), ...next, name: name.value, at: old?.at ?? Date.now(), ...(changed && { from: null, to: null, last: null, was: old.last ? [{ ...old.last, words: idea(old) }, ...(old.was ?? [])] : old.was }) });
    if (r && changed) for (const k of ['-live', '-test']) store.remove('tests', old.id + k);   // those trades belong to the old rules
    if (!r) { note.textContent = 'That could not be saved. This browser may be out of space.'; return; }
    old ? redraw() : go('trading/' + r.id);
  } }, card(h('label.field', null, 'Name', name), h('div.three', null, h('label.field', null, 'Coin', coin), h('label.field', null, 'Candle length', frame), h('label.field', null, 'Direction', side))),
    card(h('h2', null, 'Get in when'), h('p.small', null, 'All of these must be true when a candle closes. The trade starts at the next candle\'s open.'), h('details', null, h('summary', null, 'What do the order flow words mean?'), h('ul.plain', null, WORDS.map(([w, t]) => h('li', null, h('b', null, w + ': '), t)))), rules, h('div', null, more)),
    card(h('h2', null, 'Get out when'), h('div.three', null, h('label.field', null, 'It goes wrong by (%)', stop), h('label.field', null, 'It goes right by (%)', target), h('label.field', null, 'Risk each time (%)', risk)), h('p.small', null, 'Risk is how much of the fake money is lost if the stop is hit, before costs.'), h('p', null, 'Or when (optional)'), exit),
    note, h('div.row', null, h('button.btn.go', { type: 'submit' }, 'Save'), old ? btn('Cancel', redraw) : h('a.btn', { href: '#/trading' }, 'Cancel')), fake()));
}
const stats = (rows) => h('dl.facts', null, rows.filter(Boolean).map(([k, v, c]) => h('div', null, h('dt', null, k), h('dd', { class: c || null }, v))));
function report(r, live, plain) {
  const m = score(r.trades), part = halves(r), gain = r.worth - START, few = m.n < 30, pct = v => v === null ? '–' : Math.round(v) + '%';
  return h('div.stackup', null, h('p.big', null, h('span', { class: tone(gain) }, cash(gain)), ` on $1,000 of fake money`), h('p.small', null, `${stamp(r.first)} to ${stamp(r.last)}, ${Math.round(r.days)} days.`),
    few && h('div.banner.soft', null, h('p', null, live ? `Only ${m.n} closed ${m.n === 1 ? 'trade' : 'trades'} so far. That is too few to tell skill from luck: wait for at least 30.` : `Only ${m.n} ${m.n === 1 ? 'trade' : 'trades'}. That is too few to tell skill from luck. Try a shorter candle or a looser rule.`)),
    r.curve.length > 1 && worth(r.curve, r.first, r.last, START),
    stats([['Trades', String(m.n)], ['Won', `${m.wins} (${pct(m.rate)})`], ['Lost', String(m.losses)], ['Average win', m.avgWin === null ? '–' : cash(m.avgWin)], ['Average loss', m.avgLoss === null ? '–' : cash(m.avgLoss)], ['Biggest drop on the way', r.drop.toFixed(1) + '%'], plain && ['Without any costs', cash(plain.worth - START), tone(plain.worth - START)], !r.free && ['Costs paid', '$' + r.fees.toFixed(2)], ['Just buying and holding', cash(r.hold), tone(r.hold)]]),
    !live && m.n > 1 && h('div', null, h('h3', null, 'Does it still work?'), h('p.small', null, 'The newest 30% of the time is scored apart. If only the older part made money, the idea may have been luck.'), stats([['Older part', `${cash(part.old.pnl)}, ${part.old.n} trades`, tone(part.old.pnl)], ['Newest part', `${cash(part.recent.pnl)}, ${part.recent.n} trades`, tone(part.recent.pnl)]])),
    r.open && h('p', null, `One trade is open now: in at ${price(r.open.entry)} on ${stamp(r.open.in)}, `, h('span', { class: tone(r.open.pnl) }, cash(r.open.pnl)), ' at the last closed candle.'),
    r.trades.length > 0 && table(['In', 'Out', 'Result', 'Why it ended'], r.trades.slice(-60).reverse().map(t => [stamp(t.in), stamp(t.out), cash(t.pnl), t.why]), 'Show the trades'));
}
const before = s => h('div', null, h('h3', null, 'Before you changed the rules'), h('ul.plain', null, s.was.map(w => h('li', null, h('b', { class: tone(w.pnl) }, cash(w.pnl)), ` from ${w.n} ${w.n === 1 ? 'trade' : 'trades'}. ${w.words}`))), h('p.small', null, 'Careful: the more versions you try on the same past prices, the more likely one looks good by luck. Practising on new prices is the real test.'));
/** What the person wrote in Review about this idea, next to its rules. */
function lessons(store, s) {
  const l = store.list('reviews').filter(r => r.id.startsWith(s.id + '.')).sort((a, b) => b.trade.in - a.trade.in), n = v => l.filter(r => r.verdict === v).length, notes = l.filter(r => r.note).slice(0, 6);
  return l.length > 0 && card(h('h2', null, 'What you noticed in Review'), h('p', null, `${n('good')} good, ${n('bad')} bad, ${n('unsure')} not sure.`), notes.length > 0 && h('ul.plain', null, notes.map(r => h('li', null, h('a', { href: '#/review/' + r.id }, stamp(r.trade.in)), `: ${r.note}`))));
}
function detail(ctx, s) {
  const { store, body, go, redraw } = ctx, ctl = new AbortController(), live = s.from && !s.to, costs = store.setting('costs') || 'exchange', out = h('div', { 'aria-live': 'polite' }), now = h('div', { 'aria-live': 'polite' }), frame = FRAMES[s.frame];
  const test = btn('Test on past prices', async () => {
    test.disabled = true; fill(out, h('p.wait', null, 'Getting past prices…'));
    try { const c = await latest(s.coin, s.frame, frame.test, { signal: ctl.signal }); if (c.length < warmUp(s) + 50) throw Error('There are not enough past prices for these rules. Use smaller numbers.'); const r = run(c, s, { costs }); r.free = costs === 'none'; note(store, s, false, r.trades); if (!s.from) store.put('strategies', { id: s.id, last: { n: r.trades.length, pnl: r.worth - START } }); fill(out, card(h('h2', null, 'Test on past prices'), report(r, false, !r.free && run(c, s, { costs: 'none' })), r.trades.length > 0 && h('a.btn', { href: '#/review' }, 'See pictures of these trades'), s.was?.length > 0 && before(s))); }
    catch (e) { if (!e.stopped) fill(out, h('div.problem', null, h('p', null, e.message))); } finally { test.disabled = false; }
  }, live ? '' : 'go');
  const practise = async () => {
    fill(now, card(h('h2', null, live ? 'Practising now' : 'Your practice run'), h('p.wait', null, 'Catching up with the prices…')));
    try {
      const warm = warmUp(s) + 1, full = s.from + (LIVE - warm) * frame.ms, c = await between(s.coin, s.frame, s.from - warm * frame.ms, Math.min(s.to ?? Date.now(), full), LIVE, { signal: ctl.signal }), r = run(c, s, { from: s.from, costs }); r.free = costs === 'none'; note(store, s, true, r.trades);
      fill(now, card(h('h2', null, live ? 'Practising now' : 'Your practice run'), r.curve.length ? report(r, true) : h('p', null, `Started ${stamp(s.from)}. The first ${frame.name} candle has not closed yet. You can close Jarvis: it catches up when you come back.`), live && Date.now() > full && h('p.small', null, 'This run has reached its longest length, so it has stopped adding new candles.')));
    } catch (e) { if (!e.stopped) fill(now, h('div.problem', null, h('p', null, e.message), h('div.row', null, btn('Try again', practise)))); }
  };
  add(body, h('a.back', { href: '#/trading' }, '← All ideas'), card(h('h2', null, s.name), h('p', null, idea(s)), h('div.row', null, test,
    !s.from && btn('Practise on new prices', async () => { if (await sure('Start practising?', 'From now on Jarvis follows these rules with fake money, on prices nobody has seen yet. You can\'t change the rules while it runs: that is what makes the result honest.', 'Start')) { store.put('strategies', { id: s.id, from: Date.now(), to: null }); redraw(); } }),
    live && btn('Stop practising', async () => { if (await sure('Stop practising?', 'The result so far is kept.', 'Stop')) { store.put('strategies', { id: s.id, to: Date.now() }); redraw(); } }),
    !live && btn('Edit', async () => { if (s.from && !await sure('Edit this idea?', 'Changing the rules clears its practice run, because the result would belong to different rules.', 'Edit')) return; for (const e of [...body.children]) if (!e.matches('.head,.corner')) e.remove(); editor(ctx, s); }),
    btn('Delete', async () => { if (await sure(`Delete ${s.name}?`, 'The idea and its results are deleted. Reviews you wrote are kept.', 'Delete')) { store.remove('strategies', s.id); for (const k of ['-live', '-test']) store.remove('tests', s.id + k); go('trading'); } }, 'quiet')),
  h('label.field', null, 'Costs to count', h('select', { onchange: e => { store.set('costs', e.target.value); redraw(); } }, Object.entries(COSTS).map(([k, c]) => h('option', { value: k, selected: k === costs }, c.name)))), h('p.small', null, 'Choose what your own broker or exchange charges. Nothing is borrowed.'), costWords()), lessons(store, s), now, out, fake());
  if (s.from) practise(); return () => ctl.abort();
}
