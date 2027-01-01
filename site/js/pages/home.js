import { h, card, btn, offerKey } from '../ui.js';
import { icon } from '../icons.js';
import { cloud, formOf } from '../cloud.js';
import { ready, activeService } from '../ai.js';
import { greeting, numbers, spark, month, todos } from '../today.js';
import { tour } from './tour.js';
import { pass } from './chat.js';
import { today, done } from './daily.js';
import { handsSwitch } from '../hands.js';

const GOAL = 5;
function goalRing(share) {
  const NS = 'http://www.w3.org/2000/svg', make = (t, p) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(p)) e.setAttribute(k, v); return e; }, len = 2 * Math.PI * 42, s = make('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  s.append(make('circle', { cx: 50, cy: 50, r: 42, class: 'track' })); if (share) s.append(make('circle', { cx: 50, cy: 50, r: 42, class: 'fill', 'stroke-dasharray': `${len * share} ${len}`, transform: 'rotate(-90 50 50)' }));
  return h('div.ring.goal', null, s, h('p', null, h('b', null, Math.round(share * 100) + '%'), h('span', null, 'of the weekly goal')));
}
/** The Dashboard. On a phone it is also the first screen, so it starts with the cloud and a box to ask in. */
export default function home({ store, body, go, redraw }) {
  const ask = h('input', { 'aria-label': 'Ask Jarvis', placeholder: 'Ask Jarvis anything', enterkeyhint: 'send', autocomplete: 'off', maxlength: 4000 }), service = activeService(store);
  const send = t => { if (!t.trim()) return ask.focus(); pass(t.trim()); go('chat'); };
  body.append(h('div.hero', null, h('div.stage', null, cloud(() => ({ form: service ? formOf(service) : 1 }), { small: true })), h('div.hi', null, h('h1', null, greeting(store)), h('p', null, `${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}. Your day at a glance.`)),
    h('form.ask', { onsubmit: e => { e.preventDefault(); send(ask.value); } }, ask, h('button.round', { type: 'submit', 'aria-label': 'Ask' }, icon('send'))),
    h('div.chips', null, ['Help me plan my day', store.setting('field') ? `What should I learn next in ${store.setting('field')}?` : 'Help me choose a career', 'Explain compound interest simply'].map(t => h('button.chip', { type: 'button', onclick: () => send(t) }, t))), h('div.center', null, handsSwitch())));
  const made = done(store, redraw); if (made) body.append(made); body.append(today(store));
  if (!ready(store).length) body.append(offerKey('Jarvis needs a free AI key before it can answer. It takes about two minutes.'));
  if (!store.setting('tour')) body.append(h('div.banner.soft', { 'data-tour': '' }, h('p', null, 'New here? See what each part does.'), btn('Take the short tour', () => { tour(store); })));

  const n = numbers(store), left = Math.max(0, GOAL - n.weekDrills), stat = (to, pic, big, small, line) => h('a.stat', { href: '#/' + to }, h('i', null, icon(pic)), h('b', null, big), h('span', null, small), spark(line)), out = v => v === null ? '–' : String(v);
  body.append(h('div.board', null,
    h('section.card.goalcard', null, h('div', null, h('p.eyebrow', null, 'Weekly speaking goal'), h('p.big', null, `${n.weekDrills} of ${GOAL} drills`), h('p', null, left ? `${left} more to reach this week's goal.` : 'You reached this week\'s goal.'), h('div.row', null, h('a.btn.go', { href: '#/speaking' }, 'Start drill'), h('a.btn', { href: '#/interviews' }, 'Practise an interview'))), goalRing(Math.min(1, n.weekDrills / GOAL))),
    month(n.days),
    h('div.stats', null, stat('speaking', 'flame', `${n.streak} ${n.streak === 1 ? 'day' : 'days'}`, 'Practice streak', n.perDay), stat('interviews', 'target', String(n.week), 'Answers this week', n.perDay), stat('speaking', 'mic', out(n.speaking), 'Average speaking score, last 7 days', n.speakingLine), stat('interviews', 'chart', out(n.interviews), 'Average interview score, last 7 days', n.interviewLine))));
  body.append(todos(store).box);
}
