// Charts made only from what is saved here. Nothing is sent anywhere.
import { h, add, card } from '../ui.js';
import { columns, scoreLine } from '../chart.js';
import { numbers } from '../today.js';
import { STEPS } from './jobs.js';
const DAYS = 30, key = d => new Date(d).toLocaleDateString('en-CA'), short = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const KINDS = { chat: 'Chat questions', council: 'Council questions', skills: 'Skills and skill map', documents: 'Document questions', research: 'Research summaries', jobs: 'Job searches' };
/** The last 30 days, one entry a day, with zeros where nothing happened. */
export const perDay = (countOn, now = Date.now()) => Array.from({ length: DAYS }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - DAYS + 1 + i); return { label: short(d), value: countOn(key(d)) }; });
export default function insights({ store, body }) {
  const use = new Map(store.list('usage').map(u => [u.id, u])), of = (u, k) => Number.isFinite(u?.[k]) ? u[k] : 0, asks = perDay(d => Object.keys(KINDS).reduce((a, k) => a + of(use.get(d), k), 0)), answers = [...store.list('drills'), ...store.list('interviews')], practice = perDay(d => answers.filter(a => key(a.at) === d).length), n = numbers(store);
  const any = l => l.some(d => d.value), scores = name => store.list(name).slice(-30).map(x => ({ label: short(x.at), value: x.overall })), jobs = store.list('jobs'), parts = Object.entries(KINDS).map(([k, name]) => [name, [...use.values()].reduce((a, u) => a + of(u, k), 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), top = parts[0]?.[1] ?? 1;
  const chart = (title, show, make, empty) => card(h('h2', null, title), show ? make() : h('p.small', null, empty)), hbars = list => h('ul.hbars', null, list.map(([name, v]) => { const b = h('i'); b.style.width = `${v / Math.max(...list.map(x => x[1])) * 100}%`; return h('li', null, h('span', null, name), h('div', null, b), h('b', null, String(v))); }));
  add(body, h('div.stats', null, [[String(n.streak), 'day practice streak'], [String(answers.length), 'answers practised'], [String(asks.reduce((a, d) => a + d.value, 0)), 'AI tasks in 30 days']].map(([v, t]) => h('div.stat', null, h('b', null, v), h('span', null, t)))),
    h('div.grid2', null, chart('What you asked Jarvis', any(asks), () => columns(asks, { label: 'AI tasks and searches a day, last 30 days', unit: 'tasks' }), 'Ask something in Chat and it shows up here.'), chart('Practice', any(practice), () => columns(practice, { label: 'Practice answers a day, last 30 days', unit: 'answers' }), 'Answer a question in Speaking or Interviews and it shows up here.'),
      chart('Speaking scores', store.list('drills').length > 1, () => scoreLine(scores('drills'), { label: 'Your last speaking scores, oldest first' }), 'Two scored answers are needed to draw a line.'), chart('Interview scores', store.list('interviews').length > 1, () => scoreLine(scores('interviews'), { label: 'Your last interview scores, oldest first' }), 'Two scored answers are needed to draw a line.'),
      chart('Where you use it', parts.length, () => hbars(parts), 'Nothing counted yet.'), chart('Your job hunt', jobs.length, () => hbars(Object.entries(STEPS).map(([k, name]) => [name, jobs.filter(j => j.step === k).length]).filter(x => x[1])), 'Save a job and it shows up here.')),
    h('p.small', null, 'Counted on this device since this page was added. Scores and jobs come from your saved lists.'));
}
