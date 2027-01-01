import { h, card, btn, iconBtn, offerKey, toast } from '../ui.js';
import { icon } from '../icons.js';
import { orb } from '../orb.js';
import { ready } from '../ai.js';
import { streak } from '../coach.js';
import { tour } from './tour.js';
import { pass } from './chat.js';

export default function home({ store, body, go }) {
  const hr = new Date().getHours(), name = store.setting('name'), hello = hr < 5 ? 'Still up' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const ask = h('input', { 'aria-label': 'Ask Jarvis', placeholder: 'Ask Jarvis anything', enterkeyhint: 'send', autocomplete: 'off', maxlength: 4000 });
  const send = t => { if (!t.trim()) return ask.focus(); pass(t.trim()); go('chat'); };
  body.append(h('div.hero', null, orb(), h('h1', null, name ? `${hello}, ${name}` : hello), h('p', null, `${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}. Your day at a glance.`),
    h('form.ask', { onsubmit: e => { e.preventDefault(); send(ask.value); } }, ask, h('button.round', { type: 'submit', 'aria-label': 'Ask' }, icon('send'))),
    h('div.chips', null, ['Help me plan my day', store.setting('field') ? `What should I learn next in ${store.setting('field')}?` : 'Help me choose a career', 'Explain compound interest simply'].map(t => h('button.chip', { type: 'button', onclick: () => send(t) }, t)))));
  if (!ready(store).length) body.append(offerKey('Jarvis needs a free AI key before it can answer. It takes about two minutes.'));
  if (!store.setting('tour')) body.append(h('div.banner.soft', { 'data-tour': '' }, h('p', null, 'New here? See what each part does.'), btn('Take the short tour', () => { tour(store); })));

  const drills = store.list('drills'), ivs = store.list('interviews'), days = streak([...drills, ...ivs].map(x => x.at)), last = l => l.length ? String(l.at(-1).overall) : '–';
  const stat = (to, big, small) => h('a.stat', { href: '#/' + to }, h('b', null, big), h('span', null, small));
  body.append(h('div.stats', null, stat('speaking', String(days), days === 1 ? 'day of practice in a row' : 'days of practice in a row'), stat('speaking', last(drills), 'last speaking score, out of 10'), stat('interviews', last(ivs), 'last interview score, out of 10')));

  const list = h('ul.list'), add = h('input', { 'aria-label': 'New to-do', placeholder: 'Add a to-do', maxlength: 500, autocomplete: 'off', enterkeyhint: 'done' });
  const draw = () => {
    const all = store.list('todos'), open = all.filter(t => !t.done), done = all.filter(t => t.done).slice(-3);
    list.replaceChildren(...[...open, ...done].map(t => h('li', { class: t.done ? 'done' : '' }, h('label', null, h('input', { type: 'checkbox', checked: t.done, onchange: () => { store.put('todos', { id: t.id, done: !t.done }); draw(); } }), h('span', null, t.text)), iconBtn('trash', `Delete ${t.text}`, () => { store.remove('todos', t.id); draw(); }))));
    if (!list.children.length) list.append(h('li.empty', null, 'Nothing to do yet.'));
  };
  draw(); body.append(card(h('h2', null, 'To-do list'), h('form.row', { onsubmit: e => { e.preventDefault(); const t = add.value.trim(); if (!t) return; if (!store.put('todos', { text: t, at: Date.now(), done: false })) return toast('That could not be saved. This browser may be out of space.'); add.value = ''; draw(); } }, add, h('button.btn', { type: 'submit' }, 'Add')), list));
}
