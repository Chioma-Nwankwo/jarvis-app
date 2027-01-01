// Runs the tasks a person put on a timetable. A website can't work while it is closed, so a task that was missed runs once when Jarvis is opened.
import { TASKS, taskSystem, box } from './tasks.js';
import { askMine, ready, modelName } from './ai.js';
export const EVERY = { day: 'Every day', work: 'Monday to Friday', week: 'Once a week' }, DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** A task that can run with nothing typed in: the person's own, or a ready-made one that needs no text. */
export function task(store, id) { const own = store.get('skills', id); return own ? { name: own.name, ask: (s, x) => `${own.prompt}\n${box(x || '(nothing added)')}` } : TASKS.find(t => t.key === id && t.optional) ?? null; }
/** The last time it should have run, at or before now. */
export function slot(p, now = Date.now()) { const [hh, mm] = p.time.split(':').map(Number); for (let i = 0; i < 8; i++) { const d = new Date(now); d.setDate(d.getDate() - i); d.setHours(hh, mm, 0, 0); const w = d.getDay(); if (d.getTime() <= now && (p.every === 'day' || (p.every === 'work' && w > 0 && w < 6) || (p.every === 'week' && w === p.day))) return d.getTime(); } return 0; }
export const due = (p, now = Date.now()) => slot(p, now) > Math.max(p.last ?? 0, p.at);
export const words = p => `${EVERY[p.every]}${p.every === 'week' ? `, on ${DAYS[p.day]}` : ''} at ${p.time}`;
/** Runs what is due, one after another. It is marked as done first, so a failure or a second tab can't make it run again and again. */
export async function runDue(store, { now = Date.now, ask = askMine, onDone = () => {} } = {}) {
  if (!ready(store).length) return 0; let n = 0;
  for (const p of store.list('plans').filter(x => due(x, now()))) {
    const t = task(store, p.id); if (!t) { store.remove('plans', p.id); continue; } store.put('plans', { id: p.id, last: now() }); let r;
    try { const a = await ask(store, { system: taskSystem(store), messages: [{ role: 'user', content: t.ask(store, '') }], maxTokens: 2500 }); r = { text: a.text, by: modelName(a.model) }; store.count('skills'); } catch (e) { r = { text: '', problem: e.kind ? e.message : 'Something went wrong in Jarvis.' }; }
    onDone(store.put('runs', { task: p.id, name: t.name, at: now(), seen: false, ...r })); n++;
  }
  return n;
}
