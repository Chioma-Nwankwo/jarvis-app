// What the command center and the Dashboard both show: the greeting, practice numbers, the calendar and the to-do list.
import { h, card, iconBtn, toast } from './ui.js';
import { icon } from './icons.js';
import { streak } from './coach.js';
const DAY = 864e5, key = d => new Date(d).toLocaleDateString('en-CA');
export function greeting(store, now = new Date()) { const x = now.getHours(), name = store.setting('name'), hello = x < 5 ? 'Still up' : x < 12 ? 'Good morning' : x < 18 ? 'Good afternoon' : 'Good evening'; return name ? `${hello}, ${name}` : hello; }
/** Practice in numbers. perDay and the averages come straight from saved answers, so nothing here is made up. */
export function numbers(store, now = Date.now()) {
  const drills = store.list('drills'), ivs = store.list('interviews'), all = [...drills, ...ivs], avg = l => l.length ? Math.round(l.reduce((a, x) => a + x.overall, 0) / l.length * 10) / 10 : null;
  const monday = new Date(now); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const perDay = l => Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return l.filter(x => key(x.at) === key(d)).length; });
  return { days: new Set(all.map(x => key(x.at))), streak: streak(all.map(x => x.at), new Date(now)), week: all.filter(x => x.at >= monday.getTime()).length, weekDrills: drills.filter(x => x.at >= monday.getTime()).length, perDay: perDay(all),
    speaking: avg(drills.filter(x => x.at > now - 7 * DAY)), interviews: avg(ivs.filter(x => x.at > now - 7 * DAY)), speakingLine: drills.slice(-12).map(x => x.overall), interviewLine: ivs.slice(-12).map(x => x.overall) };
}
const NS = 'http://www.w3.org/2000/svg', svg = (tag, props) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); return e; };
/** A small line. Dotted when there is not enough to draw. The number beside it carries the value. */
export function spark(vals, W = 120, H = 30) {
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spark', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  if (vals.length < 2) { s.append(svg('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2, class: 'none' })); return s; }
  const lo = Math.min(...vals), hi = Math.max(...vals), p = vals.map((v, i) => `${i * W / (vals.length - 1)},${hi === lo ? H / 2 : H - 3 - (v - lo) / (hi - lo) * (H - 6)}`).join(' ');
  s.append(svg('polygon', { points: `0,${H} ${p} ${W},${H}` }), svg('polyline', { points: p })); return s;
}
/** This month, with the days that had practice marked. */
export function month(days, now = new Date()) {
  const first = new Date(now.getFullYear(), now.getMonth(), 1), n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), cells = Array((first.getDay() + 6) % 7).fill(null);
  for (let i = 1; i <= n; i++) cells.push(i); while (cells.length % 7) cells.push(null);
  const day = i => { const k = key(new Date(now.getFullYear(), now.getMonth(), i)), today = k === key(now), on = days.has(k); return h('td', { class: [today && 'today', on && 'on'].filter(Boolean).join(' ') || null, 'aria-current': today ? 'date' : null }, String(i), on && h('span.sr', null, ', practised')); };
  return h('section.card.cal', null, h('h3', null, icon('calendar'), now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })),
    h('table', null, h('thead', null, h('tr', null, [...'MTWTFSS'].map(d => h('th', { scope: 'col' }, d)))), h('tbody', null, Array.from({ length: cells.length / 7 }, (_, r) => h('tr', null, cells.slice(r * 7, r * 7 + 7).map(i => i ? day(i) : h('td')))))), h('p.small.dotkey', null, 'Days you practised'));
}
/** The to-do list, with a box to add to it. */
export function todos(store, title = 'To-do list', onChange = () => {}) {
  const list = h('ul.list'), add = h('input', { 'aria-label': 'New to-do', placeholder: 'Add a to-do', maxlength: 500, autocomplete: 'off', enterkeyhint: 'done' });
  const draw = () => {
    const all = store.list('todos'), open = all.filter(t => !t.done), done = all.filter(t => t.done).slice(-3);
    list.replaceChildren(...[...open, ...done].map(t => h('li', { class: t.done ? 'done' : '' }, h('label', null, h('input', { type: 'checkbox', checked: t.done, onchange: () => { store.put('todos', { id: t.id, done: !t.done }); draw(); onChange(); } }), h('span', null, t.text)), iconBtn('trash', `Delete ${t.text}`, () => { store.remove('todos', t.id); draw(); onChange(); }))));
    if (!list.children.length) list.append(h('li.empty', null, 'Nothing to do yet.'));
  };
  draw(); const box = card(h('h2', null, title), h('form.row', { onsubmit: e => { e.preventDefault(); const t = add.value.trim(); if (!t) return; if (!store.put('todos', { text: t, at: Date.now(), done: false })) return toast('That could not be saved. This browser may be out of space.'); add.value = ''; draw(); onChange(); } }, add, h('button.btn', { type: 'submit' }, 'Add')), list);
  return { box, draw };
}
